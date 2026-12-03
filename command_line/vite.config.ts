import { resolve } from "node:path"
import { fileURLToPath } from "node:url"
import { defineConfig } from "vite"

import { cWasm } from "../core/build/cWasm.ts"

const root = fileURLToPath(new URL(".", import.meta.url))

export default defineConfig({
    root,
    logLevel: "warn",
    publicDir: false,
    plugins: [cWasm()],
    resolve: { alias: { "@game/core-src": resolve(root, "../core/src") } },
    // A single file for each entry, its dependencies inside, so it runs from anywhere in the repository.
    ssr: { target: "node", noExternal: true },
    build: {
        ssr: true,
        target: "node20",
        outDir: "dist",
        emptyOutDir: true,
        minify: false,
        rolldownOptions: {
            checks: { pluginTimings: false },
            input: {
                main: resolve(root, "src/main.ts"),
                worker: resolve(root, "src/sim/worker.ts"),
                evolveWorker: resolve(root, "src/evolve/worker.ts"),
            },
            output: { format: "esm", entryFileNames: "[name].mjs", chunkFileNames: "[name].mjs" },
        },
    },
})
