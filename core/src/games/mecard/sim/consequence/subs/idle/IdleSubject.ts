import type { UnitSpec } from "../../../battle/Unit"

import type { Subject } from "../../Subject"

/** Nothing at all: what a subject is compared to. */
export class IdleSubject implements Subject {

    public key(): string {
        return "idle"
    }

    public equip(spec: UnitSpec): UnitSpec {
        return spec
    }

    public start(): void {}
}
