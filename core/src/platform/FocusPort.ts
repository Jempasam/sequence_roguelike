import type { Cancel } from "./TimerPort"

/**
 * The focus of the window, told as it changes.
 *
 * @remarks
 * Told at once, outside of the frame loop: a hidden page runs no frame, so what must stop with the focus
 * cannot wait for the `focus-lost` of {@link InputPort}, read at the next one.
 */
export interface FocusPort {
    /**
     * Call `listener` each time the window loses the focus or gets it back, until cancelled. The same value
     * may be told twice in a row.
     */
    watch(listener: (focused: boolean) => void): Cancel
}
