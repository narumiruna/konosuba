import { glint, gold, grid, ink, Part, plum, tau, wine, type XYZ } from "../model"
import { face } from "./face"

const hair = 0x39212d

// Curved, tapered locks. The two ridges give each lock its own strip of light.
function locks(p: Part) {
  const strand = (c: number, a: XYZ, b: XYZ, d: XYZ, w: number, angle = 0) => {
    const lock = grid(9, 9, (u, t) => {
      const radius = w * (0.56 + 0.92 * Math.sin(Math.PI * t)) * (1 - t ** 1.44) + 0.026
      const x = radius * Math.cos(u * tau)
      const z = 0.43 * radius * Math.sin(u * tau)
      const axis = (i: number) => a[i] * (1 - t) ** 2 + 2 * t * (1 - t) * b[i] + d[i] * t * t
      return [
        axis(0) + x * Math.cos(angle) + z * Math.sin(angle),
        axis(1),
        axis(2) - x * Math.sin(angle) + z * Math.cos(angle),
      ]
    })
    p.add(lock, c)
    const color = lock.getAttribute("color")
    const pos = lock.getAttribute("position")
    for (let i = 0; i < pos.count; i++) {
      const light = 1 - 0.08 * Math.max(0, pos.getY(i) - 17)
      color.setXYZ(i, light * color.getX(i), light * color.getY(i), light * color.getZ(i))
    }
  }
  p.add(
    grid(42, 10, (u, t) => {
      const a = (u - 0.5) * 4.75
      const h = 3 + 12 * Math.max(0, -Math.cos(a))
      const r = 13.52 + 1.31 * Math.sin(t * 4) - 2 * t
      return [Math.sin(a) * r, h + (24 - h) * t, Math.cos(a) * r + 1]
    }),
    hair,
  )
  p.oval(hair, [0, 19, 1], [13.46, 10.1, 13])
  for (let j = 0; j < 2; j++)
    for (let i = -9; i <= 9; i++) {
      const a = i * 0.239 + 0.105 * j
      const r = 13.6 + j * 1.01
      const x = Math.sin(a)
      const z = Math.cos(a)
      const wind = 3.9 + 2.1 * Math.sin(2.29 * i + j)
      const y = -2.1 + 2.18 * Math.cos(i * 4) + j * 2.61 + (i % 3) + 1.94 * Math.sin(i)
      strand(
        [0x412432, 0x4a2931, 0x35202b, 0x482832][(i + 10 + j) % 4],
        [10 * x, 25, 10 * z + 1],
        [r * x * 1.15, 10, r * z * 1.13 + 0.66],
        [x * (r - 0.6) - wind, y, z * (r - 1.5) + 3.1],
        j ? 2.4 : 3.1,
        a,
      )
    }
  for (const s of [-1, 1]) {
    strand(0x472531, [s * 9, 21, -7], [s * 15, 3, -11], [s * 6.65, 5.09, -10.6], 2.8, s * -0.54)
    strand(
      0x492833,
      [s * 8.3, 22, -7.6],
      [s * 14.4, 3, -11],
      [s * 10.63, -6, -12.4],
      2.5,
      s * -0.68,
    )
    strand(
      hair,
      [s * 11.58, 9, -8.88],
      [s * 10.3, -3, -14],
      [s * 14.15 - 3.8, -14.86, -16],
      1.56,
      s * -0.68,
    )
    strand(hair, [s * 11.48, 19, -7], [s * 16, 4, -6], [s * 17.4 - 2.8, -1.2, 2], 2.7, s * -0.92)
  }
  for (const [x, tip, y, w] of [
    [-9, -8.6, 9.7, 2.72],
    [-6.6, -4.32, 13.43, 3.04],
    [-3.5, 0.36, 11.82, 2.61],
    [-0.15, 2.35, 14.32, 2.85],
    [3.32, 6.84, 14.7, 2.94],
    [6.8, 9.64, 10.19, 2.51],
    [9.24, 9.7, 7.5, 1.63],
    [-5.25, -3.25, 13.5, 0.73],
    [1.44, 4.41, 14.92, 0.69],
    [7.75, 8.39, 11.96, 0.92],
  ]) {
    const fine = w < 1
    strand(
      fine ? 0x552e38 : 0x452632,
      [x * 0.72, 25.6 - 0.11 * Math.abs(x), -9.5],
      [x - 1.02, 18.6, (fine ? -18.7 : -17) + 0.046 * x * x],
      [tip, y, -13.66 + 0.043 * tip * tip],
      w,
      -x * 0.075,
    )
  }
}

