import { createReadStream, existsSync, statSync } from "node:fs"
import { extname, resolve, sep } from "node:path"
import type { Plugin } from "vite"

const TYPES: Record<string, string> = {
    ".json": "application/json",
    ".png": "image/png",
}

/**
 * Serves the light dictionary of Super Scribblenauts, which stays outside the repository, under
 * `scribblenauts/` while the dev server runs. It only serves: the dictionary is not shipped by the build.
 * @param directory - The folder `npm run scribble:extract` wrote, none to serve nothing.
 */
export function scribbleData(directory: string|undefined): Plugin {
    const prefix = "scribblenauts/"
    const root = directory ? resolve(directory) : null
    return {
        name: "scribble-data",
        configureServer(server){
            if(!root) return
            server.middlewares.use((request, response, next) => {
                const path = decodeURIComponent((request.url ?? "").split("?")[0]).replace(/^\/+/, "")
                if(!path.startsWith(prefix)) return next()
                const file = resolve(root, path.slice(prefix.length))
                const known = file.startsWith(root + sep) && existsSync(file) && statSync(file).isFile()
                if(!known){
                    response.statusCode = 404
                    response.end()
                    return
                }
                response.setHeader("Content-Type", TYPES[extname(file)] ?? "application/octet-stream")
                createReadStream(file).pipe(response)
            })
        },
    }
}
