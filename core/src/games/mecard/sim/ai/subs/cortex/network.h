#ifndef CORTEX_NETWORK_H
#define CORTEX_NETWORK_H

#include "tensor.h"

#define MOST_LAYERS 8
#define SHOWN_PLACES 16
#define SHOWN_KINDS 3
#define OUTLOOK_FEATURES 20
#define OUTLOOK_HIDDEN 32

typedef struct {
    Norm norm1;
    Linear query, key, value, out;
    Norm norm2;
    Linear up, down;
} Layer;

typedef struct {
    int card, unit, usables, width, heads, layers, feed, state, identity, identities;

    /** Every parameter in one array, in the order `shapesOf` of weights.ts gives them. */
    int count;
    float* params;
    float* grads;

    /** The moments of the optimizer, and how many steps it took. */
    float* first;
    float* second;
    int steps;

    Param identityRows;
    Linear card1, card2, unit1, unit2;
    Layer blocks[MOST_LAYERS];
    Norm norm;
    Linear ctx, own, loop, start, query;
    Param usableRows, placeRows, kindRows;
    Linear foresee, setting, verdict;
} Network;

/**
 * A decision as it is written in the inputs of the engine. Its integers: the numbers of units, of cards of
 * the reserve, of cards, of chains and of cards shown, the reserve, the token of each card, then for the
 * cards shown their units, their cards, their places and their kinds, then three lists of lists, each
 * written as where each of its lists ends after a leading 0, then its items: the identity rows of each
 * card, the cards of each chain, the usables of each chain.
 */
typedef struct {
    int units, reserve, cards, chains, shown;
    const int* held;
    const int* token;
    const int* owner;
    const int* seen;
    const int* place;
    const int* kind;
    const int* identityEnds;
    const int* identities;
    const int* chainEnds;
    const int* chainCards;
    const int* usedEnds;
    const int* used;
} Decision;

static const int* listOfLists(const int* at, int lists, const int** ends, const int** items){
    *ends = at;
    *items = at + lists + 1;
    return *items + (*ends)[lists];
}

static Decision decisionOf(const int* at){
    Decision found = { .units = at[0], .reserve = at[1], .cards = at[2], .chains = at[3], .shown = at[4] };
    at += 5;
    found.held = at;
    at += found.reserve;
    found.token = at;
    at += found.cards;
    found.owner = at;
    found.seen = at + found.shown;
    found.place = at + 2 * found.shown;
    found.kind = at + 3 * found.shown;
    at += 4 * found.shown;
    at = listOfLists(at, found.cards, &found.identityEnds, &found.identities);
    at = listOfLists(at, found.chains, &found.chainEnds, &found.chainCards);
    listOfLists(at, found.chains, &found.usedEnds, &found.used);
    return found;
}

/** What a layer computed, kept to go back through it. */
typedef struct {
    float* in;
    float* normed;
    float* query;
    float* key;
    float* value;
    float* shares;
    float* mixed;
    float* attended;
    float* renormed;
    float* raised;
} Kept;

/** A state of the tree of the beginnings of chains. */
typedef struct {
    /** The node before it, -1 for a root. */
    int parent;

    /** The card it read, or for a root the chain whose usables it starts with. */
    int read;

    int child;
    int sibling;
} Node;

/** What a forward pass computed. */
typedef struct {
    int tokens;
    float* cardInput;
    float* cardHidden;
    float* embedded;
    const float* units;
    float* unitHidden;
    Kept layers[MOST_LAYERS];
    float* last;
    float* final;
    float* context;
    float* brought;
    float* query;
    float* started;
    int nodes;
    Node* tree;
    float* states;
    int* leaves;
    float* scores;
    const float* outlooks;
    float* foreseen;
} Pass;

/** What a card is made of: its numbers, then the mean of the identities it is given. */
static void cardInput(const Network* net, const float* features, const int* rows, int count, float* into){
    memcpy(into, features, net->card * sizeof(float));
    for(int each = 0; each < count; each++){
        axpy(into + net->card, net->identityRows.value + rows[each] * net->identity, 1.0f / count, net->identity);
    }
}

