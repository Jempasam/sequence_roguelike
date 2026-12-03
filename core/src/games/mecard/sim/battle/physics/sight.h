#ifndef PHYSICS_SIGHT_H
#define PHYSICS_SIGHT_H

#include <math.h>
#include <stdlib.h>

#include "capsule.h"
#include "shapes.h"
#include "world.h"

/** The most eyes looking at once. */
#define MAX_EYES MAX_BODIES

/** How many numbers describe an eye: its point, x and y, where it faces, x and y, half its angle, its limit. */
#define EYE_FIELDS 6

/** The narrowest angle that counts, in radians: what rounding leaves between two shadows is not seen. */
#define SIGHT_EPSILON 1e-9

/** The most pieces of angle a target is cut into by the shadows over it. */
#define MAX_PIECES (MAX_BODIES + 4)

/** How far apart the rays of the outline of a field are at most, in radians. */
#define FIELD_STEP 0.0872664625997165

/** How far to each side of the edge of a shadow a ray is cast, in radians. */
#define EDGE_NUDGE 1e-4

/** How many parts the angle a body covers is cut into, so the outline of a field follows its curve. */
#define BODY_PARTS 8

/** The most rays an outline is made of. */
#define MAX_RAYS 8192

/** How far a ray of a field goes when nothing at all stops it, in meters. */
#define FAR_AWAY 1e4

#define HALF_TURN 3.14159265358979323846
#define TURN_ANGLE (2 * HALF_TURN)

/** A look from a point: where it faces, half the angle it sees around that, and how far, from the point. */
typedef struct {
    double x;
    double y;
    double dirX;
    double dirY;
    double half;
    double limit;
} Look;

/** A stretch of angle, in radians, from a reference direction. */
typedef struct {
    double from;
    double to;
} Piece;

static double eyes[MAX_EYES * EYE_FIELDS];

static Look lookAt(int index){
    const double* eye = eyes + index * EYE_FIELDS;
    Look look = { eye[0], eye[1], eye[2], eye[3], eye[4], eye[5] };
    return look;
}

/** An angle brought within half a turn of nothing. */
static double wrapped(double angle){
    while(angle > HALF_TURN) angle -= TURN_ANGLE;
    while(angle < -HALF_TURN) angle += TURN_ANGLE;
    return angle;
}

/** Does a body of a group hold a point? */
static int holdsPoint(const Group* group, int index, double px, double py){
    Shape shape = shapeAt(group, index);
    double x = group->x[index];
    double y = group->y[index];
    if(shape.kind == SHAPE_DISK) return distanceBetween(x, y, px, py) <= shape.halfLength;
    return boxDistance(&shape, x, y, px, py) <= 0;
}

/** Are two bodies of two groups one and the same: the same shape at the same pose? */
static int sameBody(const Group* first, int one, const Group* second, int other){
    return first->x[one] == second->x[other] && first->y[one] == second->y[other]
        && first->dirX[one] == second->dirX[other] && first->dirY[one] == second->dirY[other]
        && first->halfLength[one] == second->halfLength[other] && first->halfWidth[one] == second->halfWidth[other]
        && first->kind[one] == second->kind[other];
}

/** Widen a span with the angle of a point from a reference. */
static void widen(Piece* span, double angle){
    if(angle < span->from) span->from = angle;
    if(angle > span->to) span->to = angle;
}

/**
 * The angle a body covers within a limit, seen from a point it does not hold, from the reference direction of
 * its middle. Both shapes being convex, it is one stretch under half a turn on each side.
 *
 * @return 0 when no part of it lies within the limit.
 */
