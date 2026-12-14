import { glint, gold, grid, ink, Part, plum, skin, tau, wine, type XYZ } from "../model"

const hair = 0x39212d
const line = 0x1f1321

function face(p: Part) {
  p.loft(
    skin,
    [
      [0, 0.3, -6, 0.25, 0.3],
      [0, 1, -5, 3.4, 3.4],
      [0, 3, -4, 6.3, 6],
      [0, 6, -2, 9.15, 9],
      [0, 8.5, -1, 10.5, 10.65],
      [0, 12, -0.7, 11.25, 11.2],
      [0, 16, -0.35, 11.6, 11.65],
      [0, 21, 0, 11.1, 11.3],
      [0, 25, 0, 8, 8],
      [0, 27, 0, 0.1],
    ],
    48,
  )
  for (const s of [-1, 1]) {
    p.oval(skin, [s * 11, 9.3, -0.7], [1.72, 3, 1.7], -0.26 * s)
    p.oval(0xd67a66, [s * 11.4, 9.5, -1.65], [0.92, 1.84, 0.76], -0.22 * s)
  }
  const eye = (x: number, y: number, depth = 0): XYZ => [
    x,
    y,
    -12.16 + 0.049 * x * x + 0.022 * (y - 13) ** 2 - depth,
  ]
  p.add(
    grid(22, 6, (u, v) =>
      eye(
        1.72 + 6.59 * u,
        10.4 + 0.44 * u + (3.15 * v - 1.27) * Math.sin(Math.PI * u) ** 0.55,
        0.16,
      ),
    ),
    0xfff8f0,
  )
  function disc(x: number, y: number, w: number, h: number, z: number, color: number) {
    p.add(
      grid(24, 3, (u, t) =>
        eye(x + Math.sin(tau * u) * w * t, y + Math.cos(tau * u) * h * t, z + 0.03 * (1 - t)),
      ),
      color,
    )
  }
  disc(4.7, 11.05, 1.78, 2.01, 0.26, line)
  disc(4.7, 11, 1.51, 1.78, 0.31, 0x942134)
  disc(4.7, 10.45, 1.31, 1.13, 0.36, 0xf04836)
  disc(4.7, 11.22, 0.87, 1.38, 0.41, 0x280e22)
  disc(5.34, 11.8, 0.53, 0.57, 0.46, 0xffffff)
  disc(3.92, 10.03, 0.24, 0.28, 0.47, glint)
  p.cord(
    line,
    [
      eye(1.56, 11.26, 0.45),
      eye(3.38, 12.52, 0.49),
      eye(6.08, 12.95, 0.5),
      eye(7.8, 12.4, 0.51),
      eye(8.56, 11.28, 0.49),
    ],
    0.31,
  )
  for (const k of [0, 0.58])
    p.rod(line, eye(7.3, 12.46 - k, 0.54), eye(9.15, 13.21 - 1.4 * k, 0.55), 0.47, 0.025)
  p.cord(line, [eye(5.68, 9.48, 0.36), eye(7, 9.83, 0.32), eye(7.78, 10.3, 0.33)], 0.095)
  p.cord(hair, [eye(1.59, 14.49, 0.3), eye(4.6, 15.35, 0.44), eye(7.8, 15.56, 0.37)], 0.24)
  for (const x of [6.6, 7.35, 8.1])
    p.rod(0xe28a7a, eye(x, 8, 0.26), eye(x + 0.35, 8.71, 0.28), 0.07)
  p.loft(
    skin,
    [
      [0, 6.7, -10.96, 0.25, 0.19],
      [0, 7.49, -11.3, 0.56, 1.08],
      [0, 10, -11.16, 0.3, 0.48],
    ],
    10,
  )
  p.cord(
    0x8d4b4c,
    [
      [-1.62, 4.48, -10.63],
      [0.08, 4.21, -10.66],
      [1.83, 4.69, -10.7],
    ],
    0.123,
  )
  p.cord(
    ink,
    [eye(-8, 10.9, 0.12), eye(-4.8, 12.48, 0.19), eye(0.5, 15.5, 0.32), eye(7, 19, 0.57)],
    0.32,
  )
  p.cord(ink, [eye(-6.1, 10, 0.17), [-10.3, 9.7, -6], [-11.8, 10, -1]], 0.32)
  disc(-4.96, 11.12, 4.13, 4.14, 0.55, ink)
  disc(-4.96, 11.12, 3.93, 3.93, 0.67, gold)
  disc(-4.96, 11.12, 3.55, 3.56, 0.79, wine)
  for (const s of [-1, 1])
    p.cord(
      glint,
      [eye(-7.11, 11.12 + 2.15 * s, 1), eye(-5, 11.12, 1.08), eye(-2.89, 11.12 - 2.15 * s, 1)],
      0.37,
    )
}

