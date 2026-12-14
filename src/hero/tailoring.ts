import { BoxGeometry } from "three"
import {
  crimson,
  glint,
  gold,
  grid,
  ink,
  leather,
  Part,
  plum,
  skin,
  tau,
  wine,
  type XYZ,
} from "../model"

function buckle(p: Part, y: number, z: number, w: number, h: number, b: number) {
  for (const s of [-1, 1]) {
    p.add(new BoxGeometry(w, b, b).translate(0, y + (s * (h - b)) / 2, z), 0xffe7cd, 1)
    p.add(new BoxGeometry(b, h, b).translate(((w - b) / 2) * s, y, z), 0xdecaca, 1)
  }
  p.rod(0xffe7cd, [w / 2, y, z - 0.5 * b], [0, y, z - 0.6 * b], b * 0.38)
}

export function bodice() {
  const p = new Part()
  p.loft(skin, [
    [0, 33, -1, 12, 10],
    [0, 40, -1, 14, 9],
    [0, 43, 0, 11, 7],
    [0, 46, 0, 5.04],
    [0, 55, 0, 4.5],
  ])
  p.rod(leather, [0, 46.2, 0], [0, 49.17, 0], 5.53, 5.39)
  buckle(p, 47.63, -5.46, 4, 3.4, 0.46)
  const rings = [
    [0, -1, 15.8, 11.8],
    [4, 0, 15.77, 11.34],
    [12, 0, 12.13, 9.78],
    [15, -0.2, 13.44, 10.84],
    [16, 0, 12, 10.4],
    [20, 0, 12.65, 10.1],
    [27, -1.14, 14.49, 10.8],
    [32, -1.41, 15.45, 11.51],
    [37, -0.92, 15.89, 10.6],
    [40, 0, 16.03, 8.99],
  ]
  p.add(
    grid(48, rings.length - 1, (u, t) => {
      const [y, z, w, d] = rings[Math.round(t * (rings.length - 1))]
      const a = tau * u
      const fold = Math.sin(9 * a - 3 * t) * 0.52 + 0.36 * Math.sin(a * 6 + 6 * t)
      return [
        (w + fold) * Math.sin(a),
        y + 1.25 * Math.sin(a + 10 * t) * Math.sin(t * Math.PI),
        (d + fold) * Math.cos(a) + z,
      ]
    }),
    crimson,
  )
  for (const s of [-1, 1]) {
    p.cord(
      gold,
      [
        [s * 15.7, 40, -2],
        [s * 11, 40.1, -7.68],
        [s * 3.26, 39.17, -10.41],
        [0, 36.1, -11.98],
      ],
      1.3,
    )
    for (let j = 0; j < 3; j++) {
      const y = 35 - 3.08 * j
      p.rod(leather, [s * 2.08, y, -13.22], [-s * 2.08, y - 3.4, -13.28 + j * 0.4], 0.42)
      p.oval(gold, [s * 2, y, -13.22], [0.5, 0.51, 0.29])
    }
  }
  p.loft(leather, [
    [0, 5, 0, 16.3, 12.64],
    [0, 6, 0, 16.5, 12.74],
    [0, 13, 0, 14.29, 11.46],
    [0, 13.9, 0, 14, 11.37],
  ])
  for (const [y, w, d] of [
    [5.6, 16.42, 12.72],
    [13.19, 14.42, 11.54],
  ])
    p.ring(0x69404a, (u) => [w * Math.sin(tau * u), y, d * Math.cos(tau * u)], 0.25)
  buckle(p, 9.36, -12.79, 11.27, 9.69, 1.24)
  for (const s of [-1, 1]) {
    p.rod(ink, [s * 11, 5, -9.63], [s * 10, 13.8, -8.67], 1.24)
    p.oval(gold, [s * 11, 10, -10.1], [0.69, 0.71, 0.48])
  }
  // Standing collar, with the lower corners folded back over the cape.
  const collar = (u: number, t: number): XYZ => {
    const a = (u - 0.5) * (4.85 - 0.14 * t)
    const r = 14.2 + 5.4 * t
    return [Math.sin(a) * r, 40.77 + t * (12.48 + 1.77 * Math.cos(a)), Math.cos(a) * (r - 0.55) + 1]
  }
  p.add(
    grid(44, 5, (u, t) => collar(u, 0.8 * t)),
    plum,
  )
  p.add(
    grid(44, 2, (u, t) => collar(u, 0.8 + 0.2 * t)),
    gold,
  )
  for (const edge of [0, 1]) {
    const s = edge * 2 - 1
    p.cord(
      gold,
      [collar(edge, 1), collar(edge, 0.49), collar(edge, 0), [s * 14.53, 38.4, -8.6]],
      1.03,
    )
    p.oval(gold, [s * 14.53, 38.4, -8.6], [2, 2, 0.95])
    p.oval(wine, [s * 14.53, 38.4, -9.3], [1.43, 1.46, 0.65])
  }
  return p
}

