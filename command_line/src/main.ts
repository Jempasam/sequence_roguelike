import { benchArena } from "./bench/arena"
import { benchCortex } from "./bench/cortex"
import { CATALOGS } from "./catalogs"
import type { Catalog } from "./catalogs"
import { convertCommand } from "./convert"
import { evolve } from "./evolve"
import { tune } from "./evolve/tune"
import { sim, UsageError } from "./sim"
import { cortexNetwork } from "./sim/cortex"
import { train } from "./train"

const USAGE = `Usage :
  npm run cli -- catalogs                       les catalogues et leur taille
  npm run cli -- list <catalogue> [--desc]      les noms, ou "Nom: description"
  npm run cli -- list all [--desc]              tous les catalogues, groupés
  npm run cli -- sim [options]                  combats aléatoires en masse (sim --help)
  npm run cli -- evolve --state <fichier>       cherche les poids de funnel par sélection (evolve --help)
  npm run cli -- tune <étape> --dir <dossier>   règle les poids du funnel simple en quatre étapes (tune --help)
  npm run cli -- convert <type>:<nom> <cible>   convertit un monstre, bête, module, collage, mélange, élément... (convert --help)
  npm run cli -- bench arena                    coût d'un combat dans chaque arène, comparé au carré 9x9
  npm run cli -- bench cortex [poids]          temps du réseau de cortex par décision
  npm run cli -- train <données> --out <poids>  entraîne le réseau de cortex (train --help)
Catalogues : ${CATALOGS.map(catalog => catalog.name).join(", ")}`

/** What a catalog prints: a name per line, or `Name: description`. */
function lines(catalog: Catalog, withDescription: boolean): string[] {
    return catalog.entries().map(entry => withDescription ? `${entry.name}: ${entry.description}` : entry.name)
}

function fail(message: string): never {
    console.error(message)
    process.exit(1)
}

function list(args: readonly string[]): void {
    const flags = args.filter(arg => arg.startsWith("--"))
    const words = args.filter(arg => !arg.startsWith("--"))
    if(flags.includes("--help") || words[0] === "help"){
        console.log(USAGE)
        return
    }
    const unknown = flags.find(flag => flag !== "--desc")
    if(unknown !== undefined) fail(`Option inconnue : ${unknown}\n${USAGE}`)

    const [command, target] = words
    if(command === "catalogs"){
        for(const catalog of CATALOGS) console.log(`${catalog.name} ${catalog.entries().length}`)
        return
    }
    if(command === "list" && target !== undefined){
        const withDescription = flags.includes("--desc")
        if(target === "all"){
            console.log(CATALOGS.map(catalog => {
                const entries = lines(catalog, withDescription)
                return [`# ${catalog.name} (${entries.length})`, ...entries].join("\n")
            }).join("\n\n"))
            return
        }
        const catalog = CATALOGS.find(candidate => candidate.name === target)
        if(catalog === undefined){
            fail(`Catalogue inconnu : ${target}. Disponibles : ${CATALOGS.map(candidate => candidate.name).join(", ")}`)
        }
        console.log(lines(catalog, withDescription).join("\n"))
        return
    }
    fail(USAGE)
}

/** `sim` has its own options: it reads its arguments itself. */
async function main(args: readonly string[]): Promise<void> {
    if(args[0] === "sim"){
        try {
            const output = await sim(args.slice(1))
            if(output !== "") console.log(output)
        }
        catch(error){
            if(error instanceof UsageError) fail(error.message)
            throw error
        }
        return
    }
    if(args[0] === "evolve" || args[0] === "tune" || args[0] === "train"){
        const command = args[0] === "evolve" ? evolve : args[0] === "tune" ? tune : train
        try {
            await command(args.slice(1), line => console.log(line))
        }
        catch(error){
            if(error instanceof UsageError) fail(error.message)
            throw error
        }
        return
    }
    if(args[0] === "bench"){
        if(args[1] === "cortex" && args.length <= 3){
            benchCortex(cortexNetwork(args[2] ?? null, "bench cortex"), line => console.log(line))
            return
        }
        if(args[1] !== "arena" || args.length > 2) fail(USAGE)
        benchArena(line => console.log(line))
        return
    }
    if(args[0] === "convert"){
        try {
            console.log(convertCommand(args.slice(1)))
        }
        catch(error){
            if(error instanceof UsageError) fail(error.message)
            throw error
        }
        return
    }
    list(args)
}

main(process.argv.slice(2))
