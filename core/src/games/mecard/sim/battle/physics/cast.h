#ifndef PHYSICS_CAST_H
#define PHYSICS_CAST_H

#include <math.h>

#include "capsule.h"
#include "shapes.h"
#include "world.h"

/**
 * Where a shape cast along a way stops, and when it was blocked, where: the point it was refused, and the last
 * point before it that was not, brushing as it may be.
 */
typedef struct {
    double x;
    double y;
    double distance;
    int blocked;
    double blockedX;
    double blockedY;
    double openX;
    double openY;
} Cast;

/**
 * What a point is to a moving shape: free to stop at, brushing a body, which it goes past without stopping,
 * or blocked.
 */
enum { FREE, BRUSHING, BLOCKED };

/**
 * A cast being walked: what moves, among what, and the bodies and the walls inside the arena near its way. A
 * cast not bounded by the arena has no wall near.
 */
typedef struct {
    const Group* group;
    const Shape* mover;
    int bounded;
    const int* near;
    int count;
    const int* nearWalls;
    int wallCount;
} Way;

/** What a point is to a moving shape among some bodies of a group, a verdict taking over a lighter one. */
static int probeAmong(
    const Group* group, const int* near, int count, const Shape* mover, double x, double y, int verdict
){
    for(int at = 0; at < count; at++){
        int index = near[at];
        Shape other = shapeAt(group, index);
        double gap = shapeGap(mover, x, y, &other, group->x[index], group->y[index]);
        if(gap < -rules.slack) return BLOCKED;
        if(gap < 0) verdict = BRUSHING;
    }
    return verdict;
}

/** One look at each wall and body near the way, which tells the three answers at once. */
static int probe(const Way* way, double x, double y){
    const Group* group = way->group;
    if(way->bounded && group->hasArena && crossesWalls(way->mover, x, y, group->width, group->height)){
        return BLOCKED;
    }
    int verdict = way->wallCount > 0
        ? probeAmong(group->walls, way->nearWalls, way->wallCount, way->mover, x, y, FREE)
        : FREE;
    if(verdict == BLOCKED) return BLOCKED;
    return probeAmong(group, way->near, way->count, way->mover, x, y, verdict);
}

/**
 * Where a shape overlapping an obstacle by less than the slack stops, blocked: backed along its way until it
 * touches nothing, or where it stood when it cannot be. Backing is not going: its distance is none.
 */
static void backOut(const Way* way, double fromX, double fromY, double dirX, double dirY, Cast* cast){
    cast->x = fromX;
    cast->y = fromY;
    cast->distance = 0;
    for(double back = rules.backStep; back <= rules.slack; back += rules.backStep){
        double x = fromX - dirX * back;
        double y = fromY - dirY * back;
        if(probe(way, x, y) == FREE){
            cast->x = x;
            cast->y = y;
            return;
        }
    }
}

/**
 * Move a shape from a point along a direction, a step at a time, up to a distance or the first obstacle.
 *
 * What blocks the way is tested with obstacles a little smaller than they are, by the slack, so a shape
 * brushing past one goes on, and one against it can still leave it. Once blocked, the shape stops at the last
 * point where it touched nothing. A move ending inside the slack is tried further: it is blocked too when
 * going on would be.
 */
static Cast castShape(
    const Group* group, const Shape* mover, double fromX, double fromY, double dirX, double dirY,
    double distance, int bounded
){
    static int near[MAX_BODIES];
    static int nearWalls[MAX_BODIES];
    // PRECONDITION: THE BODIES AND WALLS NEAR ALL THE WAY THAT MAY BE TRIED //
    double behind = (distance < 0 ? distance : 0) - rules.slack;
    double beyond = (distance > 0 ? distance : 0) + rules.lookAhead + rules.step;
    double startX = fromX + dirX * behind;
    double startY = fromY + dirY * behind;
    double endX = fromX + dirX * beyond;
    double endY = fromY + dirY * beyond;
    int count = nearBodies(group, startX, startY, endX, endY, mover->reach, near);
    int wallCount = bounded && group->walls
        ? nearBodies(group->walls, startX, startY, endX, endY, mover->reach, nearWalls)
        : 0;
    Way way = { group, mover, bounded, near, count, nearWalls, wallCount };
    // STEP BY STEP //
    double raw = ceil(distance / rules.step);
    int steps = raw > 1 ? (int) raw : 1;
    Cast cast = { fromX, fromY, 0, 0, 0, 0, fromX, fromY };
    double reachedX = fromX;
    double reachedY = fromY;
    double travelled = 0;
    int reached = probe(&way, fromX, fromY);
    int hasContact = reached == FREE;
    for(int step = 1; step <= steps; step++){
        double length = distance * step / steps;
        double x = fromX + dirX * length;
        double y = fromY + dirY * length;
        int verdict = probe(&way, x, y);
        if(verdict == BLOCKED){
            if(!hasContact) backOut(&way, fromX, fromY, dirX, dirY, &cast);
            cast.blocked = 1;
            cast.blockedX = x;
            cast.blockedY = y;
            return cast;
        }
        reached = verdict;
        reachedX = x;
        reachedY = y;
        travelled = length;
        cast.openX = x;
        cast.openY = y;
        if(verdict == FREE){
            cast.x = x;
            cast.y = y;
            cast.distance = length;
            hasContact = 1;
        }
    }
    // LOOK AHEAD //
    if(distance > 0 && reached != FREE){
        for(double ahead = rules.step; ahead <= rules.lookAhead; ahead += rules.step){
            double x = fromX + dirX * (distance + ahead);
            double y = fromY + dirY * (distance + ahead);
            int verdict = probe(&way, x, y);
            if(verdict == BLOCKED){
                if(!hasContact) backOut(&way, fromX, fromY, dirX, dirY, &cast);
                cast.blocked = 1;
                cast.blockedX = x;
                cast.blockedY = y;
                return cast;
            }
            cast.openX = x;
            cast.openY = y;
            if(verdict == FREE) break;
        }
    }
    cast.x = reachedX;
    cast.y = reachedY;
    cast.distance = travelled;
    return cast;
}

#endif
