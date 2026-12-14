import { glint, gold, grid, ink, type Part, skin, tau, wine, type XYZ } from "../model"

// Height, half-width, depth and centre of each horizontal section, in cm.
const profile = [
  [0, 0, 0, -6.35],
  [0.35, 1.45, 1.58, -5.94],
  [0.85, 2.58, 2.94, -5.33],
  [1.5, 3.75, 4.35, -4.64],
  [2.4, 5.13, 5.76, -3.84],
  [3.45, 6.55, 7, -3.15],
  [4.6, 7.89, 8.1, -2.55],
  [5.7, 8.97, 9.03, -2.03],
  [6.5, 9.62, 9.59, -1.73],
  [7, 9.94, 9.92, -1.52],
  [7.5, 10.19, 10.22, -1.34],
  [8, 10.41, 10.48, -1.16],
  [8.5, 10.59, 10.69, -1],
  [9, 10.76, 10.86, -0.9],
  [10, 10.98, 11.04, -0.8],
  [12, 11.25, 11.2, -0.7],
  [16, 11.6, 11.65, -0.35],
  [21, 11.1, 11.3, 0],
  [25, 8, 8, 0],
  [27, 0.1, 0.1, 0],
]

function nose(x: number, y: number) {
  return 0.66 * Math.exp(-1.05 * x * x - 0.6 * (y - 7.83) ** 2)
}

// Follow the same cheek curvature for the skin, eyelids, straps and lips.
export function onFace(x: number, y: number, depth: number): XYZ {
  let i = 1
  while (i < profile.length - 1 && profile[i][0] < y) i++
  const a = profile[i - 1]
  const b = profile[i]
  const t = (y - a[0]) / (b[0] - a[0])
  const w = a[1] + t * (b[1] - a[1])
  const d = a[2] + t * (b[2] - a[2])
  const z = a[3] + t * (b[3] - a[3])
  const front = w > 0 ? Math.sqrt(Math.max(0, 1 - (x / w) ** 2)) : 0
  return [x, y, z - d * front - nose(x, y) - depth]
}

export function face(p: Part) {
  const head = grid(80, profile.length - 1, (u, t) => {
    const [y, w, d, z] = profile[Math.round(t * (profile.length - 1))]
    const a = tau * u + 0.36 * Math.sin(tau * u)
    const x = Math.sin(a) * w
    const front = -Math.cos(a)
    return [x, y, z - d * front - nose(x, y) * Math.max(front, 0)]
  })
  p.add(head, skin, -1)
  const pos = head.getAttribute("position")
  const colors = head.getAttribute("color")
  for (let i = 0; i < pos.count; i++) {
    if (pos.getZ(i) > -4) continue
    const x = Math.abs(pos.getX(i))
    const y = pos.getY(i)
    const blush = Math.exp(-0.12 * (x - 6.7) ** 2 - 0.38 * (y - 7.84) ** 2)
    const shade = Math.max(0, Math.min(1, (y - 11.7) / 5))
    colors.setXYZ(
      i,
      1 - 0.12 * shade,
      0.84 - 0.19 * blush - 0.22 * shade,
      0.74 - 0.06 * blush - 0.12 * shade,
    )
  }
  for (const s of [-1, 1]) {
    p.oval(skin, [s * 11, 9.3, -0.7], [1.72, 3, 1.7], -0.26 * s)
    p.oval(0xd67a66, [s * 11.4, 9.5, -1.65], [0.92, 1.84, 0.76], -0.22 * s)
    for (const x of [5.64, 6.32, 7])
      p.rod(0xd96c69, onFace(s * x, 7.6, 0.09), onFace(s * (x + 0.33), 8.33, 0.09), 0.05, 0.026)
  }
  p.oval(0xffefd6, onFace(0.13, 7.91, 0.02), [0.15, 0.095, 0.054])
  p.rod(0xc47866, onFace(-0.45, 7.19, 0.034), onFace(-0.09, 7.08, 0.04), 0.057, 0.021)

  p.cord(ink, [onFace(-5, 12, 0.2), onFace(0.5, 15.5, 0.21), onFace(7, 19, 0.26)], 0.29)
  p.cord(ink, [onFace(-6.1, 10, 0.17), onFace(-9.4, 9.58, 0.26), [-11.8, 10, -1]], 0.29)
  const patch = (a: number, r: number, depth: number) =>
    onFace(-4.86 + r * Math.sin(a), 11.02 + r * Math.cos(a), depth)
  for (const [color, inner, outer, from, to] of [
    [ink, 3.87, 4.15, 0.62, 0.16],
    [gold, 3.55, 3.89, 0.73, 0.62],
    [0x612032, 3.24, 3.56, 0.61, 0.73],
    [wine, 0, 3.25, 1, 0.61],
  ]) {
    const rim = grid(48, inner ? 1 : 6, (u, t) =>
      patch(tau * u, inner + (outer - inner) * t, from + (to - from) * t),
    )
    p.add(rim, color)
    if (color === wine) {
      const dye = rim.getAttribute("color")
      for (let i = 0; i < dye.count; i++) {
        const light = (14.3 - rim.getAttribute("position").getY(i)) / 6.6
        dye.setXYZ(i, 0.37 + 0.31 * light, 0.07 + 0.12 * light, 0.17 + 0.08 * light)
      }
    }
  }
  for (const s of [-1, 1]) {
    const path = [-1, -0.5, 0, 0.5, 1].map((t) =>
      onFace(-4.86 + 2.1 * t, 11.02 + 2.1 * s * t, 1.1 - 0.28 * Math.abs(t)),
    )
    p.cord(0x692036, path, 0.46)
    p.cord(
      glint,
      path.map(([x, y, z]): XYZ => [x, y, z - 0.23]),
      0.34,
    )
    for (const a of [0, Math.PI / 2])
      p.oval(glint, patch(a + (s * Math.PI) / 2, 3.72, 0.75), [0.17, 0.17, 0.14])
  }
}
