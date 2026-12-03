import { INDEX_PATH, MANIFEST_PATH, sheetPath, texturePath } from "./format"
import type { DictionaryIndex, Manifest, Sheet } from "./format"

/** How the dictionary reaches the files of its folder: the bytes of a path, relative to the folder. */
export type ReadFile = (path: string) => Promise<Uint8Array>

/**
 * The words of the dictionary, which all lie in the index read at once, and the sheets and the pictures
 * behind them, which are read when asked for, once each. It knows nothing of how files are reached, nor of
 * any screen, so another game can hold it as it is.
 */
export class Dictionary {


    /** Read the manifest and the index of the folder `read` reaches. */
    public static async open(read: ReadFile): Promise<Dictionary> {
        const [manifest, index] = await Promise.all([
            readJson<Manifest>(read, MANIFEST_PATH), readJson<DictionaryIndex>(read, INDEX_PATH),
        ])
        return new Dictionary(read, manifest, index)
    }


    /** The count of what the folder holds. */
    public readonly manifest: Manifest

    /** Every word, by column. */
    public readonly index: DictionaryIndex

    /** How many words there are. */
    public get size(): number { return this.index.names.length }

    /** The position of a word of this name, none when there is no such word. */
    public positionOf(name: string): number|null {
        return this.#positions.get(name) ?? null
    }

    /** The position of the first word that means the object of a file id, none when no word does. */
    public positionOfFile(fileId: number): number|null {
        return this.#firstOfFile.get(fileId) ?? null
    }

    /** The positions of every word that means the object of a file id: its synonyms, itself included. */
    public wordsOfFile(fileId: number): readonly number[] {
        return this.#wordsOfFile.get(fileId) ?? []
    }

    /**
     * The sheet of the object a file id names, read the first time and kept. Asking again while it is being
     * read waits for the same reading.
     *
     * @throws {@link Error} When the folder has no sheet for it.
     */
    public sheet(fileId: number): Promise<Sheet> {
        let sheet = this.#sheets.get(fileId)
        if(!sheet){
            sheet = readJson<Sheet>(this.#read, sheetPath(fileId))
            // A failed reading is not kept: it may succeed later.
            sheet.catch(() => this.#sheets.delete(fileId))
            this.#sheets.set(fileId, sheet)
        }
        return sheet
    }

    /** The bytes of the PNG of a texture, read the first time and kept. */
    public texture(textureId: number): Promise<Uint8Array> {
        let texture = this.#textures.get(textureId)
        if(!texture){
            texture = this.#read(texturePath(textureId))
            texture.catch(() => this.#textures.delete(textureId))
            this.#textures.set(textureId, texture)
        }
        return texture
    }


    private constructor(read: ReadFile, manifest: Manifest, index: DictionaryIndex){
        this.#read = read
        this.manifest = manifest
        this.index = index
        for(const [position, name] of index.names.entries()){
            this.#positions.set(name, position)
            const fileId = index.fileIds[position]
            const words = this.#wordsOfFile.get(fileId)
            if(words) words.push(position)
            else {
                this.#wordsOfFile.set(fileId, [position])
                this.#firstOfFile.set(fileId, position)
            }
        }
    }


    readonly #read: ReadFile
    readonly #positions = new Map<string, number>()
    readonly #firstOfFile = new Map<number, number>()
    readonly #wordsOfFile = new Map<number, number[]>()
    readonly #sheets = new Map<number, Promise<Sheet>>()
    readonly #textures = new Map<number, Promise<Uint8Array>>()
}

async function readJson<T>(read: ReadFile, path: string): Promise<T> {
    const bytes = await read(path)
    return JSON.parse(new TextDecoder("utf-8").decode(bytes)) as T
}
