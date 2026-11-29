#ifndef PHYSICS_PATH_H
#define PHYSICS_PATH_H

#include <math.h>

#include "cast.h"
#include "shapes.h"
#include "world.h"

/** The most cells the grid of a path holds: an arena of some thirty meters of side. */
#define MAX_CELLS 16384

/** The most entries the cells left to search take, a cell being put in again for each lower cost. */
#define MAX_OPEN (MAX_CELLS * 16)

/** What {@link searchPath} gives for an arena too large, or without walls. */
#define PATH_FAILED -1

/** What a search reads of each cell, by its place in the grid. */
static double costs[MAX_CELLS];
static double lefts[MAX_CELLS];
static int cameFrom[MAX_CELLS];
static signed char standing[MAX_CELLS];

/** The cells of the way found, in order, and the points they stand for, the target maybe after them. */
static int found[MAX_CELLS];
static double wayX[MAX_CELLS + 1];
static double wayY[MAX_CELLS + 1];

/**
 * The cells left to search, each with what it is thought to cost: a binary heap, taken out the cheapest
 * first, the first of the ties by its place in the grid. A cell given a lower cost is put in again, and what
 * it held before is skipped when it comes out.
 */
static int openCells[MAX_OPEN];
static double openCosts[MAX_OPEN];
static double lastCosts[MAX_CELLS];
static int openCount;

static int before(int first, int second){
    return openCosts[first] < openCosts[second]
        || (openCosts[first] == openCosts[second] && openCells[first] < openCells[second]);
}

static void swapOpen(int first, int second){
    int cell = openCells[first];
    double cost = openCosts[first];
    openCells[first] = openCells[second];
    openCosts[first] = openCosts[second];
    openCells[second] = cell;
    openCosts[second] = cost;
}

static void addOpen(int cell, double cost){
    if(openCount >= MAX_OPEN) return;
    lastCosts[cell] = cost;
    openCells[openCount] = cell;
    openCosts[openCount] = cost;
    int index = openCount++;
    while(index > 0){
        int parent = (index - 1) >> 1;
        if(!before(index, parent)) return;
        swapOpen(index, parent);
        index = parent;
    }
}

static void sinkOpen(void){
    int index = 0;
    for(;;){
        int left = index * 2 + 1;
        int right = left + 1;
        int first = index;
        if(left < openCount && before(left, first)) first = left;
        if(right < openCount && before(right, first)) first = right;
        if(first == index) return;
        swapOpen(index, first);
        index = first;
    }
}

/** Take out the cheapest cell, negative when there is none left. */
static int popOpen(void){
    while(openCount > 0){
        int cell = openCells[0];
        double cost = openCosts[0];
        openCount--;
        if(openCount > 0){
            openCells[0] = openCells[openCount];
            openCosts[0] = openCosts[openCount];
            sinkOpen();
        }
        if(lastCosts[cell] != cost) continue;
        lastCosts[cell] = NAN;
        return cell;
    }
    return -1;
}

/** Everything a search is about. */
typedef struct {
    const Group* stand;
    const Group* walk;
    const Group* strikables;
    const Shape* mover;
    double targetX;
    double targetY;
    int target;
    double contact;
    int bounded;
    int columns;
    int rows;
} Search;

static double columnX(const Search* search, int cell){
    return cell % search->columns * rules.cell;
}

static double rowY(const Search* search, int cell){
    return cell / search->columns * rules.cell;
}

static int canStand(const Search* search, int cell){
    if(standing[cell] == 0){
        double x = columnX(search, cell);
        double y = rowY(search, cell);
        int clear = overlapping(search->stand, search->mover, x, y, rules.slack, 0) == NOTHING;
        int walled = search->bounded
            && crossesWalls(search->mover, x, y, search->stand->width, search->stand->height);
        standing[cell] = clear && !walled ? 1 : 2;
    }
    return standing[cell] == 1;
}

static double leftFrom(const Search* search, int cell){
    if(isnan(lefts[cell])){
        double apart = distanceBetween(columnX(search, cell), rowY(search, cell), search->targetX, search->targetY);
        lefts[cell] = larger(0, apart - search->contact);
    }
    return lefts[cell];
}

/** Round as JavaScript does: a half goes up. */
static int roundUp(double value){
    double down = floor(value);
    return (int) (value - down >= 0.5 ? down + 1 : down);
}

