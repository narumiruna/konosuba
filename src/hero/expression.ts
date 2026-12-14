import * as T from "three"
import { grid, Part, type Surface, tau } from "../model"
import { onFace } from "./face"

const lash = 0x271324
const { lerp, smoothstep, clamp } = T.MathUtils

export type Speech = "chant" | "shout" | "silent"

function mouthOpening(time: number, speech: Speech) {
  if (speech === "shout") return 0.93 + 0.07 * Math.sin(time * 11)
  if (speech === "chant") return 0.24 + 0.16 * Math.sin(time * 17) + 0.08 * Math.sin(time * 8)
  return 0
}

export function expression(parent: T.Object3D, material: T.Material) {
  const part = new Part()
  const layers: { cols: number; rows: number; point: Surface }[] = []
  let blink = 0
  let focus = 0
  let open = 0

  function layer(color: number, cols: number, rows: number, point: Surface) {
    layers.push({ cols, rows, point })
    const geometry = grid(cols, rows, point)
    part.add(geometry, color)
    return geometry.getAttribute("color")
  }

  // Clip every layer of the iris to the lids, rather than scaling the pupil during a blink.
  function lids(u: number) {
    const arc = Math.sin(Math.PI * u) ** 0.68
    const base = 10.12 + 1.15 * u
    const lower = base - 1.82 * arc
    const upper = base + (2.21 - focus * (1.34 - u)) * arc
    const closed = base - 1.07 * arc
    return [lerp(lower, closed, blink), lerp(upper, closed, blink)]
  }
  const eyeX = (u: number) => 1.5 + 6.95 * u
  const columns = 36
  const white = layer(0xfffafa, columns, 5, (u, v) => {
    const [bottom, top] = lids(u)
    return onFace(eyeX(u), lerp(bottom, top, v), 0.12)
  })
  for (let i = 0; i < white.count; i++) {
    const row = Math.floor(i / (columns + 1))
    if (row === 5) white.setXYZ(i, 0.72, 0.59, 0.68)
    if (row === 4) white.setXYZ(i, 0.89, 0.8, 0.87)
  }
  function iris(x: number, y: number, w: number, h: number, z: number, color: number) {
    const small = w < 0.7
    const sides = small ? 14 : 32
    const rings = small ? 2 : 4
    const dye = layer(color, sides, rings, (u, t) => {
      const px = x + Math.sin(tau * u) * w * t
      const [bottom, top] = lids((px - 1.5) / 6.95)
      return onFace(px, clamp(y + Math.cos(tau * u) * h * t, bottom, top), z)
    })
    if (!small) {
      for (let i = 0; i < dye.count; i++) {
        const radius = Math.floor(i / (sides + 1)) / rings
        const angle = (tau * (i % (sides + 1))) / sides
        const shade = 1 - 0.19 * radius ** 2 - 0.24 * radius * Math.cos(angle)
        dye.setXYZ(i, dye.getX(i) * shade, dye.getY(i) * shade, dye.getZ(i))
      }
    }
  }
  iris(4.69, 11.09, 2.04, 2.38, 0.2, lash)
  iris(4.69, 11.02, 1.79, 2.06, 0.26, 0x941d40)
  iris(4.69, 10.43, 1.61, 1.4, 0.31, 0xdb2947)
  iris(4.69, 9.92, 1.34, 0.83, 0.36, 0xff5949)
  iris(4.69, 11.49, 0.99, 1.5, 0.41, 0x310f28)
  iris(4.67, 9.53, 0.62, 0.21, 0.43, 0xffcd79)
  iris(3.72, 9.73, 0.16, 0.19, 0.43, 0xff9361)
  iris(5.48, 11.69, 0.66, 0.55, 0.47, 0xffffff)
  iris(3.56, 10.5, 0.26, 0.28, 0.46, 0xfff6db)
  iris(5.94, 10.91, 0.14, 0.14, 0.49, 0xffffff)

  layer(lash, columns, 2, (u, v) => {
    const [, top] = lids(u)
    const width = 0.14 + 0.71 * Math.sin(2.58 * u)
    return onFace(eyeX(u), top + width * (v - 0.34), 0.56)
  })
  for (const n of [0, 1]) {
    layer(lash, 10, 2, (u, v) => {
      const [, top] = lids(0.84 + n * 0.085)
      return onFace(
        7.32 + 0.52 * n + u * 1.6,
        top + (0.97 - n * 0.27) * u * u + (v - 0.5) * (1 - u),
        0.57,
      )
    })
  }
  layer(0x683643, 20, 1, (u, v) => {
    const t = 0.44 + u * 0.54
    return onFace(eyeX(t), lids(t)[0] + (v - 0.5) * 0.21 * Math.sin(Math.PI * u), 0.54)
  })
  layer(0xaf6260, 20, 1, (u, v) => {
    const t = 0.12 + 0.72 * u
    return onFace(eyeX(t), lids(t)[1] + 0.88 + v * 0.11 * Math.sin(Math.PI * u), 0.13)
  })
  layer(0x472133, 24, 2, (u, v) => {
    const y = 14 + 0.59 * u + 0.69 * Math.sin(Math.PI * u) - (1 - u) * 1.36 * focus
    return onFace(1.46 + 6.64 * u, y + v * (0.32 + 0.32 * Math.sin(4 * u)) * (1 - u * u), 0.2)
  })

  const lipStart = layers.length
  // The teeth and tongue meet at the smile line when the mouth closes.
  for (const [color, from, to, arch] of [
    [0x702433, 0, 1, 0],
    [0xf67a7a, 0.075, 0.55, 0.31],
    [0xfff4e4, 0.77, 0.96, 0],
  ]) {
    layer(color, 28, 4, (u, v) => {
      const x = 2 * u - 1
      const shape = Math.sqrt(1 - x * x)
      const smile = 4.28 + (0.54 * x * x - 0.14 * x) * (1 - focus)
      const lip = from === 0 ? 0.26 * v : 0.13
      const y = smile + shape * (lip + 3.6 * open * (lerp(from, to - arch * x * x, v) - 0.58))
      return onFace(x * (2.04 + 0.8 * open), y, from ? 0.24 : 0.13)
    })
  }

  const mesh = part.finish(parent, material)
  mesh.geometry.boundingSphere = new T.Sphere(new T.Vector3(4, 9, -10), 10)
  const pos = mesh.geometry.getAttribute("position")
  for (const attr of [pos, mesh.geometry.getAttribute("normal")]) {
    if (attr instanceof T.BufferAttribute) attr.setUsage(T.DynamicDrawUsage)
  }
  return (time: number, raise: number, fallen: number, speech: Speech) => {
    const beat = Math.abs((time % 4.35) - 3.23)
    const close = Math.max(fallen, (1 - smoothstep(beat, 0.02, 0.115)) * (1 - raise))
    const brow = Math.max(raise, fallen * 0.85)
    const mouth = Math.max(mouthOpening(time, speech), fallen * 0.1)
    const moveEyes = close !== blink || brow !== focus
    if (!moveEyes && mouth === open) return
    blink = close
    focus = brow
    open = mouth
    let i = 0
    for (const [index, { cols, rows, point }] of layers.entries()) {
      if (index < lipStart && !moveEyes) {
        i += (cols + 1) * (rows + 1)
        continue
      }
      for (let row = 0; row <= rows; row++)
        for (let col = 0; col <= cols; col++) pos.setXYZ(i++, ...point(col / cols, row / rows))
    }
    pos.needsUpdate = true
    mesh.geometry.computeVertexNormals()
  }
}
