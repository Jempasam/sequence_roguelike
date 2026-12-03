import { MAX_VERTICES, MultiModelSurface, Painter, Primitive, RAW_VERTEX_SIZE, Sprite } from "../../../../../engine/gpu"
import type { Gpu, MultiModel } from "../../../../../engine/gpu"
import { Color } from "../../../../../engine/math"
import type { ArenaShape } from "../../../sim/arena/ArenaShape"
import type { Vector2 } from "../../../sim/base/Vector2"
import { arenaGrid } from "../../look/arenaGrid"
import { FITTING } from "../../look/arenaRuler"
import { ARENA_PICTURE_SIZE, outsideCell, splitMesh, warpMesh } from "../../look/arenaWarp"
import type { WarpMesh } from "../../look/arenaWarp"

/** How far around the box of an arena its sheet is laid, in meters: as far as the view may reach. */
const REACH = 32

/** The floor and the walls of an arena whose picture cannot be laid. */
const SHAPE_FLOOR = new Color(0.66, 0.57, 0.44)
const SHAPE_WALL = new Color(0.2, 0.14, 0.1)

/** The models of a part of the ground, with the picture and the shape they were recorded from. */
interface GroundModels {
    readonly shape: ArenaShape
    readonly picture: Sprite
    readonly models: MultiModel
}

/** Does a picture have the cells of that of an arena, a whole even number of texels a cell? */
function isSheet({ width, height }: Sprite): boolean {
    const { x: columns, y: rows } = ARENA_PICTURE_SIZE
    return width % (2 * columns) === 0 && width * rows === height * columns
}

/** The grid of a shape bent to it, cut from a picture; none when no grid holds the shape. */
function bentMesh(shape: ArenaShape): WarpMesh|null {
    try {
        return warpMesh(arenaGrid(shape, { fitting: FITTING, diagonals: true }), true)
    } catch{
        return null
    }
}

/**
 * What is drawn blended over, recorded once in model surfaces, to be replayed in the coordinates it was drawn
 * in.
 */
function recorded(gpu: Gpu, draw: (painter: Painter) => void): MultiModel {
    const surface = new MultiModelSurface(gpu)
    const painter = new Painter(gpu, surface)
    painter.setBlend("alpha")
    draw(painter)
    return surface.build()
}

/**
 * The ground of an arena drawn from one sheet of blocks, flat: a block of its picture on each meter as far as
 * the view may reach, then over them its walls, floor and holes, cut from the same picture along a grid bent
 * to its shape. Both are recorded once as models, replayed each frame. All is flat while it has no picture or
 * no grid.
 */
export class SheetScenery {


    /**
     * Lay it on the plane of the ground.
     *
     * @param left - Where the point (0, 0) of the arena lies on the plane, in pixels, as `top`.
     * @param tint - What its picture is tinted with.
     */
    public draw(
        painter: Painter, shape: ArenaShape, picture: Sprite|null, left: number, top: number, meter: number,
        tint: Color,
    ): void {
        painter.push()
        painter.setBlend("alpha")
        const grid = picture && isSheet(picture) ? this.#gridOf(painter.gpu, shape, picture) : null
        if(!picture || !grid){
            const point = ({ x, y }: Vector2) => ({ x: left + x * meter, y: top + y * meter })
            const [outline, ...holes] = shape.loops
            painter.setTint(SHAPE_WALL)
            painter.rect(
                left - REACH * meter, top - REACH * meter,
                (shape.width + 2 * REACH) * meter, (shape.height + 2 * REACH) * meter,
            )
            painter.setTint(SHAPE_FLOOR)
            painter.polygon(outline.map(point))
            painter.setTint(SHAPE_WALL)
            for(const hole of holes) painter.polygon(hole.map(point))
            painter.pop()
            return
        }
        painter.setTint(tint)
        const around = this.#aroundOf(painter.gpu, shape, picture)
        // WHAT LIES ALL AROUND, THEN THE BENT GRID: WALLS, FLOOR AND HOLES //
        painter.translate(left, top)
        painter.scale(meter)
        painter.multiModel(around)
        painter.multiModel(grid)
        painter.pop()
    }

    /** Free its models: they are made again if it is drawn again. */
    public dispose(): void {
        this.#grid?.models.dispose()
        this.#around?.models.dispose()
        this.#grid = null
        this.#around = null
    }


    /** The blocks of a meter cut from each picture of an arena, by their cell. */
    readonly #blocks = new WeakMap<Sprite, Map<number, Sprite>>()

    /** What each shape drawn shows, whatever the picture: bending its grid takes long, so once a shape. */
    readonly #bent = new WeakMap<ArenaShape, WarpMesh|null>()

    /** The walls, floor and holes of the last shape drawn, recorded in meters, none before. */
    #grid: GroundModels|null = null

    /** What lies around that shape, recorded in meters, none before. */
    #around: GroundModels|null = null

    /** A block of the picture of an arena on each meter around its box, in meters of the arena. */
    #aroundOf(gpu: Gpu, shape: ArenaShape, picture: Sprite): MultiModel {
        const held = this.#around
        if(held?.shape === shape && held.picture === picture) return held.models
        held?.models.dispose()
        const models = recorded(gpu, painter => {
            for(let row = -REACH; row < Math.ceil(shape.height) + REACH; row++){
                for(let column = -REACH; column < Math.ceil(shape.width) + REACH; column++){
                    const block = this.#blockOf(picture, outsideCell(shape.width, shape.height, column, row))
                    painter.push()
                    painter.translate(column, row)
                    painter.scale(1 / block.width, 1 / block.height)
                    painter.sprite(block, 0, 0)
                    painter.pop()
                }
            }
        })
        this.#around = { shape, picture, models }
        return models
    }

    /** The block of a meter a cell of the picture of an arena makes. */
    #blockOf(picture: Sprite, { x, y }: Vector2): Sprite {
        let blocks = this.#blocks.get(picture)
        if(!blocks) this.#blocks.set(picture, blocks = new Map())
        const index = y * ARENA_PICTURE_SIZE.x + x
        let block = blocks.get(index)
        if(!block){
            const cell = picture.width / ARENA_PICTURE_SIZE.x
            block = new Sprite(picture.texture, picture.x + x * cell, picture.y + y * cell, cell, cell)
            blocks.set(index, block)
        }
        return block
    }

    /** The arena of a shape cut from a picture, in meters, recorded once for both; none when no grid fits. */
    #gridOf(gpu: Gpu, shape: ArenaShape, picture: Sprite): MultiModel|null {
        const held = this.#grid
        if(held?.shape === shape && held.picture === picture) return held.models
        let bent = this.#bent.get(shape)
        if(bent === undefined) this.#bent.set(shape, bent = bentMesh(shape))
        if(!bent) return null
        const cell = picture.width / ARENA_PICTURE_SIZE.x
        const models = recorded(gpu, painter => {
            for(const { vertices, indices } of splitMesh(bent, MAX_VERTICES)){
                const raw = new Float32Array(vertices.length / 4 * RAW_VERTEX_SIZE)
                for(let from = 0, to = 0; from < vertices.length; from += 4, to += RAW_VERTEX_SIZE){
                    const [x, y, u, v] = vertices.slice(from, from + 4)
                    raw.set([x, y, 0, picture.x + u * cell, picture.y + v * cell, 1, 1, 1, 1], to)
                }
                painter.draw(raw, indices, picture.texture, Primitive.TRIANGLES)
            }
        })
        held?.models.dispose()
        this.#grid = { shape, picture, models }
        return models
    }
}
