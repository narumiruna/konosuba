import { expect, test } from "vitest"
import { readTrailPosition, trailStart } from "../src/position-save"
import { pathX, trail, trailHalfWidth } from "../src/terrain"

test("restores the starting position and both walkable trail boundaries", () => {
  expect(readTrailPosition(JSON.stringify(trailStart))).toEqual(trailStart)
  for (const z of [trail.ravine, trail.forestEnd]) {
    for (const sign of [-1, 1]) {
      const x = pathX(z) + sign * trailHalfWidth(z)
      expect(readTrailPosition(JSON.stringify({ x, z, y: 999 }))).toEqual({ x, z })
    }
  }
})

test.each([
  null,
  "{",
  "null",
  "[]",
  '{"x":"0","z":0}',
  '{"x":1e999,"z":0}',
  '{"x":0,"z":1e999}',
  JSON.stringify({ x: 0, z: trail.ravine - 1 }),
  JSON.stringify({ x: 0, z: trail.forestEnd + 1 }),
  JSON.stringify({ x: 20, z: 0 }),
])("ignores an invalid saved position (%s)", (raw) => {
  expect(readTrailPosition(raw)).toBeUndefined()
})
