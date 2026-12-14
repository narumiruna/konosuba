import * as T from "three"
import { duration, impact, release, spellRadius } from "./game"
import { explosion } from "./vfx/blast"
import { cyan, flame, gold, halo, noiseVolume, smooth, trails } from "./vfx/light"
import { seals } from "./vfx/seals"

export function createSpell(scene: T.Scene) {
  const field = noiseVolume()
  const trail = trails(scene)
  const circles = seals(scene, field)
  const blast = explosion(scene, field, trail)
  const ruby = halo(scene, 0xff2407, 1.36)
  const focus = halo(scene, 0xff870e, 0.32)
  const comet = halo(scene, 0xff8012, 0.64)
  const beacon = halo(scene, 0xff4910, 0.34)
  const gemLight = new T.PointLight(0xff5822, 0, 3, 1.6)
  const sun = new T.PointLight(0xff7229, 0, 1, 2)
  scene.add(gemLight, sun)
  const feet = new T.Vector3()
  const gem = new T.Vector3()
  const point = new T.Vector3()
  const origin = new T.Vector3()
  const bolt = new T.Vector3()
  const right = new T.Vector3()
  const up = new T.Vector3(0, 1, 0)
  let previousAge = duration

  function wisps(t: number, amount: number) {
    // Thin, broken orbits rather than a solid band across the actor.
    for (let i = 0; i < 4; i++) {
      trail.line(gold)
      for (let j = 0; j <= 56; j++) {
        const u = j / 56
        const a = i * 1.67 + t * (0.52 + i * 0.1) + u * (i === 0 ? 4.4 : 2.73)
        const r = 1 + 0.23 * Math.sin(a * 2 + i) + 0.15 * i
        const envelope = Math.sin(Math.PI * u)
        const width = 0.041 * envelope * (i % 2 === 0 ? 1 : 0.65)
        trail.point(
          feet.x + r * Math.cos(a),
          feet.y + 0.57 + i * 0.36 + 0.33 * Math.sin(a + i * 1.9) + 0.36 * u,
          feet.z + r * Math.sin(a),
          width,
          amount * envelope * (0.65 + 0.29 * Math.cos(a * 5 - t * 6)),
        )
      }
    }
  }

  function motes(t: number, amount: number, charge: number) {
    for (let i = 0; i < 130; i++) {
      const u = (i * 0.617 + t * (0.11 + (i % 7) * 0.023)) % 1
      const a = i * 2.41 + u * 2.14
      const r = (0.28 + 1.6 * ((i * 0.783) % 1)) * (1 - 0.35 * u)
      const x = feet.x + r * Math.cos(a)
      const y = feet.y + u * 2.96
      const z = feet.z + r * Math.sin(a)
      const size = 0.009 + 0.018 * ((i * 0.38) % 1)
      const power = amount * Math.sin(Math.PI * u) * (0.86 + 0.37 * Math.sin(i * 17 + t * 4))
      trail.line(i % 4 === 0 && charge > 0.2 ? cyan : gold)
      trail.point(x, y - size, z, 0, 0)
      trail.point(x, y, z, size, power)
      trail.point(x - 0.01 * Math.sin(a), y + size * (1.35 + charge * 4), z, 0, 0)
    }
  }

  function streams(t: number, charge: number) {
    // Counter-wound cyan currents spiral inward from above and from the foot seal.
    for (let i = 0; i < 11; i++) {
      const high = i % 3 === 0
      const strand = i % 2 === 0 ? 0.103 : 0.046
      trail.line(cyan)
      for (let j = 0; j <= 64; j++) {
        const u = j / 64
        const a = i * 2.41 + ((1 - u) * 6.6 + t * 2.83) * (high ? -1 : 1)
        const r = (1 - u) * (1.39 + 0.29 * Math.cos(i * 4 + u * 5 + t * 2.2))
        const wave = 0.5 + 0.5 * Math.cos(12 * u - t * 7 + i)
        const tail = Math.sin(Math.PI * u)
        const y = high ? gem.y + (1 - u) * 1.55 : feet.y + 0.12 + (gem.y - feet.y - 0.12) * u
        trail.point(
          feet.x * (1 - u) + gem.x * u + r * Math.cos(a),
          y + 0.25 * tail * Math.sin(a + i),
          feet.z * (1 - u) + gem.z * u + r * Math.sin(a),
          strand * tail * (0.4 + 0.9 * wave),
          charge * (0.29 + 0.85 * wave * wave) * Math.sqrt(tail),
        )
      }
    }
  }

  function column(aim: T.Vector3, radius: number, t: number, power: number, strike: number) {
    for (let i = 0; i < 26; i++) {
      const a = i * 2.4 + t * 0.65
      const u = (i * 0.43 + t * 0.44) % 1
      const r = (0.18 + 0.58 * ((i * 0.732) % 1)) * radius
      const x = aim.x + r * Math.cos(a)
      const z = aim.z + r * Math.sin(a)
      const y = aim.y + radius * u
      trail.line(gold)
      trail.point(x, y - 0.21 * radius, z, 0, 0)
      trail.point(x, y, z, radius * 0.008, power * Math.sin(u * Math.PI))
      trail.point(x, y + 0.032 * radius, z, 0, 0)
    }
    trail.line(flame)
    trail.point(aim.x, aim.y - 0.08 * radius, aim.z, 0, 0)
    trail.point(
      aim.x,
      aim.y + 0.02 * radius,
      aim.z,
      radius * (0.055 + 0.42 * strike),
      power + strike,
    )
    trail.point(
      aim.x,
      aim.y + 0.8 * radius,
      aim.z,
      radius * (0.023 + 0.31 * strike),
      power + strike,
    )
    trail.point(aim.x, aim.y + 3 * radius, aim.z, radius * 0.07 * strike, strike)
  }

  function flight(aim: T.Vector3, radius: number, fraction: number, fade: number) {
    const head = Math.min(1, fraction ** 2)
    right.subVectors(aim, origin).cross(up).normalize()
    for (let i = 0; i < 6; i++) {
      trail.line(i === 0 ? gold : i === 1 ? cyan : flame)
      for (let k = 0; k <= 60; k++) {
        const u = k / 60
        const f = head * u * u
        const wobble = Math.sin(f * Math.PI)
        const a = f * 16 + i * 2.4 + fraction * 3
        const span = i === 0 ? 0 : wobble * (0.067 * radius + 0.09)
        point
          .lerpVectors(origin, aim, f)
          .addScaledVector(right, wobble * radius * 0.18 + span * Math.sin(a))
        point.y += wobble * 0.32 * radius + Math.cos(a) * span
        const width = (0.18 + f * radius * 0.19) * (i === 0 ? 1 : 0.19)
        trail.point(
          point.x,
          point.y,
          point.z,
          width * (0.51 + u * 0.49),
          fade * (0.37 + u * 0.63) * (i === 0 ? 1.85 : 1.08),
        )
      }
    }
    bolt.copy(point)
  }

  return function update(
    age: number,
    hero: T.Object3D,
    tip: T.Object3D,
    aim: T.Vector3,
    camera: T.Camera,
    reduced: boolean,
    time: number,
    surface: T.Vector3,
    preview: number,
  ): void {
    hero.getWorldPosition(feet)
    tip.getWorldPosition(gem)
    const t = reduced ? 0 : time
    const charge = smooth(age, 0, release) * (1 - smooth(age, release, release + 0.33))
    const since = age - impact
    const power = 1 - smooth(since, -0.03, 0.4)
    const idle = 1 - smooth(age, 0, 1.33) + smooth(age, duration - 1.8, duration)
    const energy = smooth(age, 0, release) * power
    const size = spellRadius(feet.distanceTo(aim), age)
    const radius = reduced ? Math.min(size, camera.position.distanceTo(aim) * 0.52) : size
    const strike = reduced ? 0 : Math.exp(-Math.abs(since) * 6.3)
    const twinkle = 0.86 + 0.13 * Math.sin(t * 3.65)
    const travel = (age - release) / (impact - release)
    const flying = travel >= 0 && since < 0.29
    // Latch the jewel's position on release, even if the next frame skips past the cue.
    if (age <= release || previousAge < release || previousAge > age) origin.copy(gem)
    previousAge = age

    gemLight.position.copy(gem)
    gemLight.intensity = 0.16 * idle + 1.47 * charge
    gemLight.color.setRGB(1, 0.12 + 0.28 * charge, 0.022 + 0.046 * charge)
    sun.position.copy(aim)
    sun.position.y += radius * 0.29
    sun.distance = radius * 3.9
    sun.intensity =
      radius ** 2 *
      (0.25 * energy + strike * 4.8 + (since >= 0 ? 1.9 * (1 - smooth(since, 0, 2.4)) : 0))
    ruby(
      gem,
      camera,
      0.48 + 0.22 * charge,
      twinkle * (0.94 * idle + 1.46 * charge),
      0.115,
      t * 0.21 + 0.3,
    )
    focus(gem, camera, 1.13, charge * 0.85, 0.114, -0.19)
    beacon(aim, camera, radius * 1.65, energy * 0.87, radius * 0.1)
    circles(age, feet, gem, aim, radius, power, reduced, surface, preview)
    trail.begin(camera)
    if (idle > 0.001) wisps(t, idle)
    if (idle + charge > 0.001) motes(t, idle + charge, charge)
    if (charge > 0.001) streams(t, Math.sqrt(charge))
    if (age < impact + 1.1)
      column(aim, radius, reduced ? 0 : age, energy * smooth(age, 0.5, 2.2), strike)
    if (flying) flight(aim, radius, travel, 1 - smooth(since, 0, 0.29))
    comet(
      bolt,
      camera,
      0.39 + radius * 0.45 * Math.min(1, travel ** 2),
      flying ? 1.94 * (1 - smooth(since, 0, 0.14)) : 0,
      0.06,
    )
    blast(since, aim, radius, camera, reduced)
    trail.end()
  }
}
