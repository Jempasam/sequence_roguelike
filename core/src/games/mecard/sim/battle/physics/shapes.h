#ifndef PHYSICS_SHAPES_H
#define PHYSICS_SHAPES_H

#include <math.h>

#include "capsule.h"
#include "world.h"

/** What {@link overlapping} gives when nothing overlaps, and when a wall does. */
enum { NOTHING = -1, WALL = -2 };

/**
 * The geometry below does the very operations of the TypeScript shapes, in the same order, so both give the
 * same bits.
 */
static inline double distanceBetween(double ax, double ay, double bx, double by){
    double x = bx - ax;
    double y = by - ay;
    return sqrt(x * x + y * y);
}

static inline double larger(double first, double second){
    return first > second ? first : second;
}

/** How far a point lies from a box, negative inside, down to the nearest side. */
static double boxDistance(const Shape* box, double x, double y, double px, double py){
    double offsetX = px - x;
    double offsetY = py - y;
    double rightX = -box->dirY;
    double rightY = box->dirX;
    double beyondAlong = fabs(offsetX * box->dirX + offsetY * box->dirY) - box->halfLength;
    double beyondAcross = fabs(offsetX * rightX + offsetY * rightY) - box->halfWidth;
    if(beyondAlong > 0 || beyondAcross > 0){
        double along = larger(beyondAlong, 0);
        double across = larger(beyondAcross, 0);
        return sqrt(along * along + across * across);
    }
    return larger(beyondAlong, beyondAcross);
}

/** How far a box reaches from its middle along an axis. */
static double halfAlong(const Shape* box, double axisX, double axisY){
    double rightX = -box->dirY;
    double rightY = box->dirX;
    return fabs(axisX * box->dirX + axisY * box->dirY) * box->halfLength
        + fabs(axisX * rightX + axisY * rightY) * box->halfWidth;
}

/** The widest of the gaps along the four sides of two boxes. */
static double boxGap(
    const Shape* other, double otherX, double otherY, const Shape* mover, double x, double y
){
    double betweenX = x - otherX;
    double betweenY = y - otherY;
    double axes[4][2] = {
        { other->dirX, other->dirY }, { -other->dirY, other->dirX },
        { mover->dirX, mover->dirY }, { -mover->dirY, mover->dirX },
    };
    double widest = -INFINITY;
    for(int index = 0; index < 4; index++){
        double axisX = axes[index][0];
        double axisY = axes[index][1];
        double gap = fabs(betweenX * axisX + betweenY * axisY)
            - halfAlong(other, axisX, axisY) - halfAlong(mover, axisX, axisY);
        widest = larger(widest, gap);
    }
    return widest;
}

/** How far a shape at a point lies from another at its own, negative when they overlap. */
static double shapeGap(
    const Shape* mover, double x, double y, const Shape* other, double otherX, double otherY
){
    if(mover->kind == SHAPE_DISK){
        if(other->kind == SHAPE_DISK){
            return distanceBetween(otherX, otherY, x, y) - (other->halfLength + mover->halfLength);
        }
        return boxDistance(other, otherX, otherY, x, y) - mover->halfLength;
    }
    if(other->kind == SHAPE_DISK) return boxDistance(mover, x, y, otherX, otherY) - other->halfLength;
    return boxGap(other, otherX, otherY, mover, x, y);
}

static int inside(double x, double y, double radius, double width, double height){
    return x - radius >= 0 && y - radius >= 0 && x + radius <= width && y + radius <= height;
}

/** Does a shape at a point cross the walls of an arena? */
static int crossesWalls(const Shape* shape, double x, double y, double width, double height){
    if(shape->kind == SHAPE_DISK) return !inside(x, y, shape->halfLength, width, height);
    double alongX = shape->dirX * shape->halfLength;
    double alongY = shape->dirY * shape->halfLength;
    double acrossX = -shape->dirY * shape->halfWidth;
    double acrossY = shape->dirX * shape->halfWidth;
    return !inside(x + alongX + acrossX, y + alongY + acrossY, 0, width, height)
        || !inside(x + alongX - acrossX, y + alongY - acrossY, 0, width, height)
        || !inside(x - alongX - acrossX, y - alongY - acrossY, 0, width, height)
        || !inside(x - alongX + acrossX, y - alongY + acrossY, 0, width, height);
}

/**
 * Does a shape set at a point cross a wall of the arena of a group: an edge of its box, or by more than a slack
 * one of the walls inside it?
 */
static int hitsWall(const Group* group, const Shape* mover, double x, double y, double slack){
    static int near[MAX_BODIES];
    if(group->hasArena && crossesWalls(mover, x, y, group->width, group->height)) return 1;
    const Group* walls = group->walls;
    if(!walls) return 0;
    int count = nearBodies(walls, x, y, x, y, slack < 0 ? INFINITY : mover->reach, near);
    for(int at = 0; at < count; at++){
        int index = near[at];
        Shape other = shapeAt(walls, index);
        if(shapeGap(mover, x, y, &other, walls->x[index], walls->y[index]) < -slack) return 1;
    }
    return 0;
}

