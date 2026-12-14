import { pathX, trail, trailHalfWidth } from "./terrain"

export type TrailPosition = { x: number; z: number }
export const trailStart: TrailPosition = { x: -0.81, z: 0 }

export function readTrailPosition(raw: string | null): TrailPosition | undefined {
  if (!raw) return
  try {
    const point: unknown = JSON.parse(raw)
    if (!point || typeof point !== "object" || !("x" in point) || !("z" in point)) return
    const { x, z } = point
    if (typeof x !== "number" || !Number.isFinite(x)) return
    if (typeof z !== "number" || !Number.isFinite(z) || z < trail.ravine || z > trail.forestEnd) {
      return
    }
    const center = pathX(z)
    const halfWidth = trailHalfWidth(z)
    if (x < center - halfWidth || x > center + halfWidth) return
    return { x, z }
  } catch {
    // An old or corrupt save should not prevent the game from starting.
  }
}

export function trailPositionStore() {
  // Project Pages previews share the production origin, but not its saved position.
  const key = `konosuba.position.v1:${new URL(".", window.location.href).pathname}`
  return {
    load() {
      try {
        return readTrailPosition(window.localStorage.getItem(key))
      } catch {
        return undefined
      }
    },
    save({ x, z }: TrailPosition) {
      try {
        window.localStorage.setItem(key, JSON.stringify({ x, z }))
        return true
      } catch {
        return false
      }
    },
  }
}