function hat(p: Part) {
  const trim = 0.941
  const brim = (u: number, t: number): XYZ => {
    const a = tau * u
    const x = Math.sin(a)
    const z = Math.cos(a)
    // The crown meets the brim at t = 0. Continue the same surface inwards into the hair.
    if (t < 0) {
      const radius = 20.5 + 34 * t
      return [radius * x, 24.4 - (29 + 12 * x * x) * t * t, radius * z]
    }
    const edge = 45.4 + 1.44 * Math.sin(3 * a + 0.55)
    const slope = -4.16 - 4.55 * z + 2.88 * x
    const fold = 2.53 * Math.cos(3 * a + 0.83) + 1.2 * Math.sin(5 * a)
    return [
      x * (20.5 + (edge - 20.5) * t),
      24.4 + t * t * ((2 - t) * slope + fold - 1.52 * x * x),
      z * (20.5 + (0.89 * edge - 20.5) * t),
    ]
  }
  // The underside sits below the crown seam and meets the piping at the edge.
  p.add(
    grid(88, 9, (u, t) => brim(u, trim * t)),
    plum,
  )
  p.add(
    grid(88, 12, (u, t) => {
      const v = (4 * t - 1) / 3
      const [x, y, z] = brim(u, trim * v)
      return [x, y - 0.62 * (1 - v * v), z]
    }),
    plum,
  )
  p.add(
    grid(88, 2, (u, t) => brim(u, trim + (1 - trim) * t)),
    gold,
  )
  p.ring(glint, (u) => brim(u, 1), 0.55, 72)
  p.ring(0x8c4535, (u) => brim(u, trim), 0.23, 72)
  // Sections turn sideways over the fold, continuing to the drooping point.
  const sections = [
    [0, 25, 20.13, 0],
    [0.17, 27.6, 18.6, 0],
    [0.7, 35, 15.48, 0],
    [0.85, 37, 15.8, 0],
    [0.54, 38.3, 16.1, 0],
    [-0.08, 43.5, 14.1, 0.05],
    [-0.2, 48.8, 12.9, 0.13],
    [-1.7, 51, 12.9, 0.26],
    [-2.1, 54, 12.17, 0.46],
    [-4.23, 55.85, 11.06, 0.66],
    [-7.9, 56.45, 9.57, 1.13],
    [-11.7, 55.91, 8.12, 1.53],
    [-14.6, 55, 7.34, 1.99],
    [-18.7, 51.46, 5.7, 2.18],
    [-22.6, 49.56, 5.13, 2.01],
    [-26.77, 49.01, 4.21, 1.82],
    [-29, 47.42, 3.56, 2.21],
    [-34.7, 39.13, 0.68, 2.65],
    [-35.45, 37.48, 0, 2.65],
  ]
  p.add(
    grid(44, sections.length, (u, t) => {
      if (t === 0) return brim(u, 0)
      const [x, y, r, tilt] = sections[Math.round(t * sections.length) - 1]
      const a = tau * u
      const f =
        r *
        (1 +
          0.062 * Math.sin(5 * a + 4 * t) * Math.sin(Math.PI * t) +
          0.04 * Math.sin(3 * a + 9 * t))
      return [
        x + Math.sin(a) * f * Math.cos(tilt),
        y + Math.sin(a) * f * Math.sin(tilt),
        Math.cos(a) * f + 3 * t,
      ]
    }),
    plum,
  )
  const band = (u: number, t: number): XYZ => {
    const a = tau * u
    const r = 21.29 - 3.83 * t
    return [
      0.46 * t + r * Math.sin(a),
      26.32 + 9.25 * t + 0.8 * Math.sin(a - 0.53),
      r * Math.cos(a) + 0.65,
    ]
  }
  p.add(grid(72, 4, band), gold)
  for (const t of [0, 1]) {
    p.ring(0x9a202a, (u) => band(u, t), 0.85)
  }
  for (let i = 0; i < 22; i++) {
    const a = band(i / 22, i % 2)
    const b = band((i + 1) / 22, 1 - (i % 2))
    p.rod(wine, a, b, 0.87)
    p.rod(0xcf3734, [a[0] * 1.023, a[1], a[2] * 1.023], [b[0] * 1.023, b[1], b[2] * 1.023], 0.63)
  }
  for (const a of [2.45, -2.43]) {
    const point = (x: number, y: number, r: number): XYZ => [
      0.54 + Math.sin(a) * (r - 0.29 * y) + x * Math.cos(a),
      43.99 + y,
      1 + Math.cos(a) * (r - 0.29 * y) - x * Math.sin(a),
    ]
    p.rod(ink, point(0, 0, 11.1), point(0, 0, 15.7), 5.8, 5.9, 28)
    p.rod(0xb13834, point(0, 0, 15.6), point(0, 0, 16.72), 5.53, 5.36, 28)
    p.rod(wine, point(0, 0, 16.73), point(0, 0, 16.94), 4.55, 4.51, 28)
    for (const s of [-1, 1])
      p.rod(glint, point(3.17, s * 3.15, 17.03), point(-3.17, -s * 3.15, 17.03), 0.5)
  }
  // Ribbon tails at the ears follow the sweep of the hair.
  for (const s of [-1, 1]) {
    p.oval(gold, [s * 15.23, 16.18, 1.77], [1.68, 5.1, 1.71], s * 0.29)
    p.add(
      grid(3, 15, (u, t) => [
        s * (14.6 + 2.1 * t + 0.98 * Math.sin(t * 6)) - t * t * 9.3,
        19 - 9.43 * t - 4.34 * Math.sin(t * 3.31) + u * 2.39,
        2 + 21.48 * t + 2 * Math.sin(t * 8) + u * 1.47,
      ]),
      gold,
    )
  }
  const [tipX, tipY] = sections[sections.length - 1]
  p.rod(gold, [tipX + 1, tipY + 1.5, 3], [tipX - 0.5, tipY - 1, 3], 1.35, 1.24)
  for (let i = 0; i < 5; i++) {
    const side = i - 2
    p.loft(
      [0xff7924, 0xffb52a, 0xffd554, 0xff9a22, 0xffbc38][i],
      [
        [tipX - 5.1 + side * 1.61, tipY - 13.7 + Math.abs(side) * 1.63, 3 + side * 1.15, 0.05],
        [tipX - 4.5 + side * 1.3, tipY - 8.3, 3 + side, 2.35, 1.48],
        [tipX - 3.1 + side * 0.87, tipY - 3.8, 3 + side * 0.7, 2.1, 1.67],
        [tipX - 0.3, tipY - 0.73, 3, 0.75],
      ],
      10,
    )
  }
}

export function head() {
  const p = new Part()
  face(p)
  locks(p)
  hat(p)
  return p
}
