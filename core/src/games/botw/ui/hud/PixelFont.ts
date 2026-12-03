import type { Painter } from "../../../../engine/gpu"

/** The width and height of a glyph, in its own pixels, and the blank column between two. */
const GLYPH_WIDTH = 3
const GLYPH_HEIGHT = 5
const GAP = 1

/** The glyphs, each as its five rows of three pixels: `#` is lit. Letters are capitals, without accents. */
const GLYPHS: Readonly<Record<string, readonly string[]>> = {
    "0": ["###", "#.#", "#.#", "#.#", "###"],
    "1": [".#.", "##.", ".#.", ".#.", "###"],
    "2": ["###", "..#", "###", "#..", "###"],
    "3": ["###", "..#", "###", "..#", "###"],
    "4": ["#.#", "#.#", "###", "..#", "..#"],
    "5": ["###", "#..", "###", "..#", "###"],
    "6": ["###", "#..", "###", "#.#", "###"],
    "7": ["###", "..#", "..#", ".#.", ".#."],
    "8": ["###", "#.#", "###", "#.#", "###"],
    "9": ["###", "#.#", "###", "..#", "###"],
    "A": ["###", "#.#", "###", "#.#", "#.#"],
    "B": ["##.", "#.#", "##.", "#.#", "##."],
    "C": ["###", "#..", "#..", "#..", "###"],
    "D": ["##.", "#.#", "#.#", "#.#", "##."],
    "E": ["###", "#..", "##.", "#..", "###"],
    "F": ["###", "#..", "##.", "#..", "#.."],
    "G": ["###", "#..", "#.#", "#.#", "###"],
    "H": ["#.#", "#.#", "###", "#.#", "#.#"],
    "I": ["###", ".#.", ".#.", ".#.", "###"],
    "J": ["..#", "..#", "..#", "#.#", "###"],
    "K": ["#.#", "#.#", "##.", "#.#", "#.#"],
    "L": ["#..", "#..", "#..", "#..", "###"],
    "M": ["#.#", "###", "###", "#.#", "#.#"],
    "N": ["##.", "#.#", "#.#", "#.#", "#.#"],
    "O": ["###", "#.#", "#.#", "#.#", "###"],
    "P": ["###", "#.#", "###", "#..", "#.."],
    "Q": ["###", "#.#", "#.#", "###", "..#"],
    "R": ["##.", "#.#", "##.", "#.#", "#.#"],
    "S": ["###", "#..", "###", "..#", "###"],
    "T": ["###", ".#.", ".#.", ".#.", ".#."],
    "U": ["#.#", "#.#", "#.#", "#.#", "###"],
    "V": ["#.#", "#.#", "#.#", "#.#", ".#."],
    "W": ["#.#", "#.#", "###", "###", "#.#"],
    "X": ["#.#", "#.#", ".#.", "#.#", "#.#"],
    "Y": ["#.#", "#.#", ".#.", ".#.", ".#."],
    "Z": ["###", "..#", ".#.", "#..", "###"],
    " ": ["...", "...", "...", "...", "..."],
    ".": ["...", "...", "...", "...", ".#."],
    ",": ["...", "...", "...", ".#.", "#.."],
    ":": ["...", ".#.", "...", ".#.", "..."],
    "-": ["...", "...", "###", "...", "..."],
    "+": ["...", ".#.", "###", ".#.", "..."],
    "/": ["..#", "..#", ".#.", "#..", "#.."],
    "%": ["#.#", "..#", ".#.", "#..", "#.#"],
    "(": [".#.", "#..", "#..", "#..", ".#."],
    ")": [".#.", "..#", "..#", "..#", ".#."],
    "?": ["###", "..#", ".##", "...", ".#."],
}

/** How wide a text is, in pixels, at a scale. */
export function textWidth(text: string, scale: number): number {
    return text.length === 0 ? 0 : (text.length * (GLYPH_WIDTH + GAP) - GAP) * scale
}

/** How tall a line of text is, in pixels, at a scale. */
export function textHeight(scale: number): number {
    return GLYPH_HEIGHT * scale
}

/**
 * Draw text with rectangles, in the tint the painter has: a font for the debug panel and the few words of
 * the game, which needs no file. A letter without a glyph is drawn as a question mark, lowercase as capitals.
 *
 * @param scale - The size of a font pixel, in screen pixels.
 */
export function drawText(painter: Painter, text: string, x: number, y: number, scale: number): void {
    let left = x
    for(const character of text.toUpperCase()){
        const rows = GLYPHS[character] ?? GLYPHS["?"]
        for(let row = 0; row < GLYPH_HEIGHT; row++){
            const line = rows[row]
            let column = 0
            while(column < GLYPH_WIDTH){
                if(line[column] !== "#"){
                    column++
                    continue
                }
                let end = column
                while(end < GLYPH_WIDTH && line[end] === "#") end++
                painter.rect(left + column * scale, y + row * scale, (end - column) * scale, scale)
                column = end
            }
        }
        left += (GLYPH_WIDTH + GAP) * scale
    }
}