static int spanOf(
    const Group* group, int index, double fromX, double fromY, double limit, double* reference, Piece* span
){
    Shape shape = shapeAt(group, index);
    double x = group->x[index] - fromX;
    double y = group->y[index] - fromY;
    double center = atan2(y, x);
    *reference = center;
    if(shape.kind == SHAPE_DISK){
        double distance = sqrt(x * x + y * y);
        double radius = shape.halfLength;
        if(distance - radius > limit) return 0;
        double half;
        // THE LIMIT CUTS THE DISK BEFORE ITS TANGENTS: THE ANGLE IS THAT OF THE TWO CIRCLES CROSSING //
        if(limit * limit < distance * distance - radius * radius){
            double cosine = (distance * distance + limit * limit - radius * radius) / (2 * distance * limit);
            half = acos(cosine > 1 ? 1 : cosine);
        }
        else half = asin(radius / distance);
        span->from = -half;
        span->to = half;
        return 1;
    }
    double alongX = shape.dirX * shape.halfLength;
    double alongY = shape.dirY * shape.halfLength;
    double acrossX = -shape.dirY * shape.halfWidth;
    double acrossY = shape.dirX * shape.halfWidth;
    double corners[4][2] = {
        { x + alongX + acrossX, y + alongY + acrossY }, { x + alongX - acrossX, y + alongY - acrossY },
        { x - alongX - acrossX, y - alongY - acrossY }, { x - alongX + acrossX, y - alongY + acrossY },
    };
    span->from = INFINITY;
    span->to = -INFINITY;
    for(int corner = 0; corner < 4; corner++){
        double ax = corners[corner][0];
        double ay = corners[corner][1];
        if(ax * ax + ay * ay <= limit * limit) widen(span, wrapped(atan2(ay, ax) - center));
        if(limit == INFINITY) continue;
        // WHERE THE LIMIT CROSSES THE SIDE STARTING AT THIS CORNER //
        double wayX = corners[(corner + 1) % 4][0] - ax;
        double wayY = corners[(corner + 1) % 4][1] - ay;
        double a = wayX * wayX + wayY * wayY;
        double b = 2 * (ax * wayX + ay * wayY);
        double c = ax * ax + ay * ay - limit * limit;
        double square = b * b - 4 * a * c;
        if(a == 0 || square < 0) continue;
        for(int side = -1; side <= 1; side += 2){
            double share = (-b + side * sqrt(square)) / (2 * a);
            if(share < 0 || share > 1) continue;
            widen(span, wrapped(atan2(ay + wayY * share, ax + wayX * share) - center));
        }
    }
    return span->from <= span->to;
}

/** Take a stretch of angle out of some pieces, the part of it the body in front covers only. */
static int shade(
    Piece* pieces, int count, Piece shadow, double reference, const Look* look,
    const Group* blockers, int blocker, const Group* targets, int target
){
    static Piece kept[MAX_PIECES];
    int left = 0;
    for(int at = 0; at < count; at++){
        Piece piece = pieces[at];
        double from = larger(piece.from, shadow.from);
        double to = piece.to < shadow.to ? piece.to : shadow.to;
        int covered = to - from > SIGHT_EPSILON;
        if(covered){
            // WHICH ONE IS IN FRONT: ONE RAY TELLS, THE TWO BODIES BEING CONVEX AND APART //
            double middle = reference + (from + to) / 2;
            double dirX = cos(middle);
            double dirY = sin(middle);
            double front = bodyEntry(blockers, blocker, look->x, look->y, dirX, dirY);
            double behind = bodyEntry(targets, target, look->x, look->y, dirX, dirY);
            covered = front >= 0 && (behind < 0 || front < behind);
        }
        if(!covered){
            if(left < MAX_PIECES) kept[left++] = piece;
            continue;
        }
        if(from - piece.from > SIGHT_EPSILON && left < MAX_PIECES) kept[left++] = (Piece) { piece.from, from };
        if(piece.to - to > SIGHT_EPSILON && left < MAX_PIECES) kept[left++] = (Piece) { to, piece.to };
    }
    for(int at = 0; at < left; at++) pieces[at] = kept[at];
    return left;
}

/**
 * Take the shadows of the blockers of a group out of the pieces of angle a look sees of a target: how many
 * pieces are left. A blocker holding the eye, or being the target, casts none.
 */