/** The cells of the way from a point to the target, or to the cell nearest to it: how many there are. */
static int searchCells(const Search* search, double fromX, double fromY){
    static const double neighbors[8][3] = {
        { 1, 0, 1 }, { 0, 1, 1 }, { -1, 0, 1 }, { 0, -1, 1 },
        { 1, 1, M_SQRT2 }, { -1, 1, M_SQRT2 }, { -1, -1, M_SQRT2 }, { 1, -1, M_SQRT2 },
    };
    int total = search->columns * search->rows;
    for(int cell = 0; cell < total; cell++){
        costs[cell] = INFINITY;
        lefts[cell] = NAN;
        lastCosts[cell] = NAN;
        cameFrom[cell] = -1;
        standing[cell] = 0;
    }
    openCount = 0;
    // THE CELLS AROUND THE START //
    int startColumn = roundUp(fromX / rules.cell);
    int startRow = roundUp(fromY / rules.cell);
    int span = (int) ceil(rules.startReach / rules.cell);
    for(int row = startRow - span; row <= startRow + span; row++){
        for(int column = startColumn - span; column <= startColumn + span; column++){
            if(column < 0 || row < 0 || column >= search->columns || row >= search->rows) continue;
            int cell = row * search->columns + column;
            double cost = distanceBetween(columnX(search, cell), rowY(search, cell), fromX, fromY);
            if(cost > rules.startReach || !canStand(search, cell)) continue;
            costs[cell] = cost;
            addOpen(cell, cost + leftFrom(search, cell));
        }
    }
    // A* //
    int best = -1;
    for(int cell = popOpen(); cell >= 0; cell = popOpen()){
        if(best < 0 || leftFrom(search, cell) < leftFrom(search, best)) best = cell;
        if(leftFrom(search, cell) == 0) break;
        int column = cell % search->columns;
        int row = cell / search->columns;
        for(int way = 0; way < 8; way++){
            int x = column + (int) neighbors[way][0];
            int y = row + (int) neighbors[way][1];
            if(x < 0 || y < 0 || x >= search->columns || y >= search->rows) continue;
            int next = y * search->columns + x;
            double cost = costs[cell] + neighbors[way][2] * rules.cell;
            if(cost >= costs[next] || !canStand(search, next)) continue;
            costs[next] = cost;
            cameFrom[next] = cell;
            addOpen(next, cost + leftFrom(search, next));
        }
    }
    if(best < 0) return 0;
    double reached = distanceBetween(columnX(search, best), rowY(search, best), search->targetX, search->targetY);
    if(reached >= distanceBetween(fromX, fromY, search->targetX, search->targetY)) return 0;
    int count = 0;
    for(int cell = best; cell >= 0 && count < MAX_CELLS; cell = cameFrom[cell]) found[count++] = cell;
    return count;
}

/** Does the shape walk straight from a point to another, or into its target on the way? */
static int walksTo(const Search* search, double fromX, double fromY, double toX, double toY){
    double length = distanceBetween(fromX, fromY, toX, toY);
    if(length == 0) return 1;
    double inverse = 1 / length;
    double dirX = (toX - fromX) * inverse;
    double dirY = (toY - fromY) * inverse;
    Cast cast = castShape(search->walk, search->mover, fromX, fromY, dirX, dirY, length, search->bounded);
    if(cast.blocked && search->target >= 0){
        int struck = overlapping(
            search->strikables, search->mover, cast.blockedX, cast.blockedY, rules.slack, 0);
        if(struck == search->target) return 1;
    }
    return cast.distance >= length - rules.reached;
}

/**
 * The way a shape would walk from a point to a target: the points it turns at, the first one in a straight
 * line from where it stands.
 *
 * @param turns - The most turns wanted, negative for all of them.
 * @param points - Told the turns, x then y.
 * @return How many turns are told, none when the shape cannot get any nearer.
 */
static int searchPath(Search* search, double fromX, double fromY, int turns, double* points){
    if(!search->stand->hasArena) return PATH_FAILED;
    search->columns = (int) floor(search->stand->width / rules.cell) + 1;
    search->rows = (int) floor(search->stand->height / rules.cell) + 1;
    if((int64_t) search->columns * search->rows > MAX_CELLS) return PATH_FAILED;
    int cells = searchCells(search, fromX, fromY);
    if(cells == 0) return 0;
    int length = 0;
    for(int at = cells - 1; at >= 0; at--){
        wayX[length] = columnX(search, found[at]);
        wayY[length] = rowY(search, found[at]);
        length++;
    }
    double last = distanceBetween(wayX[length - 1], wayY[length - 1], search->targetX, search->targetY);
    if(last <= search->contact){
        wayX[length] = search->targetX;
        wayY[length] = search->targetY;
        length++;
    }
    // STRAIGHTENED: FROM EACH TURN, THE FARTHEST POINT WALKED TO IN A STRAIGHT LINE //
    double x = fromX;
    double y = fromY;
    int index = 0;
    int count = 0;
    while(index < length && (turns < 0 || count < turns)){
        int next = length - 1;
        while(next > index && !walksTo(search, x, y, wayX[next], wayY[next])) next--;
        x = wayX[next];
        y = wayY[next];
        points[count * 2] = x;
        points[count * 2 + 1] = y;
        count++;
        index = next + 1;
    }
    return count;
}

#endif
