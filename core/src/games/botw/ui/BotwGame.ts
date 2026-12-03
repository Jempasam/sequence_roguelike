import { Lighting, OrbitCamera } from "../../../engine/gpu"
import type { Camera, Gpu, Painter } from "../../../engine/gpu"
import type { InputFrame, InputSystem } from "../../../engine/input"
import { Vec3 } from "../../../engine/math"
import type { Color } from "../../../engine/math"
import { FixedStepper } from "../sim/physics"
import { Player, wrap } from "../sim/player/Player"
import type { PlayerIntent } from "../sim/player/Player"
import { findTarget } from "../sim/objects/Interaction"
import type { Target } from "../sim/objects/Interaction"
import { CHUNK_SIZE, chunkOf, WorldGenerator } from "../sim/world"
import { emptySky, MORNING, SUNRISE, SUNSET, TimeOfDay } from "../sim/world/TimeOfDay"
import { WorldDelta } from "../sim/world/WorldDelta"
import type { WorldSave } from "../sim/WorldSave"
import { Hud } from "./hud/Hud"
import { emptyIntent, readIntent } from "./BotwControls"
import { FarObjectRenderer } from "./render/FarObjectRenderer"
import { forestCover } from "./render/forestCover"
import { HorizonRenderer } from "./render/HorizonRenderer"
import { createWorldMaterials, setWorldLight } from "./render/materials"
import type { WorldMaterials } from "./render/materials"
import { PlayerModel } from "./render/PlayerModel"
import { SkyRenderer } from "./render/SkyRenderer"
import { StructureRenderer } from "./render/StructureRenderer"
import { TownRenderer } from "./render/TownRenderer"
import { VillagerRenderer } from "./render/VillagerRenderer"
import { WorldRenderer } from "./render/WorldRenderer"
import type { WorldStats } from "./render/WorldRenderer"

/** The seed of the world of the game, until the player can choose one. */
const WORLD_SEED = 1207

/**
 * The depth range of the far pass, in metres from the eye: from inside the chunks drawn in detail out past
 * the last ring of the horizon.
 */
const FAR_NEAR = 120
const FAR_FAR = 26000

/**
 * How thick the haze of the distance is, per metre: the air bluing the far mountains, a few tenths at the
 * horizon, nothing near.
 */
const HAZE = 0.00005

/** What draws the forest and the buildings of a chunk now, as {@link BotwGame.shownAt} tells. */
export interface ChunkShown {
    readonly near: boolean
    readonly far: number | null
    readonly horizon: boolean
    readonly town: boolean
}

/** The figures of a renderer that is not counted. */
const NO_STATS: WorldStats = { chunks: 0, visible: 0, triangles: 0, groundLevels: [], objectLevels: [] }

/** How much faster the day goes by while the key for it is held. */
const FAST_TIME = 60

/** How high above the feet the camera looks at: the shoulders of the traveler. */
const CAMERA_HEIGHT = 1.4

/** The lowest and highest elevation of the view, in radians: well up into the sky, never quite overhead. */
const MIN_ELEVATION = -0.9
const MAX_ELEVATION = 1.5

/**
 * The lowest the eye itself goes around the traveler, in radians: below it the eye stays there, and the view
 * alone tips up toward the sky.
 */
const MIN_ORBIT = 0.08

/** The nearest and farthest the player asks the eye to be held from the traveler, in metres. */
const MIN_DISTANCE = 3
const MAX_DISTANCE = 40

/** How much each notch of the wheel moves the eye, as a factor of its distance. */
const ZOOM_STEP = 1.1

/** How close the eye may come to the traveler when the ground is in the way, and how far above the ground. */
const MIN_CLEARANCE = 1.2
const EYE_MARGIN = 0.4

/** How fast the eye comes back out after the ground stopped holding it in, per second. */
const CAMERA_RECOVERY = 4

/** The distance between two tests of the ground along the line of the camera, in metres. */
const CAMERA_PROBE = 0.5

