import type { LoadHook } from "node:module"
import { fileURLToPath } from "node:url"

import { moduleSourceOf } from "./cModule.ts"
import { compileC } from "./compileC.ts"

/**
 * A hook of Node, to give to `register` of `node:module`: a C file Node imports is the module of its exports,
 * as {@link cWasm} makes it for Vite. For what runs the sources without Vite.
 */
export const load: LoadHook = async(url, context, nextLoad) => {
    if(!url.endsWith(".c")) return nextLoad(url, context)
    const file = fileURLToPath(url)
    const source = moduleSourceOf(await compileC(file), file)
    return { format: "module", source, shortCircuit: true }
}