// Curved, tapered locks. The two ridges give each lock its own strip of light.
function locks(p: Part) {
  const strand = (c: number, a: XYZ, b: XYZ, d: XYZ, w: number, angle = 0) => {
    p.add(
      grid(9, 9, (u, t) => {
        const radius = w * (0.56 + 0.92 * Math.sin(Math.PI * t)) * (1 - t ** 1.44) + 0.026
        const x = radius * Math.cos(u * tau)
        const z = 0.43 * radius * Math.sin(u * tau)
        const axis = (i: number) => a[i] * (1 - t) ** 2 + 2 * t * (1 - t) * b[i] + d[i] * t * t
        return [
          axis(0) + x * Math.cos(angle) + z * Math.sin(angle),
          axis(1),
          axis(2) - x * Math.sin(angle) + z * Math.cos(angle),
        ]
      }),
      c,
    )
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
    [-9, -8, 9, 3],
    [-6, -3.71, 13.02, 3.7],
    [-3, 0.42, 11.48, 2.9],
    [0.8, 2.43, 14.15, 2.99],
    [3, 6.8, 14.5, 3.1],
    [6.5, 9.55, 10.19, 2.63],
    [9.23, 9.28, 7.4, 1.7],
  ]) {
    strand(
      0x452632,
      [x * 0.75, 25, -9.5],
      [x - 1.02, 19, -17 + 0.046 * x * x],
      [tip, y, -13.66 + 0.043 * tip * tip],
      w,
      -x * 0.075,
    )
  }
}

function hat(p: Part) {
  const brim = (u: number, t: number): XYZ => {
    const a = tau * u
    const x = Math.sin(a)
    const z = Math.cos(a)
    const r = 17 + t * (28.4 + 1.44 * Math.sin(3 * a + 0.55))
    return [
      r * x,
      24.4 +
        t * (-4.16 - 4.55 * z + 2.88 * x) +
        t * t * (2.53 * Math.cos(3 * a + 0.83) + 1.2 * Math.sin(5 * a)),
      r * z * 0.89,
    ]
  }
  p.add(
    grid(88, 12, (u, t) => brim(u, 0.941 * t)),
    plum,
  )
  p.loft(
    ink,
    [
      [0, 22.46, 0, 10],
      [0, 23, 0, 19, 17.5],
      [0, 24.65, 0, 20.04, 18.2],
    ],
    64,
  )
  p.add(
    grid(88, 2, (u, t) => brim(u, 0.941 + 0.06 * t)),
    gold,
  )
  p.ring(glint, (u) => brim(u, 1), 0.55, 72)
  p.ring(0x8c4535, (u) => brim(u, 0.939), 0.23, 72)
  // Sections turn sideways over the fold, continuing to the drooping point.
  const sections = [
    [0, 23.31, 20.5, 0],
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
    [-22.6, 49.84, 5.13, 2.01],
    [-26.77, 49.65, 4.21, 1.82],
    [-29, 48.4, 3.56, 2.21],
    [-34.7, 39.72, 0.68, 2.65],
    [-35.45, 38.98, 0, 2.65],
  ]
  p.add(
    grid(44, sections.length - 1, (u, t) => {
      const [x, y, r, tilt] = sections[Math.round(t * (sections.length - 1))]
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
      26.07 + 9.5 * t + 0.8 * Math.sin(a - 0.53),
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
  for (const a of [-0.7, 0.67, 2.45, -2.43]) {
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
  p.rod(gold, [-34.41, 40.52, 3], [-35.95, 38.05, 3], 1.35, 1.24)
  for (let i = 0; i < 5; i++) {
    const side = i - 2
    p.loft(
      [0xff7924, 0xffb52a, 0xffd554, 0xff9a22, 0xffbc38][i],
      [
        [-43 + side * 1.61, 26.31 + Math.abs(side) * 1.63, 3 + side * 1.15, 0.05],
        [-41 + side * 1.3, 31, 3 + side, 2.35, 1.48],
        [-39.37 + side * 0.87, 35.4, 3 + side * 0.7, 2.1, 1.67],
        [-35.75, 38.25, 3, 0.75],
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