/**
 * The open world, seen from behind a traveler who walks, runs and jumps over its ground.
 *
 * @remarks
 * A frame is `update`, then the surface is cleared to {@link BotwGame.clearColor}, then `draw`.
 *
 * The simulation runs in fixed steps, whatever the frame rate, and the traveler is drawn between its last two
 * positions. The mouse turns the view once the pointer is locked, which a click asks for and Escape gives
 * back. The camera follows the traveler, and comes closer where the ground would hide it.
 */
export class BotwGame {


    /** The light of the scene. */
    public readonly lighting = new Lighting()

    /** The view: the camera is the one to give the surface. */
    public readonly view = new OrbitCamera()

    /** The world being walked. */
    public readonly world: WorldGenerator

    /** The traveler. */
    public readonly player = new Player()

    /** The heads-up display. */
    public readonly hud = new Hud()

    /** What the player changed in the objects of the world. */
    public readonly delta = new WorldDelta()

    /** The hour of the day. */
    public readonly time = new TimeOfDay()

    /** What the player can act on right now, if anything. */
    public get target(): Target | null { return this.#target }

    /** Has anything worth saving changed since the last {@link BotwGame.snapshot}? */
    public get dirty(): boolean { return this.#dirty }

    /** How many chunks of ground are drawn. */
    public get chunkCount(): number { return this.#scene.chunkCount }

    /** The figures of what is drawn: chunks, triangles, and the levels of detail. */
    public get stats(): WorldStats {
        const stats = this.#scene.stats()
        stats.triangles += this.#horizon.triangles + this.#buildings.triangles + this.#far.triangles
            + this.#villagers.triangles + this.#towns.triangles
        return stats
    }

    /** The view of the far pass: the same as {@link BotwGame.view}, with a depth range far beyond. */
    public readonly farView = new OrbitCamera()

    /** The camera of the far pass, to draw {@link BotwGame.drawFar} with. */
    public get farCamera(): Camera { return this.farView.camera }

    /** The land out to the horizon. */
    public get horizon(): HorizonRenderer { return this.#horizon }

    /**
     * What draws the forest and the buildings of a chunk now: the near renderer whole, the far one at its
     * level (-1 for trees and houses), the cover of the horizon over its middle, an impostor of its town.
     */
    public shownAt(cx: number, cy: number): ChunkShown {
        return {
            near: this.#scene.objectsShown(cx, cy),
            far: this.#far.levelShown(cx, cy),
            horizon: this.#horizon.coverAt((cx + 0.5) * CHUNK_SIZE, (cy + 0.5) * CHUNK_SIZE),
            town: this.#towns.shows(cx, cy),
        }
    }

    constructor(gpu: Gpu, input: InputSystem, seed: number = WORLD_SEED){
        this.#input = input
        this.#materials = createWorldMaterials(gpu, seed)
        const { terrain, surface, billboards, cover, impostors } = this.#materials
        this.world = new WorldGenerator(seed)
        const scene = { ground: terrain, things: surface, billboards, impostors }
        this.#scene = new WorldRenderer(gpu, scene, this.world, this.delta)
        const far = { billboards, cover, impostors }
        this.#far = new FarObjectRenderer(
            gpu, far, this.world, this.#scene.streamer, (cx, cy) => this.#scene.objectsShown(cx, cy),
            (cx, cy) => this.#towns.shows(cx, cy),
        )
        this.#model = new PlayerModel(gpu, surface)
        const forests = forestCover({ cover, impostors }, this.world, (centerX, centerY) => {
            const { x, y } = this.#drawnPosition()
            return this.#far.ready(centerX, centerY, x, y)
        })
        this.#skyPainter = new SkyRenderer(gpu, this.#materials.sky)
        this.#horizon = new HorizonRenderer(gpu, terrain, this.world, forests)
        this.#buildings = new StructureRenderer(gpu, surface, this.world)
        this.#villagers = new VillagerRenderer(gpu, { things: surface, billboards, impostors })
        const { townBillboards, townAlbedo, townNormal, atlasAlbedo } = this.#materials
        this.#towns = new TownRenderer(gpu, {
            billboards: townBillboards,
            albedo: townAlbedo,
            normal: townNormal,
            atlas: atlasAlbedo,
        }, this.world, (cx, cy) => this.#scene.objectsShown(cx, cy) || this.#far.levelShown(cx, cy) === -1)
        this.lighting.fogDensity = 0
        this.farView.near = FAR_NEAR
        this.farView.far = FAR_FAR
        const spawn = this.world.spawnPoint()
        // The ground under the first view is there at once: the rest comes a few chunks a frame.
        this.#scene.update(spawn.x, spawn.y, 9)
        this.#horizon.complete(spawn.x, spawn.y)
        this.#buildings.update(spawn.x, spawn.y)
        this.player.place(spawn.x, spawn.y, this.#scene.streamer.heightAt(spawn.x, spawn.y), 0)
        this.view.target.set(spawn.x, spawn.y, this.player.body.position.z + CAMERA_HEIGHT)
        this.view.distance = 10
        this.view.elevation = 0.4
        this.view.fov = 1
        this.#distance = this.view.distance
        this.#wanted = this.view.distance
    }


    /** The camera to draw with. */
    public get camera(): Camera { return this.view.camera }

    /** What to clear the surface to: the color of the horizon. */
    public get clearColor(): Color { return this.lighting.fogColor }

    /** What to keep of the game: the seed, the hour, the traveler, and what was changed in the world. */
    public snapshot(): WorldSave {
        this.#dirty = false
        const { position } = this.player.body
        return {
            seed: this.world.seed, hour: this.time.hour,
            x: position.x, y: position.y, yaw: this.player.yaw,
            objects: this.delta.toJSON(),
        }
    }

    /**
     * Go back to a saved game.
     *
     * @returns Was it taken? A save of another world is left alone.
     */
    public restore(save: WorldSave): boolean {
        if(save.seed !== this.world.seed) return false
        this.time.hour = save.hour
        for(const [id, state] of Object.entries(save.objects)) this.delta.set(id, state)
        this.#scene.refreshObjects()
        this.#scene.update(save.x, save.y, 9)
        this.#horizon.complete(save.x, save.y)
        this.player.place(save.x, save.y, this.#scene.streamer.heightAt(save.x, save.y), save.yaw)
        this.view.yaw = save.yaw
        this.#dirty = false
        return true
    }

    /**
     * Advance the scene.
     *
     * @param frame - The input of the frame.
     * @param aspect - The width of the surface over its height.
     * @param dt - The time since the last frame, in seconds.
     */
    public update(frame: InputFrame, aspect: number, dt: number): void {
        if(dt > 0) this.#fps += (1 / dt - this.#fps) * Math.min(1, dt * 2)
        const intent = readIntent(frame, dt, this.#intent)
        if(intent.toggleDebug) this.hud.debug = !this.hud.debug
        if(intent.requestLock) this.#input.setPointerLock(true)
        if(intent.releaseLock) this.#input.setPointerLock(false)
        if(intent.toggleFlight) this.player.flying = !this.player.flying
        if(intent.resetDay) this.time.hour = MORNING
        this.#look(intent.yawDelta, intent.elevationDelta, intent.zoom)

        const wish = this.#wish
        wish.forward = intent.moveForward
        wish.right = intent.moveRight
        wish.viewYaw = this.view.yaw
        wish.run = intent.run
        wish.jump = intent.jump
        wish.descend = intent.descend
        this.#alpha = this.#stepper.advance(dt, step => this.player.step(step, wish, this.#scene.streamer))

        const { x, y, z } = this.#drawnPosition()
        this.#scene.update(x, y)
        this.#horizon.update(x, y)
        this.#far.update(x, y, this.#horizon.centers)
        this.#buildings.update(x, y)
        this.#scene.streamer.advance(dt, this.time.hour)
        this.#villagers.update(this.#scene.streamer, x, y)
        this.#towns.update(x, y)
        this.#far.peopleOut = this.time.hour > SUNRISE + 1 && this.time.hour < SUNSET - 1
        this.#interact(intent.interact)
        this.view.target.set(x, y, z + CAMERA_HEIGHT)
        this.#holdEye(aspect, dt)
        this.#aim()
        this.time.advance(dt, intent.fastTime ? FAST_TIME : 1)
        this.#light()
        this.view.update(aspect)
        this.view.eyeInto(this.#eye)
        const far = this.farView
        far.target.copyFrom(this.view.target)
        far.yaw = this.view.yaw
        far.elevation = this.view.elevation
        far.distance = this.view.distance
        far.fov = this.view.fov
        far.update(aspect)
        this.#clock += dt
        this.#materials.sky.update(this.#sky, this.#clock)
        setWorldLight(this.#materials, {
            lighting: this.lighting, eye: this.#eye, hazeDensity: HAZE, time: this.#clock,
        })
    }

    /** Draw the sky over the whole screen, first of all: the painter must be on a camera in pixel space. */
    public drawSky(painter: Painter, width: number, height: number): void {
        const view = this.view
        this.#skyPainter.draw(
            painter, width, height,
            { yaw: view.yaw, pitch: view.elevation, fov: view.fov },
            this.#sky, this.#eye, this.time.isDay,
        )
    }

    /**
     * Draw the far land, on the surface of the painter, which must be on {@link BotwGame.farCamera}. The
     * depth is then to be cleared before {@link BotwGame.draw}, which lies over it.
     */
    public drawFar(painter: Painter): void {
        this.#horizon.draw(painter, this.#clock)
        this.#far.draw(painter, this.farCamera, this.#clock)
        this.#buildings.draw(painter, false)
        this.#towns.draw(painter, this.#clock)
    }

    /** Draw the scene near the traveler, on the surface of the painter. */
    public draw(painter: Painter): void {
        this.#scene.draw(painter, this.view.camera, this.#clock)
        this.#buildings.draw(painter, true)
        this.#villagers.draw(painter)
        const { x, y, z } = this.#drawnPosition()
        const yaw = this.player.previousYaw + wrap(this.player.yaw - this.player.previousYaw) * this.#alpha
        this.#model.draw(painter, x, y, z, yaw)
    }

    /**
     * Draw the heads-up display, in pixels of the screen: the painter must be on a camera in pixel space,
     * with no depth test.
     */
    public drawHud(painter: Painter, width: number, height: number): void {
        const { position, grounded, stamina, climbing, swimming } = this.player.body
        const { cx, cy } = chunkOf(position.x, position.y)
        // The figures are only counted when they are shown.
        const stats = this.hud.debug ? this.#scene.stats() : NO_STATS
        this.hud.draw(painter, width, height, {
            fps: this.#fps,
            x: position.x, y: position.y, z: position.z,
            chunk: `${cx},${cy}`,
            grounded,
            chunks: stats.chunks, visible: stats.visible, triangles: stats.triangles,
            groundLevels: stats.groundLevels, objectLevels: stats.objectLevels,
            stamina, climbing: climbing || swimming,
            prompt: this.#target?.action.label ?? null,
            flying: this.player.flying,
        })
    }

    /** Free the geometry. */
    public dispose(): void {
        this.#scene.dispose()
        this.#far.dispose()
        this.#towns.dispose()
        this.#horizon.dispose()
        this.#buildings.dispose()
        this.#materials.albedo.dispose()
        this.#materials.relief.dispose()
        this.#materials.impostorAlbedo.dispose()
        this.#materials.impostorNormal.dispose()
        this.#materials.canopyAlbedo.dispose()
        this.#materials.canopyRelief.dispose()
        this.#materials.sky.dispose()
        this.#skyPainter.dispose()
        this.#model.dispose()
    }


    readonly #input: InputSystem
    readonly #materials: WorldMaterials
    #clock = 0
    readonly #scene: WorldRenderer
    readonly #model: PlayerModel
    readonly #horizon: HorizonRenderer
    readonly #far: FarObjectRenderer
    readonly #buildings: StructureRenderer
    readonly #villagers: VillagerRenderer
    readonly #towns: TownRenderer
    readonly #skyPainter: SkyRenderer
    readonly #stepper = new FixedStepper()
    readonly #eye = new Vec3()
    readonly #probe = new Vec3()
    readonly #drawn = new Vec3()
    readonly #intent = emptyIntent()
    readonly #wish: PlayerIntent = {
        forward: 0, right: 0, viewYaw: 0, run: false, jump: false, descend: false,
    }
    readonly #sky = emptySky()
    #target: Target | null = null
    #dirty = false
    #alpha = 0
    #fps = 60

    /** The distance the player asks the eye to be at, and the one it is at, which the ground may shorten. */
    #wanted = 10
    #distance = 10

    /** Find what is in reach, and act on it when asked: the change is kept, and the object drawn again. */
    #interact(pressed: boolean): void {
        const { position } = this.player.body
        const streamer = this.#scene.streamer
        this.#target = findTarget(streamer, this.delta, position.x, position.y)
        if(!pressed || !this.#target) return
        const { object, action } = this.#target
        this.delta.set(object.id, action.next)
        this.#dirty = true
        const { cx, cy } = chunkOf(object.x, object.y)
        const chunk = streamer.at(cx, cy)
        if(chunk) this.#scene.refreshObjects(chunk)
        this.#target = findTarget(streamer, this.delta, position.x, position.y)
    }

    /** Give the scene the light of the hour. */
    #light(): void {
        const sky = this.time.skyInto(this.#sky)
        const lighting = this.lighting
        lighting.sunDirection.set(sky.sun[0], sky.sun[1], sky.sun[2])
        lighting.sunColor.set(...sky.sunColor)
        lighting.skyColor.set(...sky.skyColor)
        lighting.groundColor.set(...sky.groundColor)
        lighting.fogColor.set(...sky.fogColor)
    }

    #look(yaw: number, elevation: number, zoom: number): void {
        const view = this.view
        view.yaw += yaw
        view.elevation = Math.min(MAX_ELEVATION, Math.max(MIN_ELEVATION, view.elevation + elevation))
        this.#wanted = Math.min(MAX_DISTANCE, Math.max(MIN_DISTANCE, this.#wanted * ZOOM_STEP ** zoom))
    }

    /** Where the traveler is drawn: between the last two steps. */
    #drawnPosition(): Vec3 {
        const { position, previous } = this.player.body
        return this.#drawn.copyFrom(previous).lerp(position, this.#alpha)
    }

    /**
     * Put the eye at the distance asked, or nearer if the ground is in the way. It comes in at once and goes
     * back out smoothly.
     */
    #holdEye(aspect: number, dt: number): void {
        const view = this.view
        const pitch = view.elevation
        view.elevation = Math.max(MIN_ORBIT, pitch)
        const room = this.#room(aspect)
        view.elevation = pitch
        if(room < this.#distance) this.#distance = room
        else this.#distance += (room - this.#distance) * Math.min(1, CAMERA_RECOVERY * dt)
        view.distance = this.#distance
    }

    /**
     * Tip the view up when it looks higher than the eye can go down: the eye stays at its lowest place around
     * the traveler, and the point it looks at moves up instead.
     */
    #aim(): void {
        const { elevation, yaw, distance, target } = this.view
        if(elevation >= MIN_ORBIT) return
        const flat = distance * (Math.cos(MIN_ORBIT) - Math.cos(elevation))
        const rise = distance * (Math.sin(MIN_ORBIT) - Math.sin(elevation))
        target.set(target.x - Math.sin(yaw) * flat, target.y + Math.cos(yaw) * flat, target.z + rise)
    }

    /** How far the eye can be from the traveler along its line before the ground gets in the way. */
    #room(aspect: number): number {
        const view = this.view
        view.distance = 1
        view.update(aspect)
        view.eyeInto(this.#probe)
        const dx = this.#probe.x - view.target.x
        const dy = this.#probe.y - view.target.y
        const dz = this.#probe.z - view.target.z
        for(let t = CAMERA_PROBE; t <= this.#wanted; t += CAMERA_PROBE){
            const ground = this.#scene.streamer.heightAt(view.target.x + dx * t, view.target.y + dy * t)
            if(view.target.z + dz * t < ground + EYE_MARGIN) return Math.max(MIN_CLEARANCE, t - CAMERA_PROBE)
        }
        return this.#wanted
    }
}
