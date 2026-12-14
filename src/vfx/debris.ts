import * as T from "three"
import { height, randomSource } from "../terrain"
import { smolder } from "./smolder"

export type DebrisKind = "masonry" | "rock" | "wood"
export type Scatter = (center: T.Vector3, material: DebrisKind, size: number) => void

export function createDebris(scene: T.Scene) {
  const smoke = smolder(scene)
  const geometry = new T.DodecahedronGeometry(1)
  const material = new T.MeshLambertMaterial({ flatShading: true })
  const rubble = new T.InstancedMesh(geometry, material, 2048)
  const shards = new T.InstancedMesh(geometry, material, 320)
  shards.instanceMatrix.setUsage(T.DynamicDrawUsage)
  shards.frustumCulled = false
  rubble.count = shards.count = 0
  scene.add(rubble, shards)
  const pieces: {
    origin: T.Vector3
    velocity: T.Vector3
    scale: T.Vector3
    spin: number
    life: number
  }[] = []
  const shape = new T.Object3D()
  const tint = new T.Color()
  let random = randomSource(703)

  function burst(blast: T.Sphere, reduced: boolean): Scatter {
    pieces.length = 0
    shards.count = 0
    // Flight is optional. Its random samples must not change the settled rubble or aim.
    const flight = randomSource(911)
    return (center, kind, size) => {
      const stone = kind === "masonry"
      const wood = kind === "wood"
      const scale = stone ? 1.1 + 0.045 * size : wood ? size * 0.049 : size * 0.39
      if (stone || wood)
        smoke.add(center, stone ? 15.55 : center.y + 0.15, scale * (stone ? 7.8 : 3.7))
      const angle = Math.atan2(center.z - blast.center.z, center.x - blast.center.x)
      const color = stone ? 0x57607a : wood ? 0x4e3026 : 0x403747
      for (let i = 0; i < (stone ? 14 : wood ? 5 : 3); i++) {
        const a = angle + (random() - 0.5) * 3.9
        const r = scale * (0.45 + random() * 0.85)
        const length = wood ? 2.7 : 1.1
        tint.set(color).multiplyScalar(0.35 + random())
        // Leave broken stone and split timber at the original object's base.
        if (rubble.count < rubble.instanceMatrix.count) {
          const d = scale * (0.7 + random() * (stone ? 1.05 : 1.85))
          const x = center.x + d * Math.cos(a)
          const z = center.z + d * Math.sin(a)
          shape.position.set(x, (stone ? 14 : height(x, z)) + r * 0.05, z)
          shape.rotation.set(random() * 0.35, -a, random() * 0.29, "YXZ")
          shape.scale.set(r * length, r * (wood ? 0.37 : 0.74), r * (wood ? 0.34 : 0.87))
          shape.updateMatrix()
          rubble.setMatrixAt(rubble.count, shape.matrix)
          rubble.setColorAt(rubble.count++, tint)
        }
        if (reduced || pieces.length >= shards.instanceMatrix.count) continue
        const speed = stone ? 17 + 22 * flight() : 9 + 18 * flight()
        const direction = stone && i % 3 === 0 ? flight() * Math.PI * 2 : a
        const velocity = new T.Vector3(
          Math.cos(direction) * speed,
          8 + 22 * flight(),
          Math.sin(direction) * speed,
        )
        const origin = center.clone()
        if (wood) origin.y += size * flight() * 0.8
        const life = 0.5 + velocity.y * 0.09
        const chunk = new T.Vector3(r * length, r * 0.57, r * 0.68)
        if (stone) chunk.multiplyScalar(0.68)
        shards.setColorAt(pieces.length, tint)
        pieces.push({ origin, velocity, life, scale: chunk, spin: 3 + 8 * flight() })
      }
      rubble.boundingSphere = null
      rubble.instanceMatrix.needsUpdate = true
      if (rubble.instanceColor) rubble.instanceColor.needsUpdate = true
      if (shards.instanceColor) shards.instanceColor.needsUpdate = true
    }
  }
  function update(t: number) {
    if (!pieces.length) return
    if (t > 3.2) {
      pieces.length = 0
      shards.count = 0
      return
    }
    const d = (1 - Math.exp(-0.63 * t)) / 0.63
    shards.count = pieces.length
    for (const [i, chunk] of pieces.entries()) {
      const { origin, velocity, life, spin, scale } = chunk
      shape.position.copy(origin).addScaledVector(velocity, d)
      shape.position.y = origin.y + t * (velocity.y - 11 * t)
      shape.rotation.set(spin * t, i + spin * t * 0.65, i)
      shape.scale.copy(scale).multiplyScalar(1 - T.MathUtils.smoothstep(t, life * 0.73, life))
      shape.updateMatrix()
      shards.setMatrixAt(i, shape.matrix)
    }
    shards.instanceMatrix.needsUpdate = true
  }
  function reset() {
    random = randomSource(703)
    smoke.reset()
    pieces.length = 0
    rubble.count = shards.count = 0
  }
  return { rubble, burst, update, reset, smolder: smoke.update }
}