export function skirt() {
  const p = new Part()
  const cloth = (u: number, t: number, offset = 0): XYZ => {
    const a = tau * u
    const f = t * (0.7 * Math.sin(8 * a - 1.56 * t) + 1.02 * Math.cos(5 * a - 0.76 * t))
    const w = 14.4 + 8.77 * t + 0.6 * Math.sin(Math.PI * t) + f + offset
    const d = 11.65 + 6.75 * t + f + offset
    return [
      w * Math.sin(a) - 1.06 * t * t,
      8 - 26 * t + t * t * (1.83 * Math.sin(3 * a + 1.55) + 0.84 * Math.cos(a * 5)),
      d * Math.cos(a),
    ]
  }
  p.add(grid(80, 14, cloth), crimson)
  p.add(
    grid(80, 2, (u, t) => cloth(u, 0.783 + 0.105 * t, 0.15)),
    gold,
  )
  p.ring(wine, (u) => cloth(u, 1), 0.44, 64)
  p.ring(glint, (u) => cloth(u, 0.79, 0.19), 0.26, 64)
  for (let i = 0; i < 32; i++) {
    const a = i % 2 ? 0.6 : 0.81
    const b = i % 2 ? 0.81 : 0.6
    p.add(
      grid(4, 1, (u, t) => cloth((i + u) / 32, a + (b - a) * u + t * 0.044, 0.26)),
      gold,
    )
  }
  p.oval(crimson, [0, 1, 0], [15.22, 10.17, 11.59])
  p.loft(ink, [
    [0, -9, 0, 17, 12],
    [0, 3, 0, 15, 10],
  ])
  p.oval(ink, [0, -8, 0], [17, 3, 12])
  return p
}

export function arm(s: number) {
  const upper = new Part()
  const lower = new Part()
  // Mount the capelets on the shoulder joints so sleeves stay under their hems.
  const mantle = (u: number, t: number): XYZ => {
    const a = -2.15 + u * 4.59
    const r = 7.24 + 1.91 * t
    return [
      s * (Math.cos(a) * r - 1.14),
      5.1 - 13.32 * t + 2.48 * Math.abs(Math.sin(a)) * t,
      Math.sin(a) * r + 0.44,
    ]
  }
  upper.add(grid(24, 5, mantle), plum)
  upper.add(
    grid(24, 4, (u, t) => {
      const [x, y, z] = mantle(u, 0)
      return [x * t - s * 4.61 * (1 - t), y + 1.96 * Math.sin(Math.PI * t), z * t]
    }),
    plum,
  )
  upper.add(
    grid(24, 2, (u, t) => mantle(u, 1 + t * 0.16)),
    gold,
  )
  upper.oval(crimson, [0, -1, 0], [6.39, 6.31, 6.35])
  upper.loft(crimson, [
    [0, -27, 0, 5.18],
    [0, -23, 0, 5.68],
    [0, -22, 0.5, 5.23],
    [0, -17, 0.44, 5.6],
    [0, -9, 0, 5.86],
    [0, -2, 0, 6.36],
  ])
  lower.oval(crimson, [0, 0, 0], [5.64, 5.67, 5.66])
  const cuff = (u: number, t: number): XYZ => {
    const a = tau * u
    const r =
      5.47 +
      t * t * (s > 0 ? 2.66 : 3.24) +
      0.56 * Math.sin(5 * a + 1.7 * t) * t +
      0.22 * Math.cos(3 * a + 0.7 * t)
    return [
      r * Math.sin(a),
      -t * ((s > 0 ? 16.02 : 20.12) + 1.55 * Math.cos(a)),
      r * Math.cos(a) + 2.13 * t * t,
    ]
  }
  lower.add(grid(36, 8, cuff), crimson)
  lower.add(
    grid(36, 2, (u, t) => cuff(u, 1 + 0.25 * t)),
    gold,
  )
  lower.ring(glint, (u) => cuff(u, 1.25), 0.36)
  lower.ring(wine, (u) => cuff(u, 1), 0.31)
  lower.add(
    grid(36, 2, (u, t) => {
      const [x, y, z] = cuff(u, 1.25)
      return [x * t, y + 5 * (1 - t), z * t]
    }),
    0x58182c,
  )
  lower.rod(ink, [0, -20, 0], [0, -28, 0], 3.47, 3.08)
  lower.rod(plum, [0, -25, 0], [0, -26, 0], 3.56, 3.29)
  if (s > 0) {
    lower.oval(ink, [0, -28.9, 0], [4.51, 3.79, 3.3])
  } else {
    lower.oval(ink, [0, -30, 0], [3.15, 5.26, 3.76])
    for (let i = 0; i < 4; i++)
      lower.oval(skin, [1, -34 + 0.45 * Math.abs(i - 2), -2.34 + i * 1.56], [1.74, 1.59, 0.82])
    lower.oval(ink, [1, -31, -2.4], [2.45, 2.65, 1.76])
    lower.oval(skin, [2.74, -32, -2.56], [1.3, 1.5, 1.06])
  }
  return [upper, lower]
}

