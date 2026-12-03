/** The duration of a step of the simulation, in seconds. */
export const FIXED_STEP = 1 / 60

/**
 * Cuts the variable time of the frames into the equal steps a simulation wants, so it behaves the same at any
 * frame rate.
 *
 * @remarks
 * A frame too long to be caught up in `maxSteps` steps drops the rest of its time, rather than spending
 * longer and longer on each frame to catch up.
 */
export class FixedStepper {

    /** How many steps the last {@link FixedStepper.advance} ran. */
    public lastSteps = 0

    constructor(
        public readonly step: number = FIXED_STEP,
        public readonly maxSteps: number = 5,
    ) {
        if(!(step > 0)) throw new Error(`A step lasts a positive time, not ${step}.`)
        if(!(Number.isInteger(maxSteps) && maxSteps >= 1)) throw new Error("A frame runs at least one step.")
    }


    /**
     * Run the steps the time of a frame holds.
     *
     * @param dt - The time since the last call, in seconds.
     * @param run - Runs one step, of the duration {@link FixedStepper.step}.
     * @returns How far the time is into the next step, from 0 to 1: what to interpolate the drawing by.
     */
    public advance(dt: number, run: (step: number) => void): number {
        this.#rest += Math.max(0, dt)
        let steps = 0
        while(this.#rest >= this.step && steps < this.maxSteps){
            run(this.step)
            this.#rest -= this.step
            steps++
        }
        if(this.#rest >= this.step) this.#rest = 0
        this.lastSteps = steps
        return this.#rest / this.step
    }


    #rest = 0
}
