import { parentPort, workerData } from "node:worker_threads"

import { playerOf } from "./game"
import type { Arena, Job } from "./game"

// The thread of a FightPool: it tells when it is ready, then does the jobs it is sent.

const port = parentPort
if(port === null) throw new Error("worker.ts is run as a worker thread, by a FightPool.")

const play = await playerOf(workerData as Arena)

port.on("message", (job: Job) => port.postMessage({ result: play(job) }))
port.postMessage("ready")
