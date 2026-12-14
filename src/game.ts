import * as T from "three"
import { height, pathX, trail, trailHalfWidth } from "./terrain"

export const release = 2.8
export const impact = 3.25
export const duration = 8
const chantCall = 1.12
const chantFinal = release - 0.56

// Seconds from the start of each recording. Both include the blast and its trailing echo.
const scripts = {
  castle: {
    lines: [
      [0.55, "chantOpening"],
      [3.55, "chantLaw"],
      [5.65, "chantHeat"],
      [8.45, "chantRuin"],
      [10.65, "chantCall"],
    ],
    shout: 15.1,
    hit: 18.8,
  },
  thunder: {
    lines: [
      [1.1, "chantTower"],
      [4.3, "chantThunder"],
      [7.65, "chantHour"],
      [8.85, "chantAwaken"],
      [10.85, "chantMadness"],
      [13.4, "chantPierce"],
    ],
    shout: 14.45,
    hit: 17.2,
  },
} as const
export type Chant = keyof typeof scripts

export function chantTiming(seconds = 0, chant?: Chant) {
  const script = chant && scripts[chant]
  const hit = script?.hit ?? seconds + 0.08
  const extra = Math.max(0, hit - impact)
  const stretchUntil = chantFinal + extra
  return {
    voiceAt: Math.max(0, impact - hit),
    finalAt: script?.shout ?? stretchUntil,
    releaseAt: release + extra,
    impactAt: impact + extra,
    includesBlast: !!script,
    subtitle(elapsed: number) {
      if (!script) return undefined
      if (elapsed >= script.hit) return ""
      if (elapsed >= script.shout) return "chantFinal"
      return script.lines.findLast(([at]) => at <= elapsed)?.[1] ?? ""
    },
    // Stretch only the build-up. Projectile flight and recovery run at normal speed.
    age(elapsed: number) {
      if (elapsed < stretchUntil) return (elapsed / stretchUntil) * chantFinal
      return Math.min(duration, elapsed - extra)
    },
  }
}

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
  const label = ready ? "spell" : blast < 0 ? "casting" : "recovery"
  const seconds = Math.ceil(duration - age)
  const chant =
    age < chantCall
      ? "chantOpening"
      : age < chantFinal
        ? "chantCall"
        : blast < 0.7
          ? "chantFinal"
          : ""
  const fallen = smoothstep(blast, 0.72, 1.62) * (1 - smoothstep(age, duration - 0.96, duration))
  const raise = smoothstep(age, 0, 1.95) * (1 - smoothstep(blast, 0.12, 1.24))
  const flash = Math.exp(-Math.abs(blast) * 5.4)
  const daylight = 1 - 0.86 * charge * (1 - smoothstep(blast, 1, 3.8))
  return { ready, mana, label, seconds, chant, fallen, raise, flash, daylight } as const
}

export const jumpDuration = 0.68

export function jumpHeight(elapsed: number) {
  const t = clamp(elapsed / jumpDuration, 0, 1)
  return 4 * t * (1 - t)
}

// The player follows the trail through the forest but cannot cross the ravine.
export function walk(
  position: T.Vector3,
  right: number,
  forward: number,
  yaw: number,
  dt: number,
  running = false,
) {
  if (!right && !forward) return null
  const speed = (dt * (running ? 5.7 : 2.85)) / Math.max(1, Math.hypot(right, forward))
  const z = clamp(
    position.z - speed * (forward * Math.cos(yaw) + right * Math.sin(yaw)),
    trail.ravine,
    trail.forestEnd,
  )
  const edge = trailHalfWidth(z)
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

const cameraTilt = 0.133
const startElevation = 0.119
const startDistance = 4.94

export class Orbit {
  yaw = 0
  elevation = startElevation
  distance = startDistance
  private mouseLook = false
  readonly camera = new T.PerspectiveCamera(48, 1, 0.055, 500)
  private readonly previousView = new T.Matrix4()
  private readonly followRotation = new T.Quaternion()
  private readonly ray = new T.Raycaster()
  private readonly origin = new T.Vector3()
  private readonly delta = new T.Vector3()

  reset() {
    this.mouseLook = false
    this.yaw = 0
    this.elevation = startElevation
    this.distance = startDistance
  }
  beginMouseLook(target?: T.Vector3) {
    // Keep this framing after Esc so unlocking the cursor does not shift the scene.
    if (this.mouseLook) return
    this.mouseLook = true
    if (target) {
      this.delta.subVectors(this.camera.position, target)
      this.yaw = Math.atan2(this.delta.x, this.delta.z)
      this.elevation = cameraTilt + Math.atan2(this.delta.y, Math.hypot(this.delta.x, this.delta.z))
    }
  }
  rotate(dx: number, dy: number) {
    this.yaw -= dx * 0.005
    const elevation = this.elevation + dy * 0.004
    this.elevation = this.mouseLook ? clamp(elevation, -0.65, 1.36) : clamp(elevation, -0.13, 1.14)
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
    // Keep the feet above the controls when aiming uphill from the descending trail.
    const trailFov = this.mouseLook ? 56 + 12 * descent : 48 + 6 * descent
    const fov = trailFov + Math.max(0, 0.85 - cam.aspect) * 14
    if (cam.fov !== fov) {
      cam.fov = fov
      cam.updateProjectionMatrix()
    }
    const aspect = Math.min(cam.aspect, 1.8)
    const distance = this.distance * (1 + 0.24 * (1 - smoothstep(aspect, 0.45, 0.97)))
    // The camera arm stops above the ground, but mouse aim can continue past it.
    const arm = clamp(this.elevation, -0.13, 1.14)
    const shoulder = distance * 0.134 * aspect * (1 - smoothstep(this.elevation, 1.14, 1.36))
    const reach = Math.cos(arm) * distance
    const c = Math.cos(this.yaw)
    const s = Math.sin(this.yaw)
    this.origin.copy(player).y += 0.97
    this.delta.set(s * reach + c * shoulder, Math.sin(arm) * distance, c * reach - s * shoulder)
    cam.position.addVectors(this.origin, this.delta)
    // Pull in rather than passing through a tree trunk when orbiting off the trail.
    this.ray.far = this.delta.length()
    this.ray.set(this.origin, this.delta.normalize())
    const hit = this.ray.intersectObject(trunks, false)[0]
    if (hit)
      cam.position.copy(this.origin).addScaledVector(this.delta, Math.max(1.1, hit.distance - 0.36))
    const clearance = this.mouseLook ? 0.42 : 0.95
    cam.position.y = Math.max(cam.position.y, height(cam.position.x, cam.position.z) + clearance)
    const pitch = this.mouseLook
      ? this.elevation
      : Math.atan2(
          cam.position.y - this.origin.y,
          Math.hypot(cam.position.x - player.x, cam.position.z - player.z),
        )
    cam.rotation.set(cameraTilt + 0.047 * descent - pitch, this.yaw, shake, "YXZ")
    this.previousView.copy(cam.matrixWorld)
    cam.updateMatrixWorld()
    return !this.previousView.equals(cam.matrixWorld)
  }
}
