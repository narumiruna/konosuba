import * as T from "three"
import { expect, test, vi } from "vitest"
import { createCastle } from "../src/castle"
import { makeForest } from "../src/forest"
import { blastRadius, gate } from "../src/game"
import { makeGround, scorchMarks } from "../src/terrain"
import { createDebris } from "../src/vfx/debris"
import { createWorld } from "../src/world"

const blast = (point: T.Vector3) => new T.Sphere(point, blastRadius)

test("castle sections collapse once, leave distant towers intact, and reset together", () => {
  const scene = new T.Scene()
  const castle = createCastle(scene)
  scene.updateMatrixWorld()
  const scatter = vi.fn()
  const rooftop = (x: number, z: number) => {
    const ray = new T.Raycaster(new T.Vector3(x, 50, z), new T.Vector3(0, -1, 0))
    return ray.intersectObject(castle.group)[0].point.y
  }
  const gateHeight = rooftop(13, -86)
  const rear = rooftop(24, -116)
  castle.damage(blast(gate), scatter)
  expect(scatter).toHaveBeenCalled()
  expect(rooftop(13, -86)).toBeLessThan(gateHeight - 2)
  expect(rooftop(24, -116)).toBe(rear)
  scatter.mockClear()
  castle.damage(blast(gate), scatter)
  expect(scatter).not.toHaveBeenCalled()
  castle.damage(blast(new T.Vector3(24, rear, -116)), scatter)
  expect(rooftop(24, -116)).toBeLessThan(rear)
  expect(rooftop(13, -86)).toBeLessThan(gateHeight - 2)
  castle.reset()
  expect(rooftop(13, -86)).toBe(gateHeight)
  expect(rooftop(24, -116)).toBe(rear)
})

test("a trail hit removes trunk collisions and breaks rocks without duplicating debris", () => {
  const scene = new T.Scene()
  const forest = makeForest(scene, new T.Texture(), new T.Texture())
  const tree = new T.Matrix4()
  forest.trunks.getMatrixAt(0, tree)
  const base = new T.Vector3().setFromMatrixPosition(tree)
  const ray = new T.Raycaster(
    base.clone().add(new T.Vector3(0, 4, 1)),
    new T.Vector3(0, 0, -1),
    0,
    2,
  )
  const scatter = vi.fn()
  expect(ray.intersectObject(forest.trunks)).not.toHaveLength(0)
  forest.damage(blast(base), scatter)
  expect(ray.intersectObject(forest.trunks)).toHaveLength(0)
  expect(scatter).toHaveBeenCalledWith(expect.any(T.Vector3), "wood", expect.any(Number))
  expect(scatter).toHaveBeenCalledWith(expect.any(T.Vector3), "rock", expect.any(Number))
  scatter.mockClear()
  forest.damage(blast(base), scatter)
  expect(scatter).not.toHaveBeenCalled()
  forest.reset()
  expect(ray.intersectObject(forest.trunks)).not.toHaveLength(0)
})

test("scorch marks accumulate locally and reset to the original trail colors", () => {
  const ground = makeGround(new T.Scene(), new T.Texture())
  const scorch = scorchMarks(ground)
  const colors = ground.geometry.getAttribute("color")
  const sum = () => colors.array.reduce((a, b) => a + b, 0)
  const original = sum()
  scorch.burn(blast(gate))
  expect(sum()).toBe(original)
  scorch.burn(blast(new T.Vector3()))
  const burnt = sum()
  expect(burnt).toBeLessThan(original)
  scorch.burn(blast(new T.Vector3()))
  expect(sum()).toBe(burnt)
  scorch.reset()
  expect(sum()).toBe(original)
})

test("flying pieces expire but rubble stays until reset, even with reduced motion", () => {
  const scene = new T.Scene()
  const debris = createDebris(scene)
  const count = () =>
    scene.children.reduce((n, o) => n + (o instanceof T.InstancedMesh ? o.count : 0), 0)
  debris.burst(blast(gate), false)(gate, "masonry", 10)
  debris.update(0.5)
  const flying = count()
  debris.update(5)
  const settled = count()
  expect(settled).toBeLessThan(flying)
  expect(debris.rubble.count).toBeGreaterThan(0)
  const rubble = debris.rubble.instanceMatrix.array.slice(0, debris.rubble.count * 16)
  debris.reset()
  expect(count()).toBe(0)
  debris.burst(blast(gate), true)(gate, "masonry", 10)
  debris.update(0.5)
  expect(count()).toBe(settled)
  expect(debris.rubble.instanceMatrix.array.slice(0, rubble.length)).toEqual(rubble)
})

test("free aim finds a surface after the gate collapses, then picks the restored gate", async () => {
  const loader = vi.spyOn(T.TextureLoader.prototype, "loadAsync").mockResolvedValue(new T.Texture())
  const world = await createWorld(new T.Scene()).finally(() => loader.mockRestore())
  const camera = new T.PerspectiveCamera()
  camera.position.set(0, 1.5, 5)
  camera.lookAt(gate)
  camera.updateMatrixWorld()
  const original = world.pick(new T.Vector2(), camera)
  expect(original?.point.distanceTo(gate)).toBeLessThan(1)
  expect(world.destroy(gate, false)).toBe("masonry")
  expect(world.destroy(gate, false)).toBeUndefined()
  const hit = world.retarget(gate, camera)
  expect(hit?.point.y).toBeLessThan(gate.y)
  expect(hit?.point.distanceTo(gate)).toBeLessThan(4)
  world.reset()
  expect(world.pick(new T.Vector2(), camera)?.point).toEqual(original?.point)
})
