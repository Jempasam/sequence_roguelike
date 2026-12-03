#include "network.h"
#include "train.h"

/** A list of numbers that grows to what is asked, where the inputs are written and the outputs read. */
typedef struct {
    void* items;
    int size;
} Buffer;

static Buffer integers, numbers, answers;

static void* grown(Buffer* buffer, int count){
    if(count > buffer->size){
        int size = count * 2;
        void* items = realloc(buffer->items, size * 4);
        if(!items) __builtin_trap();
        buffer->items = items;
        buffer->size = size;
    }
    return buffer->items;
}

/** Room for the integers of the next call. */
int* integerInput(int count){
    return grown(&integers, count);
}

/** Room for the numbers of the next call. */
float* numberInput(int count){
    return grown(&numbers, count);
}

/** What the last call answered. */
float* output(void){
    return answers.items;
}

static Param param(const Network* net, int* at, int size){
    Param found = { 0, 0 };
    if(net->params) found = (Param) { net->params + *at, net->grads + *at };
    *at += size;
    return found;
}

static void layLinear(const Network* net, int* at, Linear* layer, int input, int outputs){
    layer->input = input;
    layer->output = outputs;
    layer->weight = param(net, at, input * outputs);
    layer->bias = param(net, at, outputs);
}

static void layNorm(const Network* net, int* at, Norm* layer){
    layer->width = net->width;
    layer->weight = param(net, at, net->width);
    layer->bias = param(net, at, net->width);
}

/** Give every part of a network its place among the parameters, and how many they are together. */
static int lay(Network* net){
    int at = 0;
    net->identityRows = param(net, &at, net->identities * net->identity);
    layLinear(net, &at, &net->card1, net->card + net->identity, net->width);
    layLinear(net, &at, &net->card2, net->width, net->width);
    layLinear(net, &at, &net->unit1, net->unit, net->width);
    layLinear(net, &at, &net->unit2, net->width, net->width);
    for(int index = 0; index < net->layers; index++){
        Layer* layer = &net->blocks[index];
        layNorm(net, &at, &layer->norm1);
        layLinear(net, &at, &layer->query, net->width, net->width);
        layLinear(net, &at, &layer->key, net->width, net->width);
        layLinear(net, &at, &layer->value, net->width, net->width);
        layLinear(net, &at, &layer->out, net->width, net->width);
        layNorm(net, &at, &layer->norm2);
        layLinear(net, &at, &layer->up, net->width, net->feed);
        layLinear(net, &at, &layer->down, net->feed, net->width);
    }
    layNorm(net, &at, &net->norm);
    layLinear(net, &at, &net->ctx, net->width, net->state);
    layLinear(net, &at, &net->own, net->width, net->state);
    layLinear(net, &at, &net->loop, net->state, net->state);
    layLinear(net, &at, &net->start, net->width, net->state);
    layLinear(net, &at, &net->query, net->width, net->state);
    net->usableRows = param(net, &at, net->usables * net->state);
    net->placeRows = param(net, &at, SHOWN_PLACES * net->width);
    net->kindRows = param(net, &at, SHOWN_KINDS * net->width);
    layLinear(net, &at, &net->foresee, OUTLOOK_FEATURES, OUTLOOK_HIDDEN);
    layLinear(net, &at, &net->setting, net->width, OUTLOOK_HIDDEN);
    layLinear(net, &at, &net->verdict, OUTLOOK_HIDDEN, 1);
    return at;
}

/** A network of some sizes, its parameters all zero, to write through `parameters`; 0 when it cannot be. */
Network* createNetwork(
    int card, int unit, int usables, int width, int heads, int layers, int feed, int state, int identity,
    int identities
){
    if(layers < 0 || layers > MOST_LAYERS || heads < 1 || width % heads != 0) return 0;
    Network* net = calloc(1, sizeof(Network));
    if(!net) return 0;
    *net = (Network) {
        .card = card, .unit = unit, .usables = usables, .width = width, .heads = heads, .layers = layers,
        .feed = feed, .state = state, .identity = identity, .identities = identities,
    };
    net->count = lay(net);
    net->params = calloc(net->count, sizeof(float));
    net->grads = calloc(net->count, sizeof(float));
    net->first = calloc(net->count, sizeof(float));
    net->second = calloc(net->count, sizeof(float));
    if(!net->params || !net->grads || !net->first || !net->second) return 0;
    lay(net);
    return net;
}

void destroyNetwork(Network* net){
    free(net->params);
    free(net->grads);
    free(net->first);
    free(net->second);
    free(net);
}

int parameterCount(const Network* net){
    return net->count;
}

float* parameters(Network* net){
    return net->params;
}

float* gradients(Network* net){
    return net->grads;
}

/** The embedding of one card: its numbers in the number input, its identity rows in the integer one. */
void embedCard(const Network* net, int rows){
    clearRoom();
    float* input = floats(net->card + net->identity);
    float* hidden = floats(net->width);
    cardInput(net, numbers.items, integers.items, rows, input);
    linear(&net->card1, input, hidden, 1);
    relu(hidden, net->width);
    linear(&net->card2, hidden, grown(&answers, net->width), 1);
}

/**
 * Score the chains of the decision in the inputs, its numbers those of its units, then the embeddings of its
 * cards, then the outlook of each chain. The scores are the output.
 */
void score(const Network* net){
    clearRoom();
    Decision decision = decisionOf(integers.items);
    const float* units = numbers.items;
    Pass pass;
    pass.embedded = (float*) units + decision.units * net->unit;
    look(net, &decision, units, &pass);
    readChains(net, &decision, &pass);
    weigh(net, &decision, pass.embedded + decision.cards * net->width, &pass);
    memcpy(grown(&answers, decision.chains), pass.scores, decision.chains * sizeof(float));
}

/**
 * How far the network ranks the chains of the decision in the inputs from their values, its numbers those of
 * its units, then those of its cards, then the outlook of each chain, then its value. With a weight, the gradients of that
 * share of the loss are added. The scores are the output.
 */
float judge(Network* net, float weight){
    clearRoom();
    Decision decision = decisionOf(integers.items);
    const float* units = numbers.items;
    const float* features = units + decision.units * net->unit;
    const float* outlooks = features + decision.cards * net->card;
    const float* values = outlooks + decision.chains * OUTLOOK_FEATURES;
    Pass pass;
    embed(net, &decision, features, &pass);
    look(net, &decision, units, &pass);
    readChains(net, &decision, &pass);
    weigh(net, &decision, outlooks, &pass);
    memcpy(grown(&answers, decision.chains), pass.scores, decision.chains * sizeof(float));
    float* grad = weight == 0 ? 0 : floats(decision.chains);
    float loss = rankingLoss(pass.scores, values, decision.chains, weight, grad);
    if(grad) backward(net, &decision, &pass, grad);
    return loss;
}

/** Move the parameters one step against the gradients added since the last one. */
void step(Network* net, float rate, float bound){
    clearRoom();
    optimize(net, rate, bound);
}
