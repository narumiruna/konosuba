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
  geo.boundingSphere = new T.Sphere(new T.Vector3(0, 0, 35), 115)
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
  let swing = 0
  let velocity = 0
  return (time: number, dt: number, wind: number, fallen: number) => {
    // Let the hem keep moving after the shoulders stop. Substep on slow frames.
    for (let left = dt; left > 0; left -= 1 / 60) {
      const step = Math.min(left, 1 / 60)
      velocity += (100 * (wind - swing) - 13 * velocity) * step
      swing += velocity * step
    }

    // Measure the drape from vertical, then undo the spine's tilt in local space.
    // Fixed row spacing lets wind lift the hem without stretching the cloth.
    let drop = 0
    let trail = 0
    for (let j = 0; j < rows.length; j++) {
      const t = rows[j]
      const flow = t * t
      const pull = T.MathUtils.lerp(wind, swing, t)
      const gust = Math.sin(3.6 * time - 8.5 * t)
      const sway = Math.sin(1.85 * time - 4.5 * t)
      const pitch =
        0.2 +
        0.16 * Math.sin(Math.PI * t) -
        0.28 * flow +
        (1.05 - 0.58 * flow) * pull +
        (0.14 + 0.36 * pull) * gust * t
      const angle = parent.rotation.x + T.MathUtils.lerp(pitch, 1.24 - 0.92 * flow, fallen)
      const sin = Math.sin(angle)
      const cos = Math.cos(angle)
      const length = j === 0 ? 0 : 102 * (t - rows[j - 1])
      drop += length * cos
      trail += length * sin
      const width = 21.5 + (23 + 7 * pull) * t - 6 * flow
      const drift = flow * (-12 - 7 * pull + (6 + 6 * pull) * sway)
      for (let i = 0; i < columns.length; i++) {
        const a = columns[i] * 2 - 1
        const edge = a * a
        const fold = Math.cos(13 * a - 1.25 * t + gust * 0.36 * t) + 0.38 * Math.sin(24 * a + 3 * t)
        const ripple = Math.sin(7 * a - 3.7 * t + 2.92 * time)
        const wave =
          fold * (6.2 * t - 2.1 * flow) +
          ripple * (1.8 + 2.8 * pull) * flow +
          Math.sin(8 * t - 2.2 * a - 3.3 * time) * (2.2 + 3 * pull) * t
        const x = width * (a + 0.121 * Math.sin(Math.PI * a) * (1 - t)) + drift + wave * t * 0.36
        const y = 44.1 - 5.8 * edge - drop + (17 * edge - 3 * a + fold) * flow + wave * sin
        const z = 3.7 + 11.68 * (1 - edge) + 1.24 * fold * (1 - t) + trail + wave * cos
        position.setXYZ(j * columns.length + i, x, y, z)
      }
    }
    position.needsUpdate = true
    geo.computeVertexNormals()
  }
}