/** The embedding of some cards, from their numbers. */
static void embed(const Network* net, const Decision* decision, const float* features, Pass* pass){
    int count = decision->cards;
    int input = net->card + net->identity;
    pass->cardInput = floats(count * input);
    pass->cardHidden = floats(count * net->width);
    pass->embedded = floats(count * net->width);
    for(int card = 0; card < count; card++){
        int first = decision->identityEnds[card];
        cardInput(
            net, features + card * net->card, decision->identities + first,
            decision->identityEnds[card + 1] - first, pass->cardInput + card * input
        );
    }
    linear(&net->card1, pass->cardInput, pass->cardHidden, count);
    relu(pass->cardHidden, count * net->width);
    linear(&net->card2, pass->cardHidden, pass->embedded, count);
}

/** One layer: attention between the tokens, then a feed forward on each, both added to what came in. */
static float* attend(const Network* net, const Layer* layer, float* in, int count, Kept* kept){
    int width = net->width, heads = net->heads, size = width / heads, all = count * width;
    kept->in = in;
    kept->normed = floats(all);
    kept->query = floats(all);
    kept->key = floats(all);
    kept->value = floats(all);
    kept->shares = floats(heads * count * count);
    kept->mixed = floats(all);
    kept->attended = floats(all);
    kept->renormed = floats(all);
    kept->raised = floats(count * net->feed);
    float* out = floats(all);
    norm(&layer->norm1, in, kept->normed, count);
    linear(&layer->query, kept->normed, kept->query, count);
    linear(&layer->key, kept->normed, kept->key, count);
    linear(&layer->value, kept->normed, kept->value, count);
    float* likeness = floats(count);
    float scale = 1 / sqrtf((float) size);
    for(int head = 0; head < heads; head++){
        for(int token = 0; token < count; token++){
            int mine = token * width + head * size;
            float* share = kept->shares + (head * count + token) * count;
            for(int other = 0; other < count; other++){
                likeness[other] = dot(kept->query + mine, kept->key + other * width + head * size, size) * scale;
            }
            softmax(likeness, share, count);
            for(int other = 0; other < count; other++){
                axpy(kept->mixed + mine, kept->value + other * width + head * size, share[other], size);
            }
        }
    }
    linear(&layer->out, kept->mixed, kept->attended, count);
    axpy(kept->attended, in, 1, all);
    norm(&layer->norm2, kept->attended, kept->renormed, count);
    linear(&layer->up, kept->renormed, kept->raised, count);
    relu(kept->raised, count * net->feed);
    linear(&layer->down, kept->raised, out, count);
    axpy(out, kept->attended, 1, all);
    return out;
}

/** Go back through a layer: from the gradients of what it gave, those of what came in. */
static float* attendBack(const Network* net, const Layer* layer, const Kept* kept, const float* grad, int count){
    int width = net->width, heads = net->heads, size = width / heads, all = count * width;
    float* raised = floats(count * net->feed);
    float* renormed = floats(all);
    float* attended = floats(all);
    memcpy(attended, grad, all * sizeof(float));
    linearBack(&layer->down, kept->raised, grad, raised, count);
    reluBack(raised, kept->raised, count * net->feed);
    linearBack(&layer->up, kept->renormed, raised, renormed, count);
    normBack(&layer->norm2, kept->attended, renormed, attended, count);

    float* mixed = floats(all);
    float* in = floats(all);
    memcpy(in, attended, all * sizeof(float));
    linearBack(&layer->out, kept->mixed, attended, mixed, count);

    float* query = floats(all);
    float* key = floats(all);
    float* value = floats(all);
    float* pull = floats(count);
    float scale = 1 / sqrtf((float) size);
    for(int head = 0; head < heads; head++){
        for(int token = 0; token < count; token++){
            int mine = token * width + head * size;
            const float* share = kept->shares + (head * count + token) * count;
            float mean = 0;
            for(int other = 0; other < count; other++){
                int theirs = other * width + head * size;
                pull[other] = dot(mixed + mine, kept->value + theirs, size);
                mean += share[other] * pull[other];
                axpy(value + theirs, mixed + mine, share[other], size);
            }
            for(int other = 0; other < count; other++){
                int theirs = other * width + head * size;
                float likeness = share[other] * (pull[other] - mean) * scale;
                axpy(query + mine, kept->key + theirs, likeness, size);
                axpy(key + theirs, kept->query + mine, likeness, size);
            }
        }
    }
    float* normed = floats(all);
    linearBack(&layer->query, kept->normed, query, normed, count);
    linearBack(&layer->key, kept->normed, key, normed, count);
    linearBack(&layer->value, kept->normed, value, normed, count);
    normBack(&layer->norm1, kept->in, normed, in, count);
    return in;
}

