import { Camera, Gpu, Painter, ScreenSurface } from "../engine/gpu"
import { InputSystem } from "../engine/input"
import { SaveSlot } from "../engine/save"
import { WORLD_SAVE_FORMAT, WORLD_SLOT_KEY } from "../games/botw/sim/WorldSave"
import { BotwGame } from "../games/botw/ui/BotwGame"
import { BotwFrame } from "../games/botw/ui/render/BotwFrame"
import type { Removable } from "../lifetime"
import type { Platform, PlayerStorage } from "../platform"

/** How often the game is saved, in seconds. */
const SAVE_EVERY = 10

/**
 * Runs the open world in three dimensions on `platform` until the returned handle is disposed.
 *
 * @remarks
 * The game keeps where the traveler is, the hour, and what was changed in the world, in the storage of the
 * player, and goes back to it at the next start.
 */
export function startBotw(platform: Platform): Removable {
    const { gfx, loop } = platform
    const input = new InputSystem(platform.input)
    const gpu = new Gpu(gfx)
    const screen = new ScreenSurface(gpu)
    const painter = new Painter(gpu, screen)
    const game = new BotwGame(gpu, input)
    const frame = new BotwFrame(gpu)
    screen.camera = game.camera
    // The display is drawn over the scene, on a camera of its own in pixels, which the surface leaves be.
    const hud = Camera.pixelSpace(screen.width, screen.height)

    // The storage opens on its own time: the game starts at once and goes back to its save when it is read.
    // None when another instance holds it, which then keeps nothing.
    let storage: PlayerStorage | null = null
    let slot: SaveSlot<ReturnType<BotwGame["snapshot"]>> | null = null
    let closed = false
    let sinceSave = 0
    platform.storage.open().then(async opened => {
        if(closed || !opened){
            if(opened) void opened.close()
            else console.warn("Une autre instance du jeu tient les sauvegardes : rien ne sera sauvegardé.")
            return
        }
        storage = opened
        const opening = new SaveSlot(opened, WORLD_SLOT_KEY, WORLD_SAVE_FORMAT)
        try {
            const save = await opening.load()
            if(save && !closed) game.restore(save)
        } catch(error){
            console.warn(`La sauvegarde n'a pas pu être lue : ${String(error)}`)
        }
        slot = opening
    }, (error: unknown) => console.warn(`Les sauvegardes ne sont pas disponibles : ${String(error)}`))

    const keep = (): void => {
        sinceSave = 0
        slot?.save(game.snapshot()).catch((error: unknown) => {
            console.warn(`La sauvegarde a échoué : ${String(error)}`)
        })
    }

    loop.start(dtMs => {
        const dt = Math.min(0.1, dtMs / 1000)
        const { width, height } = screen
        game.update(input.beginFrame(dt), width / height, dt)
        hud.viewSize.width = width
        hud.viewSize.height = height
        hud.position.set(Math.floor(width / 2), Math.floor(height / 2), hud.position.z)

        frame.draw(painter, screen, hud, game)
        screen.camera = hud
        painter.push()
        painter.setDepthTest("always")
        game.drawHud(painter, width, height)
        painter.pop()
        screen.camera = game.camera

        gpu.flush()
        gfx.present()
        sinceSave += dt
        if(slot && (sinceSave >= SAVE_EVERY || (game.dirty && sinceSave >= 1))) keep()
    })

    return {
        remove: () => {
            loop.stop()
            closed = true
            input.setPointerLock(false)
            // Last save, queued before the storage closes.
            const closing = storage
            const close = (): Promise<void> => closing ? closing.close() : Promise.resolve()
            if(slot) void slot.save(game.snapshot()).then(close, close)
            else void close()
            frame.dispose()
            game.dispose()
            gpu.dispose()
        },
    }
}
