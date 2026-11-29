#ifndef PHYSICS_CAPSULE_H
#define PHYSICS_CAPSULE_H

#include <math.h>
#include <wasm_simd128.h>

#include "world.h"

/** How much wider a precondition takes the capsules to be, so rounding never leaves out a body, in meters. */
#define BROAD_MARGIN 1e-6

/** The square of how far a point lies from a segment, which may be a single point. */
static double pointSegmentSquared(double px, double py, double ax, double ay, double bx, double by){
    double abx = bx - ax;
    double aby = by - ay;
    double length = abx * abx + aby * aby;
    double along = length > 0 ? ((px - ax) * abx + (py - ay) * aby) / length : 0;
    along = along < 0 ? 0 : along > 1 ? 1 : along;
    double x = px - (ax + abx * along);
    double y = py - (ay + aby * along);
    return x * x + y * y;
}

/** On which side of the line through a and b a point lies: the sign of a cross product. */
static double sideOf(double px, double py, double ax, double ay, double bx, double by){
    return (bx - ax) * (py - ay) - (by - ay) * (px - ax);
}

/** Do two capsules, each a segment and a radius, touch? A segment whose ends are one point is a disk. */
static int capsulesMeet(
    double ax, double ay, double bx, double by, double ar,
    double cx, double cy, double dx, double dy, double dr
){
    double c = sideOf(cx, cy, ax, ay, bx, by);
    double d = sideOf(dx, dy, ax, ay, bx, by);
    double a = sideOf(ax, ay, cx, cy, dx, dy);
    double b = sideOf(bx, by, cx, cy, dx, dy);
    if(c * d < 0 && a * b < 0) return 1;
    double nearest = pointSegmentSquared(ax, ay, cx, cy, dx, dy);
    double other = pointSegmentSquared(bx, by, cx, cy, dx, dy);
    if(other < nearest) nearest = other;
    other = pointSegmentSquared(cx, cy, ax, ay, bx, by);
    if(other < nearest) nearest = other;
    other = pointSegmentSquared(dx, dy, ax, ay, bx, by);
    if(other < nearest) nearest = other;
    double reach = ar + dr;
    return nearest <= reach * reach;
}

/**
 * The bodies of a group whose enclosing disk may touch a capsule, by their place, in order: two bodies read at
 * once. A body left out cannot overlap anything the capsule holds.
 *
 * @return How many there are.
 */
static int nearBodies(
    const Group* group, double ax, double ay, double bx, double by, double radius, int* found
){
    double abx = bx - ax;
    double aby = by - ay;
    double length = abx * abx + aby * aby;
    v128_t startX = wasm_f64x2_splat(ax);
    v128_t startY = wasm_f64x2_splat(ay);
    v128_t wayX = wasm_f64x2_splat(abx);
    v128_t wayY = wasm_f64x2_splat(aby);
    v128_t inverse = wasm_f64x2_splat(length > 0 ? 1 / length : 0);
    v128_t zero = wasm_f64x2_splat(0);
    v128_t one = wasm_f64x2_splat(1);
    v128_t wide = wasm_f64x2_splat(radius + BROAD_MARGIN);
    int count = 0;
    for(int index = 0; index < group->count; index += 2){
        v128_t x = wasm_f64x2_sub(wasm_v128_load(group->x + index), startX);
        v128_t y = wasm_f64x2_sub(wasm_v128_load(group->y + index), startY);
        v128_t along = wasm_f64x2_mul(
            wasm_f64x2_add(wasm_f64x2_mul(x, wayX), wasm_f64x2_mul(y, wayY)), inverse);
        along = wasm_f64x2_max(zero, wasm_f64x2_min(along, one));
        x = wasm_f64x2_sub(x, wasm_f64x2_mul(along, wayX));
        y = wasm_f64x2_sub(y, wasm_f64x2_mul(along, wayY));
        v128_t apart = wasm_f64x2_add(wasm_f64x2_mul(x, x), wasm_f64x2_mul(y, y));
        v128_t limit = wasm_f64x2_add(wasm_v128_load(group->reach + index), wide);
        int near = wasm_i64x2_bitmask(wasm_f64x2_le(apart, wasm_f64x2_mul(limit, limit)));
        if(near & 1) found[count++] = index;
        if((near & 2) && index + 1 < group->count) found[count++] = index + 1;
    }
    return count;
}

#endif