/**
 * The units, the cards of the reserve and those shown of the other units look at each other, then each card
 * tells what it brings. A card shown is its embedding, its unit, its place and how it is known, added.
 */
static void look(const Network* net, const Decision* decision, const float* units, Pass* pass){
    int width = net->width;
    int count = decision->units + decision->reserve + decision->shown;
    pass->tokens = count;
    pass->units = units;
    pass->unitHidden = floats(decision->units * width);
    float* tokens = floats(count * width);
    linear(&net->unit1, units, pass->unitHidden, decision->units);
    relu(pass->unitHidden, decision->units * width);
    linear(&net->unit2, pass->unitHidden, tokens, decision->units);
    for(int at = 0; at < decision->reserve; at++){
        memcpy(
            tokens + (decision->units + at) * width, pass->embedded + decision->held[at] * width,
            width * sizeof(float)
        );
    }
    for(int at = 0; at < decision->shown; at++){
        float* token = tokens + (decision->units + decision->reserve + at) * width;
        memcpy(token, pass->embedded + decision->seen[at] * width, width * sizeof(float));
        axpy(token, tokens + decision->owner[at] * width, 1, width);
        axpy(token, net->placeRows.value + decision->place[at] * width, 1, width);
        axpy(token, net->kindRows.value + decision->kind[at] * width, 1, width);
    }
    for(int layer = 0; layer < net->layers; layer++){
        tokens = attend(net, &net->blocks[layer], tokens, count, &pass->layers[layer]);
    }
    pass->last = tokens;
    pass->final = floats(count * width);
    norm(&net->norm, tokens, pass->final, count);

    pass->context = floats(decision->cards * width);
    for(int card = 0; card < decision->cards; card++){
        int token = decision->token[card];
        if(token >= 0) memcpy(pass->context + card * width, pass->final + token * width, width * sizeof(float));
    }
    pass->brought = floats(decision->cards * net->state);
    float* own = floats(decision->cards * net->state);
    linear(&net->ctx, pass->context, pass->brought, decision->cards);
    linear(&net->own, pass->embedded, own, decision->cards);
    axpy(pass->brought, own, 1, decision->cards * net->state);

    pass->query = floats(net->state);
    pass->started = floats(net->state);
    linear(&net->query, pass->final, pass->query, 1);
    linear(&net->start, pass->final, pass->started, 1);
}

static int sameUsables(const Decision* decision, int first, int second){
    int start = decision->usedEnds[first], other = decision->usedEnds[second];
    int count = decision->usedEnds[first + 1] - start;
    if(count != decision->usedEnds[second + 1] - other) return 0;
    return memcmp(decision->used + start, decision->used + other, count * sizeof(int)) == 0;
}