export function leg(s: number) {
  const thigh = new Part()
  const calf = new Part()
  const boot = new Part()
  const cloth = s > 0 ? 0xffede4 : 0x362839
  const stocking = s > 0 ? 0xd6c5c3 : 0x4b3547
  thigh.loft(skin, [
    [0, -28, 0, 6.06, 6.48],
    [0, -14, 0, 7.15, 7.56],
    [0, -5, 0, 7.84, 8.24],
    [0, 0, 0, 7.8],
  ])
  thigh.loft(cloth, [
    [0, -40, 0, 5.09, 5.32],
    [0, -35, 0.1, 5.32, 5.67],
    [0, -29, 0, 6.12, 6.3],
    [0, -26, 0, 6.43, 6.83],
  ])
  thigh.rod(stocking, [0, -26.86, 0], [0, -25.93, 0], 6.67, 6.75, 28)
  calf.oval(cloth, [0, 0, 0], [5.15, 5.19, 5.38])
  calf.loft(cloth, [
    [0, -28, 0.24, 3.75],
    [0, -23, 0.51, 4.19],
    [0, -14, 0.71, 5.25, 5.52],
    [0, -9, 0.55, 5.21, 5.49],
    [0, -4, 0, 4.91, 5.04],
    [0, 0, 0, 5.13, 5.33],
  ])
  if (s > 0) {
    for (const [i, y, r, z] of [
      [0, -27.5, 6.62, 0],
      [1, -30.51, 6.12, 0.11],
      [2, -35, 5.66, 0.12],
      [3, -39, 5.29, 0],
      [4, -3.78, 5.11, 0.15],
      [5, -8.43, 5.46, 0.46],
      [6, -12.77, 5.51, 0.65],
      [7, -17.83, 5.03, 0.65],
    ]) {
      const piece = i < 4 ? thigh : calf
      piece.ring(
        0xa18c96,
        (u) => [
          Math.sin(tau * u) * r,
          y + (i % 3 ? 1.41 : -1.54) * Math.sin(tau * u + i * 0.23),
          z + Math.cos(tau * u) * r,
        ],
        0.137,
        24,
      )
    }
  }
  const hide = 0x98422a
  boot.loft(hide, [
    [0, -8, -4.28, 5.65, 11.69],
    [0, -5, -4.52, 5.8, 11.46],
    [0, -3, -3.4, 5.5, 10.55],
    [0, -1, -0.5, 4.96, 6.81],
    [0, 1, 0, 4.71, 5.51],
  ])
  calf.oval(hide, [0, -40, 0], [4.85, 5.13, 5.48])
  calf.loft(hide, [
    [0, -40, 0, 4.71, 5.51],
    [0, -37.75, 0.13, 5.14, 5.71],
    [0, -37, 0, 4.69, 5.38],
    [0, -31, 0, 4.94, 5.36],
    [0, -22, 0.28, 5.67, 6.61],
  ])
  boot.loft(0x42252a, [
    [0, -10, -4.48, 5.69, 11.66],
    [0, -9.37, -4.61, 5.95, 11.83],
    [0, -7.74, -4.49, 5.89, 11.85],
  ])
  boot.oval(0x3e2429, [0, -9.9, -4.59], [5.68, 0.13, 11.6])
  boot.ring(
    0xce7042,
    (u) => [Math.sin(tau * u) * 5.88, -7.6, Math.cos(tau * u) * 11.76 - 4.45],
    0.29,
  )
  calf.loft(0x682633, [
    [0, -25, 0, 5.98, 6.7],
    [0, -22, 0.26, 6.03, 6.94],
    [0, -21.45, 0.26, 4.24, 4.39],
  ])
  const top = (u: number, t: number): XYZ => {
    const a = tau * u
    const r = 6.28 + t * 1.31
    return [
      r * Math.sin(a),
      -21.5 - t * (7.68 - 4.6 * Math.max(0, s * Math.sin(a)) ** 24),
      0.35 + r * 1.09 * Math.cos(a),
    ]
  }
  calf.add(grid(40, 3, top), gold)
  calf.ring(glint, (u) => top(u, 0), 0.31)
  calf.ring(0xcd7028, (u) => top(u, 1), 0.35)
  calf.oval(0x9d3e28, [s * 6.77, -24, 0.35], [0.81, 1.35, 1.35])
  return [thigh, calf, boot]
}
