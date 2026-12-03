/**
 * @packageDocumentation
 * The explorer of the dictionary of Super Scribblenauts, in three layers that each depend on the one before:
 * - `data`: the files of the light dictionary and the {@link Dictionary} that reads them as they are asked
 *   for. No screen, no platform.
 * - `browse`: searching the words and keeping a history of the ones visited. No screen.
 * - `ui`: the screens, which a game takes on its own interface.
 */

export { categoryName } from "./data/categories"
export { Dictionary } from "./data/Dictionary"
export type { ReadFile } from "./data/Dictionary"
export {
    FORMAT_VERSION, INDEX_PATH, MANIFEST_PATH, sheetPath, texturePath,
} from "./data/format"
export type {
    DictionaryIndex, Manifest, Sheet, SheetGroup, SheetItem, SheetRow, SheetValueKind,
} from "./data/format"
export { allRows, countRows, groupsOf, isGroup, linksIn, rowsOf, sectionOf, texturesIn, valueOf } from "./data/sheets"
export { History } from "./browse/History"
export { categoriesOf, EVERY_WORD, searchWords } from "./browse/search"
export type { WordQuery } from "./browse/search"
export { ScribbleGame } from "./ui/ScribbleGame"
export { ScribbleScreen } from "./ui/ScribbleScreen"
export { scribbleTheme } from "./ui/scribbleTheme"
export { TextureShelf } from "./ui/TextureShelf"
export { WordList } from "./ui/WordList"