/** The root of the chains using the usables of a chain, made when it is the first. */
static int rootOf(const Network* net, const Decision* decision, Pass* pass, int chain, int* roots, int* count){
    for(int at = 0; at < *count; at++){
        if(sameUsables(decision, pass->tree[roots[at]].read, chain)) return roots[at];
    }
    int node = pass->nodes++;
    pass->tree[node] = (Node) { -1, chain, -1, -1 };
    float* state = pass->states + node * net->state;
    memcpy(state, pass->started, net->state * sizeof(float));
    for(int at = decision->usedEnds[chain]; at < decision->usedEnds[chain + 1]; at++){
        axpy(state, net->usableRows.value + decision->used[at] * net->state, 1, net->state);
    }
    for(int at = 0; at < net->state; at++) state[at] = softsign(state[at]);
    roots[(*count)++] = node;
    return node;
}

/** The node after one once a card is read, made when it is the first time. */
static int follow(const Network* net, Pass* pass, int from, int card){
    for(int at = pass->tree[from].child; at >= 0; at = pass->tree[at].sibling){
        if(pass->tree[at].read == card) return at;
    }
    int node = pass->nodes++;
    pass->tree[node] = (Node) { from, card, -1, pass->tree[from].child };
    pass->tree[from].child = node;
    const float* before = pass->states + from * net->state;
    const float* brought = pass->brought + card * net->state;
    float* state = pass->states + node * net->state;
    for(int at = 0; at < net->state; at++){
        float sum = net->loop.bias.value[at] + brought[at]
            + dot(net->loop.weight.value + at * net->state, before, net->state);
        state[at] = softsign(sum);
    }
    return node;
}

/** A state reads each chain card after card, once for the beginning chains share. */
static void readChains(const Network* net, const Decision* decision, Pass* pass){
    int most = decision->chainEnds[decision->chains] + decision->chains;
    pass->nodes = 0;
    pass->tree = take(most * (int) sizeof(Node));
    pass->states = floats(most * net->state);
    pass->leaves = ints(decision->chains);
    pass->scores = floats(decision->chains);
    int* roots = ints(decision->chains);
    int count = 0;
    for(int chain = 0; chain < decision->chains; chain++){
        int node = rootOf(net, decision, pass, chain, roots, &count);
        for(int at = decision->chainEnds[chain]; at < decision->chainEnds[chain + 1]; at++){
            node = follow(net, pass, node, decision->chainCards[at]);
        }
        pass->leaves[chain] = node;
        pass->scores[chain] = dot(pass->query, pass->states + node * net->state, net->state);
    }
}

/** Add to the score of each chain what it is foreseen to do is worth to the unit deciding. */
static void weigh(const Network* net, const Decision* decision, const float* outlooks, Pass* pass){
    int chains = decision->chains;
    pass->outlooks = outlooks;
    pass->foreseen = floats(chains * OUTLOOK_HIDDEN);
    float* setting = floats(OUTLOOK_HIDDEN);
    float* worth = floats(chains);
    linear(&net->setting, pass->final, setting, 1);
    linear(&net->foresee, outlooks, pass->foreseen, chains);
    for(int chain = 0; chain < chains; chain++){
        axpy(pass->foreseen + chain * OUTLOOK_HIDDEN, setting, 1, OUTLOOK_HIDDEN);
    }
    relu(pass->foreseen, chains * OUTLOOK_HIDDEN);
    linear(&net->verdict, pass->foreseen, worth, chains);
    axpy(pass->scores, worth, 1, chains);
}

/** Go back through `weigh`, adding to the gradients of the final tokens. */
static void weighBack(const Network* net, const Decision* decision, const Pass* pass, const float* scores, float* final){
    int chains = decision->chains;
    float* foreseen = floats(chains * OUTLOOK_HIDDEN);
    float* setting = floats(OUTLOOK_HIDDEN);
    linearBack(&net->verdict, pass->foreseen, scores, foreseen, chains);
    reluBack(foreseen, pass->foreseen, chains * OUTLOOK_HIDDEN);
    linearBack(&net->foresee, pass->outlooks, foreseen, 0, chains);
    for(int chain = 0; chain < chains; chain++) axpy(setting, foreseen + chain * OUTLOOK_HIDDEN, 1, OUTLOOK_HIDDEN);
    linearBack(&net->setting, pass->final, setting, final, 1);
}

