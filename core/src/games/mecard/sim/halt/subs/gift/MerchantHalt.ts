import { concat } from "../../../../../../semantic"
import { ITEM } from "../../../base/keywords"
import type { Rng } from "../../../base/Rng"
import { LOOT_ITEMS } from "../../../catalog/index"
import type { Item } from "../../../item/Item"
import { distinct, INVENTED_COUNTS } from "../../../run/offers"
import type { Run } from "../../../run/Run"
import type { HaltContext } from "../../HaltContext"
import type { HaltType } from "../../HaltType"
import { sceneLook } from "../../SceneLook"
import { AbstractHalt } from "../AbstractHalt"
import { described } from "../shown"
import { visual } from "../../../base/Visual"

/** The items a merchant offers. */
export function merchantItems(rng: Rng): Item[] {
    return distinct(rng, LOOT_ITEMS, INVENTED_COUNTS)
}

/** The merchant: an item among some, for a character of the party. */
export class MerchantHalt extends AbstractHalt {


    constructor(run: Run){
        super(MERCHANT_HALT, run,
            ["J'ai trois ", ITEM.as("objets"), " pour toi. Prends-en un !"],
            sceneLook(33, 23, 20, "merchant"),
            {
                hat: "featherToque",
            },
        )
        this.#items = merchantItems(run.rng)
    }


    public start(ctx: HaltContext): void {
        ctx.offer(["Choisis un ", ITEM], this.#items, item => ({ cards: [], items: [item], text: described(item, item) }), item => {
            ctx.hero(concat(item, " : pour qui ?"), hero => {
                this.impact()
                this.run.giveItem(hero, item)
                ctx.tell(concat(item, " pour ", hero, "."))
            })
        })
    }


    /** The items offered. */
    readonly #items: readonly Item[]
}

/** The sort of the merchant. */
export const MERCHANT_HALT: HaltType = {
    id: "merchant",
    name: "Marchand ambulant",
    description: ["Un ", ITEM, " parmi trois."],
    icon: visual("halts/merchant", { letter: "MB" }),
    transition: visual("stone-bridge"),
    create: run => new MerchantHalt(run),
}