/**
 * What a shape set at a point overlaps by more than a slack: a wall of the arena of the group when bounded,
 * else the first body of the group, else nothing.
 */
static int overlapping(
    const Group* group, const Shape* mover, double x, double y, double slack, int bounded
){
    static int near[MAX_BODIES];
    if(bounded && hitsWall(group, mover, x, y, slack)) return WALL;
    // PRECONDITION: ONLY BODIES TOUCHING CAN OVERLAP, WHILE A NEGATIVE SLACK ASKS FOR BODIES APART TOO //
    int count = nearBodies(group, x, y, x, y, slack < 0 ? INFINITY : mover->reach, near);
    for(int at = 0; at < count; at++){
        int index = near[at];
        Shape other = shapeAt(group, index);
        if(shapeGap(mover, x, y, &other, group->x[index], group->y[index]) < -slack) return index;
    }
    return NOTHING;
}

/**
 * Every body of a group a shape set at a point overlaps by more than a slack, by their place, in order.
 *
 * @return How many there are.
 */
static int overlappingAll(
    const Group* group, const Shape* mover, double x, double y, double slack, int* found
){
    static int near[MAX_BODIES];
    int count = nearBodies(group, x, y, x, y, slack < 0 ? INFINITY : mover->reach, near);
    int overlapped = 0;
    for(int at = 0; at < count; at++){
        int index = near[at];
        Shape other = shapeAt(group, index);
        if(shapeGap(mover, x, y, &other, group->x[index], group->y[index]) < -slack) found[overlapped++] = index;
    }
    return overlapped;
}

/** How far along a line a disk is first met, negative when the line misses it. */
static double diskEntry(
    const Shape* disk, double x, double y, double fromX, double fromY, double dirX, double dirY
){
    double offsetX = x - fromX;
    double offsetY = y - fromY;
    double along = dirX * offsetX + dirY * offsetY;
    double across = offsetX * offsetX + offsetY * offsetY - along * along;
    double square = disk->halfLength * disk->halfLength;
    if(across > square) return -1;
    double half = sqrt(square - across);
    if(along + half < 0) return -1;
    return larger(0, along - half);
}

/** How far along a line a box is first met, negative when the line misses it. */
static double boxEntry(
    const Shape* box, double x, double y, double fromX, double fromY, double dirX, double dirY
){
    double offsetX = fromX - x;
    double offsetY = fromY - y;
    double sideX = -box->dirY;
    double sideY = box->dirX;
    double slabs[2][3] = {
        { offsetX * box->dirX + offsetY * box->dirY, dirX * box->dirX + dirY * box->dirY, box->halfLength },
        { offsetX * sideX + offsetY * sideY, dirX * sideX + dirY * sideY, box->halfWidth },
    };
    double near = -INFINITY;
    double far = INFINITY;
    for(int index = 0; index < 2; index++){
        double start = slabs[index][0];
        double speed = slabs[index][1];
        double half = slabs[index][2];
        if(speed == 0){
            if(fabs(start) > half) return -1;
            continue;
        }
        double first = (-half - start) / speed;
        double second = (half - start) / speed;
        near = larger(near, first < second ? first : second);
        double last = first > second ? first : second;
        if(last < far) far = last;
    }
    if(near > far || far < 0) return -1;
    return larger(0, near);
}

/** How far along a line a body of a group is first met, negative when the line misses it. */
static double bodyEntry(
    const Group* group, int index, double fromX, double fromY, double dirX, double dirY
){
    Shape shape = shapeAt(group, index);
    double x = group->x[index];
    double y = group->y[index];
    return shape.kind == SHAPE_DISK
        ? diskEntry(&shape, x, y, fromX, fromY, dirX, dirY)
        : boxEntry(&shape, x, y, fromX, fromY, dirX, dirY);
}

/**
 * The body of a group a line meets first within a reach, the later of two met as far, none for none: a wall
 * inside the arena met first stops the line short of any body.
 *
 * @param reached - Told how far the line goes: to that body or wall, else its whole reach.
 */
static int firstAlong(
    const Group* group, double fromX, double fromY, double dirX, double dirY, double reach, double* reached
){
    int hit = NOTHING;
    const Group* walls = group->walls;
    for(int index = 0; walls && index < walls->count; index++){
        double entry = bodyEntry(walls, index, fromX, fromY, dirX, dirY);
        if(entry >= 0 && entry <= reach) reach = entry;
    }
    for(int index = 0; index < group->count; index++){
        double entry = bodyEntry(group, index, fromX, fromY, dirX, dirY);
        if(entry >= 0 && entry <= reach){
            reach = entry;
            hit = index;
        }
    }
    *reached = reach;
    return hit;
}

#endif
