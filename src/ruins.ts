import * as T from "three"
import type { Scatter } from "./vfx/debris"

export type Section = { vertex: number; details: number[] }

export function breakableCastle(
  offset: T.Vector3,
  sections: Section[],
  walls: T.Mesh,
  details: T.Mesh[],
) {
  const geometry = walls.geometry
  const position = geometry.getAttribute("position")
  const color = geometry.getAttribute("color")
  const rest = position.array.slice()
  const paint = color.array.slice()
  const trim = details.map(({ geometry }) => {
    const index = geometry.getIndex()
    if (!index) throw new Error("Castle details require indexed geometry")
    return { index, original: index.array.slice() }
  })
  const buildings = sections.slice(1).map((end, i) => {
    const start = sections[i]
    const bounds = new T.Box3()
    const point = new T.Vector3()
    for (let v = start.vertex; v < end.vertex; v++) {
      bounds.expandByPoint(point.fromBufferAttribute(position, v))
    }
    return { start, end, bounds: bounds.translate(offset), broken: false }
  })

  function refresh() {
    position.needsUpdate = color.needsUpdate = true
    geometry.computeVertexNormals()
    geometry.computeBoundingSphere()
    for (const { index } of trim) index.needsUpdate = true
  }

  function damage(blast: T.Sphere, scatter: Scatter) {
    let changed = false
    for (const building of buildings) {
      const { start, end, bounds } = building
      if (building.broken || !blast.intersectsBox(bounds)) continue
      building.broken = changed = true
      const center = bounds.getCenter(new T.Vector3())
      scatter(center, "masonry", bounds.max.y - 14)
      // Break the skyline at uneven heights, keeping the foundations on the plateau.
      for (let v = start.vertex; v < end.vertex; v++) {
        const x = position.getX(v)
        const z = position.getZ(v)
        const h = position.getY(v) - 14
        const ridge = Math.sin(1.9 * x + z) + Math.cos(2.3 * z - 0.7 * x)
        const fall = Math.max(0, h - 1.6 - ridge * 0.78)
        position.setXYZ(v, x + 0.13 * fall * ridge, 14 + h - 0.93 * fall, z + 0.09 * fall)
        const soot = 0.21 + 0.07 * ridge
        color.setXYZ(v, color.getX(v) * soot, color.getY(v) * soot, color.getZ(v) * soot)
      }
      // Remove the corresponding lights, windows and flags from rendering and raycasts.
      trim.forEach(({ index }, i) => {
        index.array.fill(0, start.details[i], end.details[i])
      })
    }
    if (changed) refresh()
  }

  function reset() {
    if (!buildings.some((b) => b.broken)) return
    for (const building of buildings) building.broken = false
    position.array.set(rest)
    color.array.set(paint)
    for (const { index, original } of trim) index.array.set(original)
    refresh()
  }
  return { damage, reset }
}
