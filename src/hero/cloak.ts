import * as T from "three"
import { grid, Part, plum } from "../model"

// Extra rows on each side of the seam keep piping crisp without overlays or z-fighting.
const columns = [
  0,
  0.007,
  0.011,
  0.012,
  0.035,
  0.038,
  0.04,
  0.042,
  ...Array.from({ length: 65 }, (_, i) => 0.05 + (0.9 * i) / 64),
  0.958,
  0.96,
  0.962,
  0.965,
  0.988,
  0.989,
  0.993,
  1,
]
const rows = [
  ...Array.from({ length: 36 }, (_, i) => i * 0.026),
  0.924,
  0.929,
  0.931,
  0.941,
  0.943,
  0.982,
  0.985,
  0.996,
  1,
]

export function cloak(parent: T.Object3D, material: T.Material) {
  const part = new Part()
  part.add(
    grid(columns.length - 1, rows.length - 1, (u, t) => [u, t, 0]),
    plum,
  )
  const cape = part.finish(parent, material)
  const geo = cape.geometry
  const position = geo.getAttribute("position")
  const colors = geo.getAttribute("color")
  const finish = geo.getAttribute("surface")
  for (const attribute of [position, geo.getAttribute("normal")]) {
    if (attribute instanceof T.BufferAttribute) attribute.setUsage(T.DynamicDrawUsage)
  }
  geo.boundingSphere = new T.Sphere(new T.Vector3(-30, 0, 35), 115)
  for (const [j, t] of rows.entries())
    for (const [i, u] of columns.entries()) {
      const a = u * 2 - 1
      const index = j * columns.length + i
      const edge = Math.min(u, 1 - u, (1 - t) * 0.65)
      if (edge < 0.038) {
        if (edge < 0.008) colors.setXYZ(index, 1, 0.86, 0.53)
        else colors.setXYZ(index, 0.99, 0.63, 0.19)
        finish.setX(index, 1)
      } else if (edge < 0.042) colors.setXYZ(index, 0.48, 0.22, 0.17)
      else {
        const value =
          0.88 + 0.24 * Math.cos(13 * a - 1.25 * t) + 0.12 * Math.sin(a * 24 + 3 * t) + 0.12 * t
        colors.setXYZ(index, 0.304 * value, 0.215 * value, 0.29 * value)
      }
    }
  return (time: number, walk: number, raise: number, fallen: number) => {
    const wind = 0.73 + 0.13 * Math.sin(1.73 * time) + walk * 0.33 + raise * 0.3
    for (let j = 0; j < rows.length; j++) {
      const t = rows[j]
      const flow = t * t
      const gust = Math.sin(2.4 * time - 4.5 * t)
      for (let i = 0; i < columns.length; i++) {
        const a = columns[i] * 2 - 1
        const fold = Math.cos(13 * a - 1.25 * t + gust * 0.36 * t) + 0.38 * Math.sin(24 * a + 3 * t)
        const ripple = Math.sin(7 * a - 3.7 * t + 2.92 * time)
        const wave = fold * (1.24 + 5.5 * t) + ripple * 5.47 * flow
        const edge = a * a
        const swell = Math.sin(7.1 * t + 1.77 * a - 1.71 * time)
        const curl = Math.sin(11 * t - 2.7 * time + 2 * a)
        const width = 21.5 + 33 * t - 9 * flow
        const x =
          width * (a + 0.121 * Math.sin(Math.PI * a) * (1 - t)) -
          t * (26 + 30 * t * wind) +
          wave * t * 0.58 +
          7 * swell * t +
          3 * curl * t * edge
        const y =
          44.1 -
          5.8 * edge -
          t * (84 - 14 * edge - 9 * wind) +
          flow * (wave * 0.86 - 6 * a + 5.4 * gust + 10 * walk) +
          swell * t * 5
        const z =
          3.7 +
          11.68 * (1 - edge) +
          t * (46 - 8 * edge + 9 * a + 14 * walk + 9 * raise) +
          wave +
          8 * t * curl +
          6 * t * swell
        const droop = fallen * t * (z * 0.69 + 4)
        position.setXYZ(j * columns.length + i, x, y - droop * 0.65, z - droop)
      }
    }
    position.needsUpdate = true
    geo.computeVertexNormals()
  }
}
