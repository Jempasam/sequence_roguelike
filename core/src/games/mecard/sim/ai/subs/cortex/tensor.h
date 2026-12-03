#ifndef CORTEX_TENSOR_H
#define CORTEX_TENSOR_H

#include <math.h>
#include <stdlib.h>
#include <string.h>
#include <wasm_simd128.h>

#define NORM_EPSILON 1e-5f

/** A block of the room a computation takes, kept for the next ones. */
typedef struct Block {
    struct Block* next;
    int size;
    int used;
    _Alignas(16) unsigned char room[];
} Block;

static Block* blocks;

/** Give back everything taken: the blocks are kept. */
static void clearRoom(void){
    for(Block* block = blocks; block; block = block->next) block->used = 0;
}

/** Zeroed room for a computation, until the next `clearRoom`. */
static void* take(int bytes){
    int size = (bytes + 15) & ~15;
    Block* block = blocks;
    while(block && block->size - block->used < size) block = block->next;
    if(!block){
        int room = size > (1 << 20) ? size : 1 << 20;
        block = malloc(sizeof(Block) + room);
        if(!block) __builtin_trap();
        block->next = blocks;
        block->size = room;
        block->used = 0;
        blocks = block;
    }
    void* found = block->room + block->used;
    block->used += size;
    memset(found, 0, size);
    return found;
}

static float* floats(int count){
    return take(count * (int) sizeof(float));
}

static int* ints(int count){
    return take(count * (int) sizeof(int));
}

static float dot(const float* first, const float* second, int count){
    v128_t sums = wasm_f32x4_splat(0);
    int at = 0;
    for(; at + 4 <= count; at += 4){
        sums = wasm_f32x4_add(sums, wasm_f32x4_mul(wasm_v128_load(first + at), wasm_v128_load(second + at)));
    }
    float sum = wasm_f32x4_extract_lane(sums, 0) + wasm_f32x4_extract_lane(sums, 1)
        + wasm_f32x4_extract_lane(sums, 2) + wasm_f32x4_extract_lane(sums, 3);
    for(; at < count; at++) sum += first[at] * second[at];
    return sum;
}

/** Add a run of numbers, scaled, to another. */
static void axpy(float* into, const float* from, float scale, int count){
    v128_t scales = wasm_f32x4_splat(scale);
    int at = 0;
    for(; at + 4 <= count; at += 4){
        v128_t added = wasm_f32x4_mul(wasm_v128_load(from + at), scales);
        wasm_v128_store(into + at, wasm_f32x4_add(wasm_v128_load(into + at), added));
    }
    for(; at < count; at++) into[at] += from[at] * scale;
}

/** A parameter and where its gradient is added. */
typedef struct {
    float* value;
    float* grad;
} Param;

typedef struct {
    Param weight;
    Param bias;
    int input;
    int output;
} Linear;

typedef struct {
    Param weight;
    Param bias;
    int width;
} Norm;

static void linear(const Linear* layer, const float* from, float* into, int rows){
    for(int row = 0; row < rows; row++){
        const float* in = from + row * layer->input;
        float* out = into + row * layer->output;
        for(int at = 0; at < layer->output; at++){
            out[at] = layer->bias.value[at] + dot(layer->weight.value + at * layer->input, in, layer->input);
        }
    }
}

/** Add the gradients of a linear layer from those of what it gave; `back`, when given, those of what came in. */
static void linearBack(const Linear* layer, const float* from, const float* grad, float* back, int rows){
    for(int row = 0; row < rows; row++){
        const float* in = from + row * layer->input;
        for(int at = 0; at < layer->output; at++){
            float each = grad[row * layer->output + at];
            if(each == 0) continue;
            layer->bias.grad[at] += each;
            axpy(layer->weight.grad + at * layer->input, in, each, layer->input);
            if(back) axpy(back + row * layer->input, layer->weight.value + at * layer->input, each, layer->input);
        }
    }
}

/** The mean of a row, and what its distances to it are scaled by to spread as 1. */
static void spreadOf(const float* row, int width, float* mean, float* scale){
    float sum = 0;
    for(int at = 0; at < width; at++) sum += row[at];
    *mean = sum / width;
    float spread = 0;
    for(int at = 0; at < width; at++) spread += (row[at] - *mean) * (row[at] - *mean);
    *scale = 1 / sqrtf(spread / width + NORM_EPSILON);
}

static void norm(const Norm* layer, const float* from, float* into, int rows){
    int width = layer->width;
    for(int row = 0; row < rows; row++){
        const float* in = from + row * width;
        float mean, scale;
        spreadOf(in, width, &mean, &scale);
        for(int at = 0; at < width; at++){
            into[row * width + at] = (in[at] - mean) * scale * layer->weight.value[at] + layer->bias.value[at];
        }
    }
}

static void normBack(const Norm* layer, const float* from, const float* grad, float* back, int rows){
    int width = layer->width;
    for(int row = 0; row < rows; row++){
        const float* in = from + row * width;
        const float* out = grad + row * width;
        float mean, scale;
        spreadOf(in, width, &mean, &scale);
        float sum = 0, along = 0;
        for(int at = 0; at < width; at++){
            float normed = (in[at] - mean) * scale;
            float weighed = out[at] * layer->weight.value[at];
            layer->weight.grad[at] += out[at] * normed;
            layer->bias.grad[at] += out[at];
            sum += weighed;
            along += weighed * normed;
        }
        for(int at = 0; at < width; at++){
            float normed = (in[at] - mean) * scale;
            float weighed = out[at] * layer->weight.value[at];
            back[row * width + at] += scale * (weighed - sum / width - normed * along / width);
        }
    }
}

static void relu(float* values, int count){
    for(int at = 0; at < count; at++) if(values[at] < 0) values[at] = 0;
}

/** Stop the gradients where a rectified value is nothing. */
static void reluBack(float* grad, const float* rectified, int count){
    for(int at = 0; at < count; at++) if(rectified[at] <= 0) grad[at] = 0;
}

static float softsign(float value){
    return value / (1 + fabsf(value));
}

/** The slope of `softsign`, from what it gave. */
static float softsignSlope(float given){
    float rest = 1 - fabsf(given);
    return rest * rest;
}

static void softmax(const float* from, float* into, int count){
    float top = -INFINITY;
    for(int at = 0; at < count; at++) if(from[at] > top) top = from[at];
    float total = 0;
    for(int at = 0; at < count; at++){
        into[at] = expf(from[at] - top);
        total += into[at];
    }
    for(int at = 0; at < count; at++) into[at] /= total;
}

#endif
