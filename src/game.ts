import * as T from "three"
import { height, pathX, roadWidth } from "./terrain"

export const release = 2.8
export const impact = 3.25
export const duration = 8
export const blastRadius = 22
export const gate = new T.Vector3(13, 17, -84)
const { smoothstep, clamp } = T.MathUtils

export function spellRadius(distance: number, age: number) {
  // Fit the targeting seal on the trail, then expand to the same blast size at every range.
  const seal = blastRadius * Math.min(1, ((distance + 6) / 93) ** 0.67)
  const expansion =
    smoothstep(age, release, impact + 0.26) * (1 - smoothstep(age, duration - 0.8, duration))
  return T.MathUtils.lerp(seal, blastRadius, expansion)
}

export function phase(age: number) {
  const ready = age >= duration
  const blast = age - impact
  const charge = smoothstep(age, 0, release)
  const mana = 1 - charge + smoothstep(age, impact + 1, duration)
  const label = ready ? "爆裂魔法" : blast < 0 ? "詠唱中…" : `恢復 ${Math.ceil(duration - age)} 秒`
  const chant =
    age < 1.36
      ? "紅蓮之焰，聽我號令！"
      : age < 2.56
        ? "匯聚於此，劃破長空！"
        : blast < 0.7
          ? "Explosion！"
          : ""
  const fallen = smoothstep(blast, 0.72, 1.62) * (1 - smoothstep(age, duration - 0.96, duration))
  const raise = smoothstep(age, 0, 1.95) * (1 - smoothstep(blast, 0.12, 1.24))
  const flash = Math.exp(-Math.abs(blast) * 5.4)
  const daylight = 1 - 0.86 * charge * (1 - smoothstep(blast, 1, 3.8))
  return { ready, mana, label, chant, fallen, raise, flash, daylight }
}

// The player stays on the trail and its shoulders; the slope beyond is a ravine.
export function walk(position: T.Vector3, right: number, forward: number, yaw: number, dt: number) {
  if (!right && !forward) return null
  const speed = (dt * 2.85) / Math.max(1, Math.hypot(right, forward))
  const z = clamp(position.z - speed * (forward * Math.cos(yaw) + right * Math.sin(yaw)), -23, 16)
  const edge = roadWidth(z) + 0.52
  const x = clamp(
    position.x + speed * (right * Math.cos(yaw) - forward * Math.sin(yaw)),
    pathX(z) - edge,
    pathX(z) + edge,
  )
  if (x === position.x && z === position.z) return null
  const angle = Math.atan2(position.x - x, position.z - z)
  position.set(x, height(x, z), z)
  return angle
}

export class Orbit {
  yaw = 0
  elevation = 0.119
  distance = 4.94
  readonly camera = new T.PerspectiveCamera(48, 1, 0.055, 500)
  private readonly previousView = new T.Matrix4()
  private readonly followRotation = new T.Quaternion()
  private readonly ray = new T.Raycaster()
  private readonly origin = new T.Vector3()
  private readonly delta = new T.Vector3()

  rotate(dx: number, dy: number) {
    this.yaw -= dx * 0.005
    this.elevation = clamp(this.elevation + dy * 0.004, -0.13, 1.14)
  }
  zoom(scale: number) {
    this.distance = clamp(this.distance * scale, 2.85, 8.6)
  }
  frameBlast(aim: T.Vector3, age: number) {
    const pull = smoothstep(age, release - 0.28, impact + 0.58) * (1 - smoothstep(age, 6, 7.75))
    if (!pull) return

    // Rise over the trees for nearby impacts and leave room for the expanding smoke.
    const cam = this.camera
    const range = cam.position.distanceTo(aim)
    const proximity = Math.max(0, 1 - range / 75)
    if (!proximity) return
    const smoke = smoothstep(age - impact, 0.48, 2.45)
    const retreat = blastRadius * (2.2 + smoke) * proximity * pull
    const pitch = 0.6 + this.elevation * 0.34
    const back = retreat * Math.cos(pitch)
    cam.position.x += back * Math.sin(this.yaw)
    cam.position.z += back * Math.cos(this.yaw)
    cam.position.y += retreat * Math.sin(pitch)
    this.followRotation.copy(cam.quaternion)
    cam.lookAt(aim.x, aim.y + blastRadius * 0.24 * pull, aim.z)
    cam.quaternion.slerp(this.followRotation, (range / (range + retreat)) ** 2)
    cam.updateMatrixWorld()
  }
  follow(player: T.Vector3, trunks: T.Object3D, shake: number) {
    const cam = this.camera
    const descent = smoothstep(-player.z, 3, 23)
    const fov = 48 + Math.max(0, 0.85 - cam.aspect) * 14 + 6 * descent
    if (cam.fov !== fov) {
      cam.fov = fov
      cam.updateProjectionMatrix()
    }
    const aspect = Math.min(cam.aspect, 1.8)
    const distance = this.distance * (1 + 0.24 * (1 - smoothstep(aspect, 0.45, 0.97)))
    const shoulder = distance * 0.134 * aspect
    const reach = Math.cos(this.elevation) * distance
    const c = Math.cos(this.yaw)
    const s = Math.sin(this.yaw)
    this.origin.copy(player).y += 0.97
    this.delta.set(
      s * reach + c * shoulder,
      Math.sin(this.elevation) * distance,
      c * reach - s * shoulder,
    )
    cam.position.addVectors(this.origin, this.delta)
    // Pull in rather than passing through a tree trunk when orbiting off the trail.
    this.ray.far = this.delta.length()
    this.ray.set(this.origin, this.delta.normalize())
    const hit = this.ray.intersectObject(trunks, false)[0]
    if (hit)
      cam.position.copy(this.origin).addScaledVector(this.delta, Math.max(1.1, hit.distance - 0.36))
    cam.position.y = Math.max(cam.position.y, height(cam.position.x, cam.position.z) + 0.95)
    const pitch = Math.atan2(
      cam.position.y - this.origin.y,
      Math.hypot(cam.position.x - player.x, cam.position.z - player.z),
    )
    cam.rotation.set(0.133 + 0.047 * descent - pitch, this.yaw, shake, "YXZ")
    this.previousView.copy(cam.matrixWorld)
    cam.updateMatrixWorld()
    return !this.previousView.equals(cam.matrixWorld)
  }
}
