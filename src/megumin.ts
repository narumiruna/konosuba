import * as T from "three"
import { cloak } from "./hero/cloak"
import { head } from "./hero/head"
import { staff } from "./hero/staff"
import { arm, bodice, leg, skirt } from "./hero/tailoring"
import { celMaterial } from "./model"

export function createMegumin(scene: T.Scene) {
  const root = new T.Group()
  scene.add(root)
  const material = celMaterial()
  const hips = new T.Bone()
  hips.scale.setScalar(0.01)
  root.add(hips)
  const spine = new T.Bone()
  hips.add(spine)
  bodice().finish(spine, material)
  const dress = skirt().finish(hips, material)
  const neck = new T.Bone()
  neck.position.y = 50
  spine.add(neck)
  head().finish(neck, material)
  const flutter = cloak(spine, material)
  const limbs = [-1, 1].map((s) => {
    const [upper, lower] = arm(s)
    const shoulder = upper.finish(spine, material)
    shoulder.position.set(s * 16, 41, 0)
    const elbow = lower.finish(shoulder, material)
    elbow.position.y = -26
    const [thigh, calf, boot] = leg(s)
    const hip = thigh.finish(hips, material)
    hip.position.x = s * 8.3
    const knee = calf.finish(hip, material)
    knee.position.y = -40
    const ankle = boot.finish(knee, material)
    ankle.position.y = -40
    return { s, shoulder, elbow, hip, knee, ankle }
  })
  const { grip, jewel } = staff(limbs[1].elbow, material)
  const orientation = new T.Quaternion()
  const aim = new T.Euler()
  let walk = 0
  let phase = 0
  function animate(
    time: number,
    dt: number,
    moving: boolean,
    angle: number,
    raise: number,
    light: number,
    fallen = 0,
  ) {
    const delta = angle - root.rotation.y
    root.rotation.y += Math.atan2(Math.sin(delta), Math.cos(delta)) * (1 - Math.exp(-12 * dt))
    walk = T.MathUtils.damp(walk, moving ? 1 : 0, 12, dt)
    phase += dt * 8.6 * walk
    const stride = walk * (1 - fallen)
    const step = Math.sin(phase) * stride
    const breath = Math.sin(time * 2.25)
    const lift = raise * (1 - fallen)
    const height = 89.35 - 3.6 * step * step - stride - 43.5 * fallen
    hips.position.y = height * 0.01
    const lean = -0.09 * stride + 0.06 * lift - 0.84 * fallen
    spine.rotation.set(
      lean,
      -0.085 * step + 0.08 * lift,
      0.012 * breath - 0.085 * lift - 0.09 * fallen,
    )
    spine.scale.y = 1 + 0.006 * breath
    neck.rotation.set(
      0.035 + 0.017 * breath + 0.065 * lift - 0.32 * fallen,
      -0.095 + 0.065 * step + 0.037 * Math.sin(time * 1.3),
      -0.045 + 0.04 * lift,
    )
    dress.rotation.x = 0.03 + 0.07 * stride + 0.47 * fallen
    for (const { s, hip, knee, ankle, shoulder, elbow } of limbs) {
      // Two equal links: solve for the ankle target so the planted foot stays level.
      const toe = 8 * stride * Math.max(0, s * Math.cos(phase))
      const z = -s * (4.8 * (1 - stride) + 20 * step) * (1 - fallen) + 29 * fallen
      const drop = height - 10 - toe - 8 * fallen - 12 * fallen * (1 - fallen)
      const bend = Math.acos(Math.min(1, Math.hypot(drop, z) / 80))
      const thigh = Math.atan2(-z, drop) + bend
      hip.rotation.set(thigh, 0, s * (0.09 - 0.055 * stride), "ZXY")
      knee.rotation.x = -2 * bend
      ankle.rotation.set(
        -thigh + 2 * bend - (0.12 * toe) / 8 - 1.16 * fallen,
        -s * 0.13,
        -hip.rotation.z,
      )
      if (s > 0) {
        shoulder.rotation.set(
          -0.12 - 0.17 * step + 1.31 * lift + 0.94 * fallen,
          0,
          0.48 + 0.03 * lift + 0.02 * breath,
        )
        elbow.rotation.set(
          1.46 + 0.09 * step - 1.26 * lift - 1.06 * fallen,
          0,
          0.49 - 0.32 * lift - 0.27 * fallen,
        )
      } else {
        shoulder.rotation.set(
          -0.11 + 0.44 * step - 0.31 * lift + 0.99 * fallen,
          0,
          -0.29 - 0.49 * lift - 0.025 * breath,
        )
        elbow.rotation.set(0.26 + 0.17 * lift + 0.15 * fallen, 0, -0.075)
      }
    }
    // Counter-rotate the grip so the staff can arc independently of the elbow.
    const right = limbs[1]
    orientation
      .copy(spine.quaternion)
      .multiply(right.shoulder.quaternion)
      .multiply(right.elbow.quaternion)
    aim.set(
      -0.068 + 0.041 * step - 0.76 * lift - 1.56 * fallen,
      0.04 + 0.39 * lift,
      -0.123 - 0.018 * breath + 0.15 * lift + 0.12 * fallen,
      "XZY",
    )
    grip.quaternion.setFromEuler(aim).premultiply(orientation.invert())
    jewel.position.y = 75 + 0.62 * Math.sin(time * 3.2)
    material.uniforms.magic.value = light
    jewel.getWorldPosition(material.uniforms.ruby.value)
    flutter(time, stride, lift, fallen)
  }
  animate(0, 0, false, 0, 0, 0, 0)
  return { root, jewel, animate }
}
