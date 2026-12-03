import { Vec3 } from "../math"

import { Camera } from "./Camera"

/**
 * A third person view: a {@link Camera} that circles a target at a distance, as the camera of a character
 * does.
 *
 * @remarks
 * In the world of the engine, `x` goes right, `y` down and `z` is the height. The focal plane of the camera
 * is centered on the target and the eye stands `distance` away from it, so the target stays at the center
 * of the screen however the view turns.
 *
 * The `yaw` is a compass heading: 0 looks toward -y, the top of a map, and a quarter turn looks toward +x.
 * The `elevation` is how high the eye stands above the target: 0 at its level, a quarter turn straight
 * above, looking down with the top of the screen toward the heading.
 *
 * The camera it drives is the one to give a surface, and stays the same object for the life of the view.
 * Call {@link OrbitCamera.update} each frame, after the fields changed, with the aspect of the surface.
 */
export class OrbitCamera {


    /** The camera computed from the fields below. */
    public readonly camera = new Camera(1, 1)

    /** The point seen at the center of the screen, in world units. */
    public readonly target = new Vec3()

    /** The compass heading the camera looks toward, in radians. */
    public yaw = 0

    /** How high the eye is above the target, from level (0) to straight above (π / 2), in radians. */
    public elevation = Math.PI / 6

    /** How far the eye is from the target, in world units. */
    public distance = 8

    /** The vertical field of view, in radians. */
    public fov = 1

    /** How far in front of the eye the nearest visible thing is, in world units. */
    public near = 0.3

    /** How far from the eye the farthest visible thing is, in world units. */
    public far = 600


    /**
     * Compute the camera from the fields.
     *
     * @param aspect - The width of the surface over its height.
     * @returns The camera, to draw with.
     * @throws {@link Error} When the aspect, the field of view or the depth range make no view.
     */
    public update(aspect: number): Camera {
        if(!(aspect > 0)) throw new Error(`An orbit camera needs a positive aspect, not ${aspect}.`)
        if(!(this.fov > 0 && this.fov < Math.PI)) throw new Error(`A field of view lies in (0, π), not ${this.fov}.`)
        if(!(this.near > 0 && this.far > this.near && this.distance > 0)){
            throw new Error("An orbit camera needs 0 < near < far and a positive distance.")
        }
        const camera = this.camera
        const height = 2 * this.distance * Math.tan(this.fov / 2)
        camera.fov = this.fov
        camera.viewSize.width = height * aspect
        camera.viewSize.height = height
        camera.depthNear = this.distance - this.near
        camera.depthFar = this.far - this.distance
        camera.position.copyFrom(this.target)
        camera.rotation.setEulerZXY(this.yaw, this.elevation - Math.PI / 2)
        return camera
    }

    /** Write where the eye is, as of the last update. */
    public eyeInto(out: Vec3): Vec3 {
        const offset = out.set(0, 0, this.distance)
        this.camera.rotation.rotateVec(offset, offset)
        return out.add(this.camera.position)
    }

    /**
     * Write the horizontal direction the camera looks toward, of unit length: forward for a character that
     * walks where the camera looks.
     */
    public headingInto(out: Vec3): Vec3 {
        return out.set(Math.sin(this.yaw), -Math.cos(this.yaw), 0)
    }
}
