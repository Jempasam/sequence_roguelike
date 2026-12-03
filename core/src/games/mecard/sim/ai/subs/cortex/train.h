#ifndef CORTEX_TRAIN_H
#define CORTEX_TRAIN_H

#include "network.h"

#define VALUE_BOUND 10.0f
#define FIRST_DECAY 0.9f
#define SECOND_DECAY 0.999f
#define OPTIMIZER_EPSILON 1e-8f

/**
 * How far scores rank chains from what playing them showed: the cross entropy of the softmax of the scores
 * against that of the values, bounded. `grad`, when given, gets its gradients for each score, scaled.
 */
static float rankingLoss(const float* scores, const float* values, int count, float scale, float* grad){
    float* bounded = floats(count);
    for(int at = 0; at < count; at++) bounded[at] = fminf(VALUE_BOUND, fmaxf(-VALUE_BOUND, values[at]));
    float* wanted = floats(count);
    float* given = floats(count);
    softmax(bounded, wanted, count);
    softmax(scores, given, count);
    float top = -INFINITY;
    for(int at = 0; at < count; at++) if(scores[at] > top) top = scores[at];
    float total = 0;
    for(int at = 0; at < count; at++) total += expf(scores[at] - top);
    float loss = 0;
    for(int at = 0; at < count; at++) loss -= wanted[at] * (scores[at] - top - logf(total));
    if(grad) for(int at = 0; at < count; at++) grad[at] = (given[at] - wanted[at]) * scale;
    return loss;
}

/** One step of Adam on every parameter from its gradients, their norm held under a bound, then forgotten. */
static void optimize(Network* net, float rate, float bound){
    float square = 0;
    for(int at = 0; at < net->count; at++) square += net->grads[at] * net->grads[at];
    float length = sqrtf(square);
    float held = length > bound ? bound / (length + 1e-6f) : 1;
    net->steps++;
    float first = 1 - powf(FIRST_DECAY, (float) net->steps);
    float second = 1 - powf(SECOND_DECAY, (float) net->steps);
    for(int at = 0; at < net->count; at++){
        float grad = net->grads[at] * held;
        net->first[at] = FIRST_DECAY * net->first[at] + (1 - FIRST_DECAY) * grad;
        net->second[at] = SECOND_DECAY * net->second[at] + (1 - SECOND_DECAY) * grad * grad;
        net->params[at] -= rate * (net->first[at] / first) / (sqrtf(net->second[at] / second) + OPTIMIZER_EPSILON);
    }
    memset(net->grads, 0, net->count * sizeof(float));
}

#endif
