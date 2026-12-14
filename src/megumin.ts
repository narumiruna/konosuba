import * as T from "three"
import { cloak } from "./hero/cloak"
import { expression, type Speech } from "./hero/expression"
import { head } from "./hero/head"
import { staff } from "./hero/staff"
import { arm, bodice, leg, skirt } from "./hero/tailoring"
import { celMaterial } from "./model"

// One stride from planted foot to push-off, heel recovery, knee drive and landing.
// Each pose gives the ankle's forward/back offset and lift (cm), then boot pitch (radians).
const runCycle = new T.CatmullRomCurve3(
  [
    [0, 0, 0],
    [22, 0.8, -0.05],
    [43, 11, -0.74],
    [52, 30, -1.06],
    [50, 46, -1.32],
    [32, 50, -1.25],
    [9, 35, -1],
    [-11, 17, -0.68],
    [-28, 15, -0.32],
    [-42, 17, -0.07],
    [-39, 7.5, 0.12],
    [-22, 0.4, 0.05],
  ].map(([z, lift, pitch]) => new T.Vector3(z, lift, pitch)),
  true,
  "catmullrom",
)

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
  const express = expression(neck, material)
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
  const foot = new T.Vector3()
  let walk = 0
  let run = 0
  let phase = 0
  function animate(
    time: number,
    dt: number,
    gait: "idle" | "walk" | "run",
    angle: number,
    raise: number,
    light: number,
    fallen = 0,
    jump = 0,
    speech: Speech = "silent",
  ) {
    const delta = angle - root.rotation.y
    root.rotation.y += Math.atan2(Math.sin(delta), Math.cos(delta)) * (1 - Math.exp(-12 * dt))
    walk = T.MathUtils.damp(walk, gait === "idle" ? 0 : 1, 12, dt)
    run = T.MathUtils.damp(run, gait === "run" ? 1 : 0, 12, dt)
    phase += dt * (8.6 + 4.7 * run) * walk
    const stride = walk * (1 - fallen) * (1 - jump)
    const cycle = Math.sin(phase)
    const step = cycle * stride
    const sprint = run * stride
    const swing = Math.sin(phase + 0.18) * sprint
    const breath = Math.sin(time * 2.25)
    const lift = raise * (1 - fallen)
    const standing = 89.35 - 3.6 * step * step - stride - 43.5 * fallen
    const height = T.MathUtils.lerp(standing, 77 + 12 * cycle * cycle, sprint)
    hips.position.y = height * 0.01
    hips.rotation.y = 0.12 * swing
    const lean = -0.09 * stride - 0.4 * sprint - 0.1 * jump + 0.06 * lift - 0.84 * fallen
    spine.rotation.set(
      lean,
      -0.085 * step - 0.24 * swing + 0.08 * lift,
      0.012 * breath + 0.055 * swing - 0.085 * lift - 0.09 * fallen,
    )
    spine.scale.y = 1 + 0.006 * breath
    neck.rotation.set(
      0.035 + 0.017 * breath + 0.28 * sprint + 0.065 * lift - 0.32 * fallen,
      -0.095 + 0.065 * step + 0.12 * swing + 0.037 * Math.sin(time * 1.3),
      -0.045 + 0.04 * lift,
    )
    express(time, lift, fallen, speech)
    const flight = cycle * cycle * sprint
    dress.rotation.x = 0.03 + 0.07 * stride + 0.29 * sprint - 0.18 * flight + 0.47 * fallen
    dress.scale.z = 1 + 0.27 * sprint + 0.13 * flight
    for (const { s, hip, knee, ankle, shoulder, elbow } of limbs) {
      const t = phase / (2 * Math.PI) + (s > 0 ? 0.5 : 0)
      const { x: runZ, y: runLift, z: runPitch } = runCycle.getPoint(t % 1, foot)
      const toe = 8 * stride * (1 - run) * Math.max(0, s * Math.cos(phase)) + (13 + 6 * s) * jump
      const reach = 4.8 * (1 - stride) + 20 * (1 - run) * step + 12 * jump
      const z = -s * reach * (1 - fallen) + 29 * fallen + runZ * sprint
      // Solve the two equal leg segments for the blended ankle target.
      const drop = height - 10 - toe - runLift * sprint - 8 * fallen - 12 * fallen * (1 - fallen)
      const bend = Math.acos(Math.min(1, Math.hypot(drop, z) / 80))
      const thigh = Math.atan2(-z, drop) + bend
      hip.rotation.set(thigh, 0, s * (0.09 - 0.055 * stride), "ZXY")
      knee.rotation.x = -2 * bend
      ankle.rotation.set(
        -thigh + 2 * bend - (0.12 * toe) / 8 + runPitch * sprint - 1.16 * fallen,
        -s * 0.13,
        -hip.rotation.z,
      )
      if (s > 0) {
        shoulder.rotation.set(
          -0.12 - 0.17 * step - 0.37 * swing + 1.31 * lift + 0.94 * fallen,
          0,
          0.48 + 0.03 * lift + 0.02 * breath,
        )
        elbow.rotation.set(
          1.46 + 0.09 * step + 0.22 * sprint - 1.26 * lift - 1.06 * fallen,
          0,
          0.49 - 0.32 * lift - 0.27 * fallen,
        )
      } else {
        shoulder.rotation.set(
          -0.11 + 0.44 * step + 0.53 * swing - 0.31 * lift + 0.99 * fallen,
          0,
          -0.29 - 0.18 * sprint - 0.49 * lift - 0.025 * breath - 0.5 * jump,
        )
        elbow.rotation.set(
          0.26 + 1.16 * sprint + 0.24 * swing + 0.17 * lift + 0.15 * fallen,
          0,
          -0.075,
        )
      }
    }
    // Counter-rotate the grip so the staff can arc independently of the elbow.
    const right = limbs[1]
    orientation
      .copy(spine.quaternion)
      .multiply(right.shoulder.quaternion)
      .multiply(right.elbow.quaternion)
    aim.set(
      -0.068 + 0.041 * step - 0.94 * sprint + 0.11 * swing - 0.76 * lift - 1.56 * fallen,
      0.04 + 0.39 * lift,
      -0.123 - 0.22 * sprint - 0.018 * breath + 0.15 * lift + 0.12 * fallen,
      "XZY",
    )
    grip.quaternion.setFromEuler(aim).premultiply(orientation.invert())
    jewel.position.y = 75 + 0.62 * Math.sin(time * 3.2)
    material.uniforms.magic.value = light
    jewel.getWorldPosition(material.uniforms.ruby.value)
    const wind = Math.max(walk * (0.38 + 0.62 * run), 0.56 * jump, 0.68 * lift)
    flutter(time, dt, wind, fallen)
  }
  animate(0, 0, "idle", 0, 0, 0, 0)
  return { root, jewel, animate }
}
