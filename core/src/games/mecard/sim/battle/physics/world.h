#ifndef PHYSICS_WORLD_H
#define PHYSICS_WORLD_H

#include <stdint.h>

/** The most bodies a group holds. */
#define MAX_BODIES 1024

/** The room the groups of every open scope share, in bytes. */
#define POOL_BYTES (1 << 20)

/** How many numbers describe a body, each in an array of its own. */
#define BODY_FIELDS 8

/** The shapes a body may have. */
enum { SHAPE_DISK = 0, SHAPE_BOX = 1 };

/** The measures of the rules, given once by whoever uses the engine. */
typedef struct {
    double step;
    double slack;
    double lookAhead;
    double backStep;
    double cell;
    double startReach;
    double reached;
} Rules;

/** A shape facing a way. The half length of a disk is its radius. */
typedef struct {
    int kind;
    double halfLength;
    double halfWidth;
    double reach;
    double dirX;
    double dirY;
} Shape;

/**
 * Bodies to ask about: one array for each of their measures, so two bodies are read at once. The arrays follow
 * each other in the order of the fields, each as long as the capacity, an even number.
 *
 * Its arena is the box from the origin to its width and height, and the walls that stand inside it, written as
 * the shapes of a group of their own, none when none do.
 */
typedef struct Group {
    int count;
    int capacity;
    int hasArena;
    double width;
    double height;
    const struct Group* walls;
    double* x;
    double* y;
    double* dirX;
    double* dirY;
    double* halfLength;
    double* halfWidth;
    double* reach;
    double* kind;
} Group;

static Rules rules;

static _Alignas(16) unsigned char pool[POOL_BYTES];

/** Where the room still free starts in the pool. */
static int cursor = 0;

static int aligned(int bytes){
    return (bytes + 15) & ~15;
}

/** A group of a number of bodies, taken from the pool, none when it holds too many or the pool is full. */
static Group* allocateGroup(int count){
    if(count < 0 || count > MAX_BODIES) return 0;
    int capacity = count + (count & 1);
    int header = aligned(sizeof(Group));
    int bytes = header + aligned(capacity * BODY_FIELDS * (int) sizeof(double));
    if(cursor + bytes > POOL_BYTES) return 0;
    Group* group = (Group*) (pool + cursor);
    double* fields = (double*) (pool + cursor + header);
    cursor += bytes;
    group->count = count;
    group->capacity = capacity;
    group->hasArena = 0;
    group->width = 0;
    group->height = 0;
    group->walls = 0;
    group->x = fields;
    group->y = fields + capacity;
    group->dirX = fields + capacity * 2;
    group->dirY = fields + capacity * 3;
    group->halfLength = fields + capacity * 4;
    group->halfWidth = fields + capacity * 5;
    group->reach = fields + capacity * 6;
    group->kind = fields + capacity * 7;
    return group;
}

/** The shape of a body of a group. */
static inline Shape shapeAt(const Group* group, int index){
    Shape shape = {
        (int) group->kind[index], group->halfLength[index], group->halfWidth[index], group->reach[index],
        group->dirX[index], group->dirY[index],
    };
    return shape;
}

#endif
