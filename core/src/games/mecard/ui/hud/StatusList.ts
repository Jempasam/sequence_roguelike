import type { Layer, Theme } from "../../../../engine/ui"
import type { Unit } from "../../sim/battle/Unit"
import type { BattleScene, ShownStatus } from "../battle/BattleScene"
import type { UnitSprites } from "../look/UnitSprites"

import type { Process } from "../../sim/process/Process"
import { GAP, MARGIN } from "./BattleGrid"
import type { UiRect } from "./BattleGrid"
import { Detail } from "./Detail"
import { StatusProcessList } from "./StatusProcessList"
import { viewDetails } from "./viewDetails"

/** How many times larger than the icons over the units its icons are. */
const LIST_SCALE = 2

/**
 * The statuses of a unit, one under the other beside the picture of the unit selected, each telling when
 * the pointer comes over it or leaves.
 */
export class StatusList {


    constructor(
        public readonly theme: Theme,

        /** The layer it lies in. */
        public readonly layer: Layer,

        public readonly sprites: UnitSprites,

        /** What the pointer coming over a status or leaving it does. */
        public readonly onHover: (unit: Unit, status: ShownStatus, over: boolean) => void,

        /** What the pointer coming over a process or leaving it does. */
        public readonly onProcessHover: (unit: Unit, process: Process, over: boolean) => void,
    ){}


    /**
     * Build the list again for a unit, none for an empty list: its statuses, then its processes.
     *
     * @returns What they tell while the pointer is over them.
     */
    public rebuild(unit: Unit|null, scene: BattleScene): Detail {
        if(this.#list) this.layer.content.remove(this.#list)
        this.#list = null
        if(!unit || !scene.alive(unit)) return Detail.none()
        const list = new StatusProcessList(this.theme, this.sprites, scene, {
            onStatusHover: this.onHover,
            onProcessHover: this.onProcessHover,
        }, { direction: "column", align: "start", scale: LIST_SCALE })
        list.unit = unit
        if(list.count === 0) return Detail.none()
        this.#list = list
        this.layer.content.add(list)
        return Detail.all(...viewDetails(list))
    }

    /**
     * Lay it right of the zone of the picture, level with its top, at the left edge when that zone is empty.
     * A list long enough to go down over the panel under the picture lies right of that panel instead.
     *
     * @param picture - The zone of the picture of the unit selected, in virtual pixels.
     * @param under - The zone of the panel under it.
     */
    public place(picture: UiRect, under: UiRect): void {
        const list = this.#list
        if(!list) return
        const { preferredHeight } = list.measure(Infinity)
        const top = MARGIN
        let left = picture.right > picture.left ? picture.right + GAP : MARGIN
        if(top + preferredHeight > under.top) left = Math.max(left, under.right + GAP)
        this.layer.content.setSlot(list, { offsetX: Math.round(left), offsetY: top })
    }


    #list: StatusProcessList|null = null
}
