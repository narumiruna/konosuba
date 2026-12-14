import { Group, Raycaster, Scene, Vector2, Vector3 } from "three"
import { expect, test } from "vitest"
import { createCastle } from "../src/castle"
import { duration, gate, impact, Orbit, phase, release, walk } from "../src/game"
import { height, roadside } from "../src/terrain"

test("the projectile consumes all MP before impact and recovery completes with the pose", () => {
  expect(phase(0)).toMatchObject({ mana: 1, ready: false, fallen: 0 })
  expect(phase(release)).toMatchObject({ mana: 0, raise: 1 })
  expect(phase(impact)).toMatchObject({ flash: 1, mana: 0, fallen: 0 })
  expect(phase(impact + 2).fallen).toBe(1)
  expect(phase(duration - 0.01).ready).toBe(false)
  expect(phase(duration)).toMatchObject({ mana: 1, ready: true, fallen: 0, raise: 0, chant: "" })
})

test("diagonal input has the same speed and follows the camera heading", () => {
  const a = new Vector3()
  const b = new Vector3()
  walk(a, 0, 1, 0, 0.1)
  walk(b, 1, 1, 0, 0.1)
  expect(Math.hypot(b.x, b.z)).toBeCloseTo(-a.z)
  const c = new Vector3()
  walk(c, 0, 1, Math.PI / 2, 0.1)
  expect(c.x).toBeCloseTo(a.z)
  expect(c.z).toBeCloseTo(0)
})

test("movement follows the road surface and stops at both ends of the trail", () => {
  const p = new Vector3()
  for (const sign of [1, -1]) {
    for (let i = 0; i < 350; i++) {
      walk(p, sign, sign, 0, 0.12)
      expect(roadside(p.x, p.z)).toBeLessThan(0.521)
      expect(p.y).toBeCloseTo(height(p.x, p.z))
    }
    expect(p.z).toBe(sign === 1 ? -23 : 16)
  }
})

test("an orbit changes the camera position without moving the character", () => {
  const orbit = new Orbit()
  const player = new Vector3()
  const obstacles = new Group()
  orbit.follow(player, obstacles, 0)
  const initial = orbit.camera.position.clone()
  orbit.rotate(200, 32)
  orbit.zoom(0.87)
  orbit.follow(player, obstacles, 0)
  expect(initial.distanceTo(orbit.camera.position)).toBeGreaterThan(2)
  expect(player.toArray()).toEqual([0, 0, 0])
})

test.each([16 / 9, 393 / 852])(
  "the starting aim intersects real castle geometry at aspect %f",
  (aspect) => {
    const scene = new Scene()
    const castle = createCastle(scene)
    castle.update(1)
    scene.updateMatrixWorld()
    const orbit = new Orbit()
    orbit.camera.aspect = aspect
    orbit.camera.updateProjectionMatrix()
    orbit.follow(new Vector3(-0.81, 0, 0), new Group(), 0)
    const projected = gate.clone().project(orbit.camera)
    expect(Math.abs(projected.x)).toBeLessThan(1)
    expect(Math.abs(projected.y)).toBeLessThan(1)
    const ray = new Raycaster()
    ray.setFromCamera(new Vector2(projected.x, projected.y), orbit.camera)
    const hit = ray.intersectObjects(scene.children)[0]
    expect(hit.point.distanceTo(gate)).toBeLessThan(5)
  },
)
