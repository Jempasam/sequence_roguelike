#include "capsule.h"
#include "cast.h"
#include "path.h"
#include "shapes.h"
#include "sight.h"
#include "world.h"

/** The answers of the last query: places, distances and points. */
static double answers[(MAX_CELLS + 1) * 2];

/** The shape the queries test or move. */
static Shape moving;

/** Set the measures of the rules, once, before any query. */
void setRules(
    double step, double slack, double lookAhead, double backStep, double cell, double startReach, double reached
){
    rules = (Rules) { step, slack, lookAhead, backStep, cell, startReach, reached };
}

/** Where the room of the groups stands, to come back to with `release`. */
int mark(void){
    return cursor;
}

/** Free every group created since a mark. */
void release(int position){
    cursor = position;
}

/** A new group of a number of bodies, to fill through `groupBodies`; 0 when there is no room. */
Group* createGroup(int count){
    return allocateGroup(count);
}

/** Where the measures of the bodies of a group are written, one array after the other. */
double* groupBodies(Group* group){
    return group->x;
}

/** Give a group the box of an arena. */
void setArena(Group* group, double width, double height){
    group->hasArena = 1;
    group->width = width;
    group->height = height;
}

/** Give a group the walls standing inside its arena, written as the shapes of another group. */
void setWalls(Group* group, const Group* walls){
    group->walls = walls;
}

/** Where the answers of a query are read. */
double* results(void){
    return answers;
}

/** Set the shape the next queries test or move. */
void setMover(int kind, double halfLength, double halfWidth, double reach, double dirX, double dirY){
    moving = (Shape) { kind, halfLength, halfWidth, reach, dirX, dirY };
}

/** Do two capsules, each a segment and a radius, touch? */
int capsulesTouch(
    double ax, double ay, double bx, double by, double ar,
    double cx, double cy, double dx, double dy, double dr
){
    return capsulesMeet(ax, ay, bx, by, ar, cx, cy, dx, dy, dr);
}

/** The bodies of a group whose enclosing disk may touch a capsule: their count, their places in the answers. */
int bodiesTouching(Group* group, double ax, double ay, double bx, double by, double radius){
    static int found[MAX_BODIES];
    int count = nearBodies(group, ax, ay, bx, by, radius, found);
    for(int index = 0; index < count; index++) answers[index] = found[index];
    return count;
}

/** What the shape set at a point overlaps: a body by its place, -1 for nothing, -2 for a wall. */
int overlap(Group* group, double x, double y, double slack, int bounded){
    return overlapping(group, &moving, x, y, slack, bounded);
}

/** The bodies the shape set at a point overlaps: their count, their places in the answers. */
int overlapAll(Group* group, double x, double y, double slack){
    static int found[MAX_BODIES];
    int count = overlappingAll(group, &moving, x, y, slack, found);
    for(int index = 0; index < count; index++) answers[index] = found[index];
    return count;
}

/**
 * Cast the shape along a direction. Answers where it stops, x and y, how far it went, then where it was
 * blocked, x and y, and the last point before it that was not, x and y. 1 when it was blocked.
 */
int cast(Group* group, double x, double y, double dirX, double dirY, double distance, int bounded){
    Cast result = castShape(group, &moving, x, y, dirX, dirY, distance, bounded);
    answers[0] = result.x;
    answers[1] = result.y;
    answers[2] = result.distance;
    answers[3] = result.blockedX;
    answers[4] = result.blockedY;
    answers[5] = result.openX;
    answers[6] = result.openY;
    return result.blocked;
}

/** The body a line meets first within a reach, -1 for none. Answers how far the line goes. */
int ray(Group* group, double x, double y, double dirX, double dirY, double reach){
    return firstAlong(group, x, y, dirX, dirY, reach, &answers[0]);
}

/** Where the eyes of the next sight query are written, each as `EYE_FIELDS` numbers. */
double* eyeBuffer(void){
    return eyes;
}

/** The targets the first eyes written see past the blockers: their count, their places in the answers. */
int seen(Group* blockers, Group* targets, int count){
    static int found[MAX_BODIES];
    int total = seenBodies(blockers, targets, count, found);
    for(int index = 0; index < total; index++) answers[index] = found[index];
    return total;
}

/** The outline of what the first eye written sees past the blockers: its points, x then y in the answers. */
int field(Group* blockers){
    Look look = lookAt(0);
    return outline(&look, blockers, answers);
}

/** The turns of the way to a target, x then y in the answers: their count, -1 for an arena it cannot search. */
int findPath(
    Group* stand, Group* walk, Group* strikables, double x, double y, double targetX, double targetY,
    int target, double contact, int bounded, int turns
){
    Search search = { stand, walk, strikables, &moving, targetX, targetY, target, contact, bounded, 0, 0 };
    return searchPath(&search, x, y, turns, answers);
}