static int shadows(
    Piece* pieces, int count, double reference, const Look* look,
    const Group* blockers, const Group* targets, int target
){
    static int near[MAX_BODIES];
    // ONLY WHAT LIES ALONG THE WAY TO THE TARGET MAY CAST A SHADOW OVER IT //
    int nearby = nearBodies(
        blockers, look->x, look->y, targets->x[target], targets->y[target], targets->reach[target], near);
    for(int at = 0; at < nearby && count > 0; at++){
        int blocker = near[at];
        if(sameBody(blockers, blocker, targets, target) || holdsPoint(blockers, blocker, look->x, look->y)) continue;
        double center;
        Piece shadow;
        if(!spanOf(blockers, blocker, look->x, look->y, INFINITY, &center, &shadow)) continue;
        double offset = wrapped(center - reference);
        for(int turn = -1; turn <= 1 && count > 0; turn++){
            Piece moved = { shadow.from + offset + turn * TURN_ANGLE, shadow.to + offset + turn * TURN_ANGLE };
            count = shade(pieces, count, moved, reference, look, blockers, blocker, targets, target);
        }
    }
    return count;
}

/**
 * Does a look see any part of a target: the angle it covers within the cone and the limit, less the shadows
 * of the blockers in front of it and of the walls of their arena.
 */
static int looksAt(const Look* look, const Group* blockers, const Group* targets, int target){
    static Piece pieces[MAX_PIECES];
    if(holdsPoint(targets, target, look->x, look->y)) return 1;
    double reference;
    Piece span;
    if(!spanOf(targets, target, look->x, look->y, look->limit, &reference, &span)) return 0;
    // THE CONE //
    int count = 0;
    if(look->half >= HALF_TURN) pieces[count++] = span;
    else {
        double center = wrapped(atan2(look->dirY, look->dirX) - reference);
        for(int turn = -1; turn <= 1; turn++){
            double from = larger(span.from, center - look->half + turn * TURN_ANGLE);
            double to = center + look->half + turn * TURN_ANGLE;
            if(span.to < to) to = span.to;
            if(to - from > SIGHT_EPSILON) pieces[count++] = (Piece) { from, to };
        }
    }
    if(count == 0) return 0;
    // THE SHADOWS //
    if(blockers->walls) count = shadows(pieces, count, reference, look, blockers->walls, targets, target);
    count = shadows(pieces, count, reference, look, blockers, targets, target);
    return count > 0;
}

/** The targets at least one of the eyes sees, by their place, in order: their count. */
static int seenBodies(const Group* blockers, const Group* targets, int lookers, int* found){
    int count = 0;
    for(int target = 0; target < targets->count; target++){
        for(int index = 0; index < lookers; index++){
            Look look = lookAt(index);
            if(!looksAt(&look, blockers, targets, target)) continue;
            found[count++] = target;
            break;
        }
    }
    return count;
}

/** How far a ray goes from a point within the walls of an arena before it meets one. */
static double wallDistance(const Group* group, double x, double y, double dirX, double dirY){
    double alongX = dirX > 0 ? (group->width - x) / dirX : dirX < 0 ? -x / dirX : INFINITY;
    double alongY = dirY > 0 ? (group->height - y) / dirY : dirY < 0 ? -y / dirY : INFINITY;
    return larger(0, alongX < alongY ? alongX : alongY);
}

static int ascending(const void* first, const void* second){
    double gap = *(const double*) first - *(const double*) second;
    return gap < 0 ? -1 : gap > 0 ? 1 : 0;
}

/** Keep the angle of a ray, from where the look faces, when the cone holds it. */
static int aim(double* rays, int count, double angle, double half){
    angle = wrapped(angle);
    if(angle < -half || angle > half || count >= MAX_RAYS) return count;
    rays[count] = angle;
    return count + 1;
}

