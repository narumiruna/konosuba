import { openAsBlob } from "node:fs"
import { readFile } from "node:fs/promises"
import { Box3, Group, Mesh, Raycaster, Scene, ShaderMaterial, Vector2, Vector3 } from "three"
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js"
import { expect, test, vi } from "vitest"
import { createCastle } from "../src/castle"
import {
  blastRadius,
  chantTiming,
  duration,
  gate,
  impact,
  jumpDuration,
  jumpHeight,
  Orbit,
  phase,
  release,
  spellRadius,
  walk,
} from "../src/game"
import { cloak } from "../src/hero/cloak"
import { expression } from "../src/hero/expression"
import { createMegumin } from "../src/megumin"
import { height, roadside } from "../src/terrain"

test("a short shout ends just before impact without changing the default cast", () => {
  const cue = chantTiming(0.9)
  expect(cue.voiceAt + 0.9).toBeCloseTo(impact - 0.08)
  for (const t of [0, 1.25, release, impact, duration]) {
    expect(cue.age(t)).toBeCloseTo(t)
    expect(chantTiming().age(t)).toBeCloseTo(t)
  }
})

test.each([4, 7.6, 30])("a %s-second recording only extends the opening chant", (seconds) => {
  const cue = chantTiming(seconds)
  expect(cue.voiceAt).toBe(0)
  expect(cue.impactAt).toBeCloseTo(seconds + 0.08)
  expect(cue.impactAt - cue.releaseAt).toBeCloseTo(impact - release)
  expect(phase(cue.age(0)).chant).toBe("chantOpening")
  expect(phase(cue.age(cue.finalAt * 0.75)).chant).toBe("chantCall")
  expect(phase(cue.age(cue.finalAt + 0.01)).chant).toBe("chantFinal")
  expect(cue.age(cue.releaseAt)).toBeCloseTo(release)
  expect(cue.age(cue.impactAt - 0.01)).toBeLessThan(impact)
  expect(cue.age(cue.impactAt + 0.01)).toBeGreaterThan(impact)
  expect(cue.age(cue.impactAt + duration - impact)).toBeCloseTo(duration)
  expect(cue.age(cue.impactAt + 30)).toBe(duration)
})

test.each([
  ["castle", 27, 15.1, 18.8, "chantOpening", "chantCall"],
  ["thunder", 21, 14.45, 17.2, "chantTower", "chantPierce"],
] as const)(
  "%s follows the recorded cast, not the end of its echo",
  (chant, length, shout, hit, first, last) => {
    const cue = chantTiming(length, chant)
    expect(cue.voiceAt).toBe(0)
    expect(cue.includesBlast).toBe(true)
    expect(cue.subtitle(0)).toBe("")
    expect(cue.subtitle(1.5)).toBe(first)
    expect(cue.subtitle(shout - 0.05)).toBe(last)
    expect(cue.subtitle(shout)).toBe("chantFinal")
    expect(cue.subtitle(hit)).toBe("")
    expect(cue.finalAt).toBe(shout)
    expect(cue.impactAt).toBeCloseTo(hit)
    expect(cue.age(hit - 0.45)).toBeCloseTo(release)
    expect(cue.age(hit - 0.01)).toBeLessThan(impact)
    expect(cue.age(hit)).toBeCloseTo(impact)
    expect(cue.age(hit + duration - impact)).toBeCloseTo(duration)
  },
)

test("the projectile consumes all MP before impact and recovery completes with the pose", () => {
  expect(phase(0)).toMatchObject({ mana: 1, ready: false, fallen: 0 })
  expect(phase(release)).toMatchObject({ mana: 0, raise: 1 })
  expect(phase(impact)).toMatchObject({ flash: 1, mana: 0, fallen: 0 })
  expect(phase(impact + 2).fallen).toBe(1)
  expect(phase(duration - 0.01).ready).toBe(false)
  expect(phase(duration)).toMatchObject({ mana: 1, ready: true, fallen: 0, raise: 0, chant: "" })
})

test("near and distant casts expand to the same full-size explosion", () => {
  expect(spellRadius(0, duration)).toBeLessThan(spellRadius(87, duration))
  for (const distance of [0, 5, 30, 87, 180]) {
    expect(spellRadius(distance, impact + 0.5)).toBeCloseTo(22)
  }
})

