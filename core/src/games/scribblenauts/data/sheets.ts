import type { Sheet, SheetGroup, SheetItem, SheetRow } from "./format"

/** Is an item a group rather than a row? */
export function isGroup(item: SheetItem): item is SheetGroup {
    return !Array.isArray(item)
}

/** The rows a group holds directly, in order. */
export function rowsOf(group: SheetGroup): SheetRow[] {
    return group.items.filter((item): item is SheetRow => !isGroup(item))
}

/** The groups a group holds directly, in order. */
export function groupsOf(group: SheetGroup): SheetGroup[] {
    return group.items.filter(isGroup)
}

/** The first top group of a sheet of this title, none when the sheet has none. */
export function sectionOf(sheet: Sheet, title: string): SheetGroup|undefined {
    return sheet.sections.find(section => section.title === title)
}

/** The text of the first row of a group of this label, none when it has none. */
export function valueOf(group: SheetGroup, label: string): string|undefined {
    return rowsOf(group).find(row => row[0] === label)?.[1]
}

/** Every row of a group and of the groups in it, at any depth, in the order of the page. */
export function allRows(group: SheetGroup): SheetRow[] {
    return group.items.flatMap(item => isGroup(item) ? allRows(item) : [item])
}

/** How many rows a group holds, the ones of the groups in it included. */
export function countRows(group: SheetGroup): number {
    return allRows(group).length
}

/** The names of the words a sheet links to, each once, in the order of the page. */
export function linksIn(sheet: Sheet): string[] {
    const names = new Set<string>()
    for(const section of sheet.sections) for(const row of allRows(section)) if(row[2] === "link") names.add(row[1])
    return [...names]
}

/** The ids of the textures a sheet shows, each once, in the order of the page. */
export function texturesIn(sheet: Sheet): number[] {
    const ids = new Set<number>()
    for(const section of sheet.sections) for(const row of allRows(section)) if(row[2] === "image") ids.add(Number(row[1]))
    return [...ids]
}
