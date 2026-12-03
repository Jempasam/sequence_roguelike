import { Worker } from "node:worker_threads"

import type { Arena, Job, Results } from "./game"

type Result = Results[Job["kind"]]

/** What a thread answers a job with. */
interface Answer {
    readonly result: Result
}

/** A job waiting for a thread, and how to answer whoever asked. */
interface Waiting {
    readonly job: Job
    readonly resolve: (result: Result|null) => void
    readonly reject: (error: Error) => void
}

/** What a busy thread does, and what stops it past the time limit. */
interface Playing extends Waiting {
    readonly timer: NodeJS.Timeout
}

/**
 * Threads that keep the game loaded and play battles, one job at a time each, for as long as the pool lives.
 * A job that goes on past the time limit is given up: its thread is stopped and another takes its place.
 *
 * @remarks It runs from the bundle `npm run build` makes only, where `evolveWorker.mjs` stands next to it.
 */
export class FightPool {

    /**
     * @param arena - What every battle shares, which each thread reads as it starts.
     * @param size - How many threads play.
     * @param limit - The most milliseconds a job may take.
     */
    constructor(private readonly arena: Arena, size: number, private readonly limit: number){
        for(let index = 0; index < size; index++) this.#start()
    }


    /** Do a job on the first thread free, giving none when it took too long. */
    public play<K extends Job["kind"]>(job: Extract<Job, { kind: K }>): Promise<Results[K]|null> {
        return new Promise((resolve, reject) => {
            this.#waiting.push({ job, resolve: resolve as Waiting["resolve"], reject })
            this.#feed()
        })
    }

    public async close(): Promise<void> {
        for(const { timer } of this.#playing.values()) clearTimeout(timer)
        this.#playing.clear()
        await Promise.all([...this.#workers].map(worker => worker.terminate()))
    }


    readonly #workers = new Set<Worker>()

    /** The threads ready with nothing to do. */
    readonly #idle: Worker[] = []

    /** The jobs no thread has taken yet, in the order asked, from {@link #next}. */
    #waiting: Waiting[] = []
    #next = 0

    readonly #playing = new Map<Worker, Playing>()

    #start(): void {
        const worker = new Worker(new URL("./evolveWorker.mjs", import.meta.url), { workerData: this.arena })
        worker.on("message", (answer: Answer|"ready") => {
            if(answer !== "ready") this.#answered(worker, answer.result)
            this.#idle.push(worker)
            this.#feed()
        })
        worker.on("error", error => this.#failed(error))
        this.#workers.add(worker)
    }

    #feed(): void {
        while(this.#idle.length > 0 && this.#next < this.#waiting.length){
            const worker = this.#idle.pop()!
            const waiting = this.#waiting[this.#next++]
            const timer = setTimeout(() => this.#givenUp(worker), this.limit)
            this.#playing.set(worker, { ...waiting, timer })
            worker.postMessage(waiting.job)
        }
        if(this.#next === this.#waiting.length){
            this.#waiting = []
            this.#next = 0
        }
    }

    #answered(worker: Worker, result: Result): void {
        const playing = this.#playing.get(worker)
        if(!playing) return
        this.#playing.delete(worker)
        clearTimeout(playing.timer)
        playing.resolve(result)
    }

    #givenUp(worker: Worker): void {
        const playing = this.#playing.get(worker)
        if(!playing) return
        this.#playing.delete(worker)
        this.#workers.delete(worker)
        worker.removeAllListeners("message")
        void worker.terminate()
        this.#start()
        playing.resolve(null)
    }

    /** A thread that threw is a fault of the program: every job asked fails with its error. */
    #failed(error: Error): void {
        for(const { timer, reject } of this.#playing.values()){
            clearTimeout(timer)
            reject(error)
        }
        this.#playing.clear()
        for(const { reject } of this.#waiting.slice(this.#next)) reject(error)
        this.#waiting = []
        this.#next = 0
    }
}
