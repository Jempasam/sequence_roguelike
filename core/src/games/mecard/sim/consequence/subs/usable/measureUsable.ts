import type { Usable } from "../../../usable/Usable"

import type { CardSheet, ReachStats } from "../../CardSheet"
import { measureSheet } from "../../measureSheet"

import { UsableSubject } from "./UsableSubject"

/** What using a usable does, as {@link measureSheet} measures it. */
export function measureUsable(usable: Usable, stats: ReachStats = {}): CardSheet {
    return measureSheet(new UsableSubject(usable), stats, 1)
}
