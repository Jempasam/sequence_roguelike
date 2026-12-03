import type { Sprite } from "../../../engine/gpu"
import type { Text } from "../../../semantic"
import { Box, Button, Image, Label, Paragraph } from "../../../engine/ui"
import type { Component, Theme } from "../../../engine/ui"
import type { Sheet, SheetGroup, SheetRow } from "../data/format"
import { countRows, isGroup } from "../data/sheets"
import { DIM_COLOR, DIM_TEXT, LINK_COLOR } from "./scribbleTheme"
import { WordLink } from "./WordLink"

/** The space between two rows, and between a group and what it holds, in virtual pixels. */
const GAP = 1

/** How far what a group holds is moved right, in virtual pixels. */
const INDENT = 6

/** What a sheet shown asks of its screen. */
export interface SheetHost {
    /** Open the word of this name: a link of the sheet was clicked. */
    open(name: string): void

    /** The picture of a texture, once it is read. */
    sprite(textureId: number): Promise<Sprite>
}

/**
 * Lay a sheet out: each of its groups under a button that folds it, closed unless `opened` names its title,
 * and built the first time it is opened, since a sheet may hold thousands of rows.
 */
export function sheetView(
    theme: Theme, sheet: Sheet, host: SheetHost, opened: ReadonlySet<string>,
): Component {
    const column = new Box("column", { gap: GAP, align: "stretch" })
    for(const section of sheet.sections){
        column.add(groupView(theme, section, host, opened.has(section.title)))
    }
    return column
}

/** A group: the button that folds it, and what it holds below when it is open. */
function groupView(theme: Theme, group: SheetGroup, host: SheetHost, open: boolean): Component {
    const column = new Box("column", { gap: GAP, align: "stretch" })
    const rows = countRows(group)
    const button = new Button(theme, new Label(theme, "", { align: "start" }))
    const label = button.content as Label
    let content: Component|null = null
    let shown = false
    const show = (): void => {
        label.text = `${shown ? "-" : "+"} ${group.title} (${rows})`
        if(!shown){
            if(content) content.visible = false
            return
        }
        if(!content){
            content = groupContent(theme, group, host)
            const indented = new Box("row", { gap: 0, align: "stretch" })
            const space = new Box("column")
            space.fixedSize = { width: INDENT, height: 1 }
            indented.add(space)
            indented.add(content, { grow: 1 })
            column.add(indented)
            content = indented
        }
        content.visible = true
    }
    button.onActivate = () => {
        shown = !shown
        show()
    }
    column.add(button)
    shown = open
    show()
    return column
}

/** What a group holds, in the order of its page: its rows and its groups, the latter closed. */
function groupContent(theme: Theme, group: SheetGroup, host: SheetHost): Component {
    const column = new Box("column", { gap: GAP, align: "stretch" })
    for(const item of group.items){
        if(isGroup(item)) column.add(groupView(theme, item, host, false))
        else column.add(rowView(theme, item, host))
    }
    return column
}

/** A row: its label in a dim color, then its value: a link to click, a picture, or a text. */
function rowView(theme: Theme, row: SheetRow, host: SheetHost): Component {
    const [label, value, kind] = row
    if(kind === "image"){
        const line = new Box("column", { gap: GAP, align: "start" })
        line.add(new Label(theme, `${label}: ${value}`, { color: DIM_TEXT }))
        const image = new Image(null, { alignX: "start", alignY: "start" })
        host.sprite(Number(value)).then(sprite => { image.sprite = sprite }, () => {
            image.sprite = null
        })
        line.add(image)
        return line
    }
    const shown: Text = kind === "link"
        ? { color: LINK_COLOR, text: { link: new WordLink(value), text: value } }
        : value
    const paragraph = new Paragraph(theme, [{ color: DIM_COLOR, text: `${label}: ` }, shown])
    if(kind === "link"){
        paragraph.onLinkClick = link => {
            if(link instanceof WordLink) host.open(link.name)
        }
    }
    return paragraph
}