test("close impacts fill more of the view without putting the camera inside the fireball", () => {
  const orbit = new Orbit()
  const feet = new Vector3()
  const trees = new Group()
  orbit.follow(feet, trees, 0)
  const home = orbit.camera.position.clone()
  const peak = impact + 0.5
  orbit.frameBlast(gate, peak)
  expect(orbit.camera.position).toEqual(home)
  orbit.frameBlast(feet, peak)
  const near = orbit.camera.position.distanceTo(feet)
  expect(near).toBeGreaterThan(2 * blastRadius)
  const trail = new Vector3(0, 0, -12)
  orbit.follow(feet, trees, 0)
  orbit.frameBlast(trail, peak)
  const middle = orbit.camera.position.distanceTo(trail)
  expect(near).toBeLessThan(middle)
  expect(middle).toBeLessThan(home.distanceTo(gate))
  orbit.follow(feet, trees, 0)
  orbit.frameBlast(feet, duration)
  expect(orbit.camera.position).toEqual(home)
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

test("a jump peaks at one meter and returns to ground level", () => {
  expect(jumpHeight(0)).toBe(0)
  expect(jumpHeight(jumpDuration / 2)).toBeCloseTo(1)
  expect(jumpHeight(jumpDuration / 4)).toBeCloseTo(jumpHeight((3 * jumpDuration) / 4))
  expect(jumpHeight(jumpDuration)).toBe(0)
  expect(jumpHeight(jumpDuration + 1)).toBe(0)
})

test("running doubles walking speed without a diagonal bonus", () => {
  const player = new Vector3()
  const diagonal = new Vector3()
  walk(player, 0, 1, 0, 0.1, true)
  walk(diagonal, 1, 1, 0, 0.1, true)
  expect(player.z).toBeCloseTo(-0.57)
  expect(Math.hypot(diagonal.x, diagonal.z)).toBeCloseTo(0.57)
  walk(player, 0, 1, 0, 0.1, false)
  expect(player.z).toBeCloseTo(-0.855)
  expect(walk(player, 0, 0, 0, 0.1, true)).toBeNull()
})

test.each([false, true])(
  "movement stays on the trail and stops at both ends (running: %s)",
  (running) => {
    const p = new Vector3()
    for (const sign of [1, -1]) {
      for (let i = 0; i < 420; i++) {
        walk(p, sign, sign, 0, 0.12, running)
        expect(roadside(p.x, p.z)).toBeLessThan(0.521)
        expect(p.y).toBeCloseTo(height(p.x, p.z))
      }
      expect(p.z).toBe(sign === 1 ? -23 : 64)
    }
  },
)

async function loadModel() {
  const url = new URL("../public/models/megumin/megumin.gltf", import.meta.url)
  const gltf = JSON.parse(await readFile(url, "utf8"))
  const [buffer] = gltf.buffers
  expect(buffer.uri).toBe("megumin.bin")
  const binary = await openAsBlob(new URL(buffer.uri, url))
  expect(binary.size).toBe(buffer.byteLength)

  // Node's fetch cannot read file URLs, and Three.js expects a browser progress event.
  buffer.uri = URL.createObjectURL(binary)
  vi.stubGlobal("ProgressEvent", Event)
  try {
    return (await new GLTFLoader().parseAsync(JSON.stringify(gltf), "")).scene
  } finally {
    URL.revokeObjectURL(buffer.uri)
    vi.unstubAllGlobals()
  }
}

function modelMesh(model: Group, name: string) {
  const part = model.getObjectByName(name)
  if (!(part instanceof Mesh)) throw new Error(`Missing mesh: ${name}`)
  return part
}

test("a glTF export without surface data identifies the affected mesh", async () => {
  const model = await loadModel()
  modelMesh(model, "Cloak").geometry.deleteAttribute("_surface")
  expect(() => createMegumin(model)).toThrow("Missing color or _SURFACE on Cloak")
})

test("the glTF model uses the cel palette and tracks the staff light during casting", async () => {
  const model = await loadModel()
  const hero = createMegumin(model)
  const ruby = modelMesh(model, "Ruby")
  expect(hero.jewel).toBe(ruby)
  expect(ruby.material).toBeInstanceOf(ShaderMaterial)
  expect(ruby.geometry.attributes.surface.getX(0)).toBe(2)
  const skirt = modelMesh(model, "Skirt")
  expect(skirt.material).toBe(ruby.material)
  expect(skirt.castShadow).toBe(true)
  expect(skirt.geometry.attributes.color.itemSize).toBe(3)
  expect(skirt.geometry.attributes.color.getX(0)).toBeCloseTo(0xcc / 255, 3)
  const resting = ruby.getWorldPosition(new Vector3())
  expect(resting.y).toBeCloseTo(1.84, 2)
  hero.root.position.set(2, 1, -3)
  hero.animate(1, 0.1, "idle", 0.5, 1, 0.7)
  expect(ruby.material.uniforms.magic.value).toBe(0.7)
  expect(ruby.material.uniforms.ruby.value).toEqual(ruby.getWorldPosition(new Vector3()))
})

test("the gait reports foot contacts more often when running and never while idle", async () => {
  const hero = createMegumin(await loadModel())
  const dt = 1 / 60
  let time = 0
  function contacts(gait: "idle" | "walk" | "run") {
    let count = 0
    for (let i = 0; i < 180; i++) {
      time += dt
      if (hero.animate(time, dt, gait, 0, 0, 0)) count++
    }
    return count
  }
  const walking = contacts("walk")
  const running = contacts("run")
  expect(walking).toBeGreaterThan(5)
  expect(running).toBeGreaterThan(walking)
  expect(contacts("idle")).toBe(0)
})

test("the underside of the brim stays continuous across the crown seam", async () => {
  const head = modelMesh(await loadModel(), "Head_and_Hat")
  const hat = new Mesh(head.geometry, head.material)
  const raycaster = new Raycaster(new Vector3(), new Vector3(0, 1, 0), 0, 0.06)
  // Sample from just above the ears, across the 20.5 cm crown radius.
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4
    const heights = [18, 19, 20, 21, 22, 23].map((r) => {
      raycaster.ray.origin.set(r * Math.sin(a), 21, r * Math.cos(a)).multiplyScalar(0.01)
      const hit = raycaster.intersectObject(hat)[0]
      expect(hit).toBeDefined()
      return hit.point.y
    })
    expect(Math.max(...heights) - Math.min(...heights)).toBeLessThan(0.006)
  }
})

test("head and facial features stay finite through blinking, casting and recovery", async () => {
  const model = await loadModel()
  function checkGeometry(mesh: Mesh) {
    const { position, normal } = mesh.geometry.attributes
    expect(position.array.every(Number.isFinite)).toBe(true)
    expect(normal.array.every(Number.isFinite)).toBe(true)
    return position.array
  }
  checkGeometry(modelMesh(model, "Head_and_Hat"))

  const mesh = modelMesh(model, "Expression")
  // An edit to the exported rest pose must survive a blink.
  mesh.geometry.attributes.position.setX(0, 0.018)
  const pose = expression(mesh)
  const positions = () => checkGeometry(mesh).slice()

  const rest = positions()
  pose(3.16, 0, 0, "silent")
  const closing = positions()
  pose(3.23, 0, 0, "silent")
  const closed = positions()
  expect(closing).not.toEqual(rest)
  expect(closed).not.toEqual(closing)
  pose(4, 0.6, 0, "chant")
  positions()
  pose(5, 1, 0, "shout")
  positions()
  pose(6, 0, 1, "silent")
  positions()
  pose(0, 0, 0, "silent")
  expect(positions()).toEqual(rest)
})

test("facial expressions follow the chant and reset to the resting pose", async () => {
  const features = modelMesh(await loadModel(), "Expression")
  const pose = expression(features)
  const bounds = () => new Box3().setFromBufferAttribute(features.geometry.attributes.position)
  const rest = bounds()
  pose(0, 1, 0, "chant")
  const chanting = bounds()
  expect(chanting.max.y).toBeLessThan(rest.max.y)
  expect(chanting.min.y).toBeLessThan(rest.min.y)

  pose(0, 1, 0, "shout")
  const shout = bounds()
  expect(shout.min.y).toBeLessThan(chanting.min.y)
  expect(shout.max.y).toBe(chanting.max.y)
  pose(0, 0, 1, "silent")
  expect(bounds().min.y).toBeGreaterThan(shout.min.y)
  pose(0, 0, 0, "silent")
  expect(bounds()).toEqual(rest)
})

test("the cloak hangs below the knees and settles gradually after a sprint", async () => {
  const spine = new Group()
  spine.position.y = 0.89
  const cape = modelMesh(await loadModel(), "Cloak")
  spine.add(cape)
  const flutter = cloak(cape, spine)
  function pose(dt: number, wind: number) {
    // Freeze the breeze to isolate the hem's response to movement.
    flutter(0, dt, wind, 0)
    return new Box3().setFromObject(spine, true)
  }

  const rest = pose(0, 0)
  expect(rest.min.y).toBeGreaterThan(0.2)
  expect(rest.min.y).toBeLessThan(0.45)
  expect(rest.max.z).toBeLessThan(0.5)
  expect(Math.abs(rest.getCenter(new Vector3()).x)).toBeLessThan(0.2)

  spine.rotation.x = -0.49
  for (let i = 0; i < 6; i++) pose(0.16, 1)
  const run = pose(0, 1)
  expect(run.max.z).toBeGreaterThan(0.7)
  expect(run.min.y).toBeGreaterThan(rest.min.y + 0.2)

  spine.rotation.x = 0
  expect(pose(1 / 60, 0).max.z).toBeGreaterThan(rest.max.z + 0.15)
  for (let i = 0; i < 6; i++) pose(0.16, 0)
  const settled = pose(0, 0)
  expect(settled.max.z).toBeCloseTo(rest.max.z, 2)
  expect(settled.min.y).toBeCloseTo(rest.min.y, 2)
})

test("the running model pushes off, clears the ground and lands between strides", async () => {
  const hero = createMegumin(await loadModel())
  const bounds = new Box3()
  function sample(gait: "walk" | "run") {
    // Let the pose blend finish before sampling a full stride.
    for (let i = 0; i < 10; i++) hero.animate(i / 10, 0.1, gait, 0, 0, 0)
    return Array.from({ length: 24 }, (_, i) => {
      hero.animate(1 + i / 30, 1 / 30, gait, 0, 0, 0)
      return bounds.setFromObject(hero.root, true).min.y
    })
  }

  const stride = sample("run")
  expect(Math.min(...stride)).toBeCloseTo(0, 1)
  expect(Math.max(...stride)).toBeGreaterThan(0.1)
  expect(Math.max(...sample("walk"))).toBeLessThan(0.05)
})

test("the default mouse view keeps the runner's feet above the controls on the downhill trail", () => {
  const orbit = new Orbit()
  const player = new Vector3(-0.81, 0, 0)
  const trees = new Group()
  orbit.camera.aspect = 16 / 9
  orbit.camera.updateProjectionMatrix()
  orbit.follow(player, trees, 0)
  orbit.beginMouseLook(gate)
  for (let i = 0; i < 40; i++) {
    orbit.follow(player, trees, 0)
    expect(player.clone().project(orbit.camera).y).toBeGreaterThan(-0.8)
    walk(player, 0, 1, orbit.yaw, 0.1, true)
  }
})

test("an orbit changes the camera position without moving the character", () => {
  const orbit = new Orbit()
  const player = new Vector3()
  const obstacles = new Group()
  orbit.follow(player, obstacles, 0)
  const initial = orbit.camera.position.clone()
  expect(orbit.follow(player, obstacles, 0)).toBe(false)
  orbit.rotate(200, 32)
  expect(orbit.follow(player, obstacles, 0)).toBe(true)
  orbit.zoom(0.87)
  expect(orbit.follow(player, obstacles, 0)).toBe(true)
  expect(orbit.follow(player, obstacles, 0)).toBe(false)
  expect(initial.distanceTo(orbit.camera.position)).toBeGreaterThan(2)
  expect(player.toArray()).toEqual([0, 0, 0])
})

test("mouse look orbits freely, keeps the view on re-entry and can aim at the player's feet", () => {
  const orbit = new Orbit()
  const player = new Vector3(-0.81, 0, 0)
  const trees = new Group()
  const camera = orbit.camera
  camera.aspect = 16 / 9
  camera.updateProjectionMatrix()
  orbit.follow(player, trees, 0)
  const freeView = camera.quaternion.clone()
  orbit.beginMouseLook(gate)
  orbit.follow(player, trees, 0)
  const initial = camera.position.clone()
  const halfTurn = Math.PI / 0.005
  orbit.rotate(halfTurn, 0)
  orbit.follow(player, trees, 0)
  expect(camera.position.z).toBeLessThan(player.z)
  orbit.beginMouseLook(gate)
  expect(orbit.follow(player, trees, 0)).toBe(false)
  orbit.rotate(halfTurn * 3, 0)
  orbit.follow(player, trees, 0)
  expect(camera.position.distanceTo(initial)).toBeLessThan(0.001)

  const ray = new Raycaster()
  orbit.rotate(0, 10000)
  orbit.follow(player, trees, 0)
  ray.setFromCamera(new Vector2(0, 0), camera)
  expect(ray.ray.distanceToPoint(player)).toBeLessThan(0.3)
  orbit.rotate(0, -10000)
  orbit.follow(player, trees, 0)
  expect(camera.getWorldDirection(new Vector3()).y).toBeGreaterThan(0)
  expect(camera.rotation.x).toBeLessThan(Math.PI / 2)
  orbit.reset()
  orbit.follow(player, trees, 0)
  expect(camera.quaternion.angleTo(freeView)).toBeCloseTo(0)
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

    orbit.beginMouseLook(gate)
    orbit.follow(new Vector3(-0.81, 0, 0), new Group(), 0)
    ray.setFromCamera(new Vector2(0, 0), orbit.camera)
    const centered = ray.intersectObjects(scene.children)[0]
    expect(centered.point.distanceTo(gate)).toBeLessThan(2)
  },
)