/**
 * Go back through a whole pass that embedded its cards, adding the gradients of every parameter from those
 * of the scores.
 */
static void backward(const Network* net, const Decision* decision, const Pass* pass, const float* scores){
    int width = net->width, state = net->state, cards = decision->cards, count = pass->tokens;
    float* states = floats(pass->nodes * state);
    float* query = floats(state);
    for(int chain = 0; chain < decision->chains; chain++){
        int leaf = pass->leaves[chain];
        axpy(query, pass->states + leaf * state, scores[chain], state);
        axpy(states + leaf * state, pass->query, scores[chain], state);
    }

    // A NODE COMES AFTER ITS PARENT: GOING BACK, EACH HAS ALL ITS GRADIENT WHEN REACHED //
    float* brought = floats(cards * state);
    float* started = floats(state);
    float* sum = floats(state);
    for(int node = pass->nodes - 1; node >= 0; node--){
        const Node* each = &pass->tree[node];
        for(int at = 0; at < state; at++){
            sum[at] = states[node * state + at] * softsignSlope(pass->states[node * state + at]);
        }
        if(each->parent < 0){
            axpy(started, sum, 1, state);
            for(int at = decision->usedEnds[each->read]; at < decision->usedEnds[each->read + 1]; at++){
                axpy(net->usableRows.grad + decision->used[at] * state, sum, 1, state);
            }
            continue;
        }
        linearBack(&net->loop, pass->states + each->parent * state, sum, states + each->parent * state, 1);
        axpy(brought + each->read * state, sum, 1, state);
    }

    float* final = floats(count * width);
    linearBack(&net->query, pass->final, query, final, 1);
    linearBack(&net->start, pass->final, started, final, 1);
    weighBack(net, decision, pass, scores, final);
    float* context = floats(cards * width);
    float* embedded = floats(cards * width);
    linearBack(&net->ctx, pass->context, brought, context, cards);
    linearBack(&net->own, pass->embedded, brought, embedded, cards);
    for(int card = 0; card < cards; card++){
        int token = decision->token[card];
        if(token >= 0) axpy(final + token * width, context + card * width, 1, width);
    }

    float* tokens = floats(count * width);
    normBack(&net->norm, pass->last, final, tokens, count);
    for(int layer = net->layers - 1; layer >= 0; layer--){
        tokens = attendBack(net, &net->blocks[layer], &pass->layers[layer], tokens, count);
    }
    for(int at = 0; at < decision->shown; at++){
        const float* token = tokens + (decision->units + decision->reserve + at) * width;
        axpy(embedded + decision->seen[at] * width, token, 1, width);
        axpy(tokens + decision->owner[at] * width, token, 1, width);
        axpy(net->placeRows.grad + decision->place[at] * width, token, 1, width);
        axpy(net->kindRows.grad + decision->kind[at] * width, token, 1, width);
    }
    float* units = floats(decision->units * width);
    linearBack(&net->unit2, pass->unitHidden, tokens, units, decision->units);
    reluBack(units, pass->unitHidden, decision->units * width);
    linearBack(&net->unit1, pass->units, units, 0, decision->units);
    for(int at = 0; at < decision->reserve; at++){
        axpy(embedded + decision->held[at] * width, tokens + (decision->units + at) * width, 1, width);
    }

    int input = net->card + net->identity;
    float* hidden = floats(cards * width);
    float* in = floats(cards * input);
    linearBack(&net->card2, pass->cardHidden, embedded, hidden, cards);
    reluBack(hidden, pass->cardHidden, cards * width);
    linearBack(&net->card1, pass->cardInput, hidden, in, cards);
    for(int card = 0; card < cards; card++){
        int first = decision->identityEnds[card];
        int rows = decision->identityEnds[card + 1] - first;
        for(int at = 0; at < rows; at++){
            axpy(
                net->identityRows.grad + decision->identities[first + at] * net->identity,
                in + card * input + net->card, 1.0f / rows, net->identity
            );
        }
    }
}

#endif