/** Aim rays along each edge of the shadows of the bodies of a group, across them and at their corners. */
static int aimAtBodies(
    double* rays, int count, const Look* look, const Group* group, double facing, double half
){
    for(int index = 0; index < group->count; index++){
        if(holdsPoint(group, index, look->x, look->y)) continue;
        double center;
        Piece span;
        if(!spanOf(group, index, look->x, look->y, INFINITY, &center, &span)) continue;
        for(int part = 0; part <= BODY_PARTS; part++){
            double angle = center - facing + span.from + (span.to - span.from) * part / BODY_PARTS;
            count = aim(rays, count, angle, half);
            if(part == 0 || part == BODY_PARTS){
                count = aim(rays, count, angle - EDGE_NUDGE, half);
                count = aim(rays, count, angle + EDGE_NUDGE, half);
            }
        }
        Shape shape = shapeAt(group, index);
        if(shape.kind != SHAPE_BOX) continue;
        for(int corner = 0; corner < 4; corner++){
            double along = corner & 1 ? shape.halfLength : -shape.halfLength;
            double across = corner & 2 ? shape.halfWidth : -shape.halfWidth;
            double x = group->x[index] + shape.dirX * along - shape.dirY * across - look->x;
            double y = group->y[index] + shape.dirY * along + shape.dirX * across - look->y;
            double angle = atan2(y, x) - facing;
            count = aim(rays, count, angle - EDGE_NUDGE, half);
            count = aim(rays, count, angle, half);
            count = aim(rays, count, angle + EDGE_NUDGE, half);
        }
    }
    return count;
}

/** How far a ray of a look goes before a body of a group stops it, no farther than a distance. */
static double stoppedBy(const Group* group, const Look* look, double dirX, double dirY, double distance){
    for(int index = 0; index < group->count; index++){
        if(holdsPoint(group, index, look->x, look->y)) continue;
        double entry = bodyEntry(group, index, look->x, look->y, dirX, dirY);
        if(entry >= 0 && entry < distance) distance = entry;
    }
    return distance;
}

/**
 * The outline of what a look sees, x then y of each point, going around where it faces: rays at both sides of
 * the cone, every few degrees between them, along each edge of a shadow and across each body and wall, and at
 * each corner of the arena.
 *
 * @return How many points there are.
 */
static int outline(const Look* look, const Group* blockers, double* points){
    static double rays[MAX_RAYS];
    double facing = atan2(look->dirY, look->dirX);
    double half = look->half >= HALF_TURN ? HALF_TURN : look->half;
    int count = 0;
    // THE CONE //
    int steps = (int) ceil(2 * half / FIELD_STEP);
    for(int step = 0; step <= steps; step++){
        count = aim(rays, count, steps > 0 ? -half + 2 * half * step / steps : 0, half);
    }
    // THE CORNERS OF THE ARENA //
    if(blockers->hasArena){
        for(int corner = 0; corner < 4; corner++){
            double x = (corner & 1 ? blockers->width : 0) - look->x;
            double y = (corner & 2 ? blockers->height : 0) - look->y;
            count = aim(rays, count, atan2(y, x) - facing, half);
        }
    }
    // THE WALLS AND THE BODIES //
    if(blockers->walls) count = aimAtBodies(rays, count, look, blockers->walls, facing, half);
    count = aimAtBodies(rays, count, look, blockers, facing, half);
    qsort(rays, count, sizeof(double), ascending);
    // EACH RAY, TO WHAT STOPS IT //
    for(int at = 0; at < count; at++){
        double dirX = cos(facing + rays[at]);
        double dirY = sin(facing + rays[at]);
        double distance = look->limit < FAR_AWAY ? look->limit : FAR_AWAY;
        if(blockers->hasArena){
            double wall = wallDistance(blockers, look->x, look->y, dirX, dirY);
            if(wall < distance) distance = wall;
        }
        if(blockers->walls) distance = stoppedBy(blockers->walls, look, dirX, dirY, distance);
        distance = stoppedBy(blockers, look, dirX, dirY, distance);
        points[at * 2] = look->x + dirX * distance;
        points[at * 2 + 1] = look->y + dirY * distance;
    }
    return count;
}

#endif
