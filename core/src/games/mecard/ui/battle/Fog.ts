import { RenderTexture, TextureSurface } from "../../../../engine/gpu"
import type { Painter } from "../../../../engine/gpu"
import { Color } from "../../../../engine/math"
import type { Point } from "../../../../engine/math"
import type { Arena } from "../../sim/battle/Arena"

import type { BattleSight } from "./BattleSight"

/** The dark brown veil over what is not seen, and what is left of it along the edge of what is. */
const VEIL = new Color(0.08, 0.05, 0.03, 0.62)
const SOFT_VEIL = new Color(0.08, 0.05, 0.03, 0.31)
const NO_VEIL = new Color(0, 0, 0, 0)

/** How wide the soft edge of the veil is, in pixels, half of it inside what is seen and covered by it. */
const SOFT_WIDTH = 8

/** How near two points of an outline have to be to count as one, in pixels. */
const SAME_POINT = 0.5

const PLAIN = new Color(1, 1, 1)

/**
 * The fog of war over the arena: a veil as large as the arena, kept in a texture, with the zone each eye sees
 * cut out of it, so the zones of a team join into one without their outlines being merged.
 */
export class Fog {


    /**
     * Cut the veil again when what it is cut from changed, before anything of the frame is drawn: it draws
     * into its own texture, then gives the painter back its target.
     *
     * @param meter - How many pixels a meter of the arena takes in the veil: it is cut again for another one,
     * so one that does not change while the arena zooms.
     */
    public prepare(painter: Painter, sight: BattleSight, arena: Arena, meter: number): void {
        const { fields, revision } = sight
        this.#meter = meter
        this.#shown = fields !== null
        if(!fields) return
        const width = Math.max(1, Math.round(arena.width * meter))
        const height = Math.max(1, Math.round(arena.height * meter))
        const sized = this.#texture?.width === width && this.#texture.height === height
        if(sized && revision === this.#revision && arena === this.#arena) return
        if(!sized || !this.#texture || !this.#surface){
            this.#texture?.dispose()
            this.#texture = new RenderTexture(painter.gpu, width, height)
            this.#surface = new TextureSurface(painter.gpu, this.#texture)
        }
        this.#revision = revision
        this.#arena = arena
        const outlines = [...fields.values()].map(field => {
            return distinct(field.map(point => ({ x: point.x * meter, y: point.y * meter })))
        })
        const target = painter.surface
        painter.push()
        painter.setTarget(this.#surface)
        // Written as they are, so what is cut out replaces the veil rather than lying over it.
        painter.setBlend("copy")
        painter.setDepthTest("always")
        // THE VEIL: THE FLOOR ALONE, NOT WHAT LIES AROUND IT NOR THE TOP OF WHAT STANDS IN IT //
        if(arena.shape){
            const [floor, ...obstacles] = arena.shape.loops
            painter.clear(NO_VEIL)
            painter.setTint(VEIL)
            painter.polygon(floor.map(point => ({ x: point.x * meter, y: point.y * meter })))
            painter.setTint(NO_VEIL)
            for(const hole of obstacles){
                painter.polygon(hole.map(point => ({ x: point.x * meter, y: point.y * meter })))
            }
        } else {
            painter.setTint(VEIL)
            painter.rect(0, 0, width, height)
        }
        // THE SOFT EDGES FIRST, THEN EVERY ZONE, WHICH COVERS THE EDGES THAT LIE INSIDE ANOTHER //
        painter.setTint(SOFT_VEIL)
        for(const outline of outlines) if(outline.length > 2) painter.multiLine(outline, SOFT_WIDTH, true)
        painter.setTint(NO_VEIL)
        for(const [first, ...others] of outlines){
            for(let index = 0; index + 1 < others.length; index++){
                const from = others[index]
                const to = others[index + 1]
                painter.triangle(first.x, first.y, from.x, from.y, to.x, to.y)
            }
        }
        painter.pop()
        painter.setTarget(target)
    }

    /**
     * Lay the veil over the arena, whose top left corner lies at a point, when there is any.
     *
     * @param meter - How many pixels a meter of the arena takes as drawn: the veil is stretched to it.
     */
    public draw(painter: Painter, left: number, top: number, meter: number): void {
        if(!this.#shown || !this.#texture) return
        const scale = meter / this.#meter
        painter.push()
        painter.setBlend("alpha")
        painter.setTint(PLAIN)
        painter.translate(left, top)
        painter.scale(scale)
        painter.sprite(this.#texture.sprite, 0, 0)
        painter.pop()
    }

    /** Free the texture. */
    public dispose(): void {
        this.#texture?.dispose()
        this.#texture = null
        this.#surface = null
        this.#shown = false
    }


    #texture: RenderTexture|null = null
    #surface: TextureSurface|null = null
    #shown = false

    /** How many pixels a meter takes in the veil. */
    #meter = 1

    /** The fields the veil was last cut from, and the arena it was cut for. */
    #revision = -1
    #arena: Arena|null = null
}

/** An outline with no point on the one before it, which a thick line could not turn at. */
function distinct(points: readonly Point[]): Point[] {
    return points.filter((point, index) => {
        if(index === 0) return true
        const before = points[index - 1]
        return Math.hypot(point.x - before.x, point.y - before.y) >= SAME_POINT
    })
}
