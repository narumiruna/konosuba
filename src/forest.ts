import * as T from "three"
import { height, pathX, randomSource, roadside, roadWidth } from "./terrain"
import type { Scatter } from "./vfx/debris"

const tau = Math.PI * 2

// Keep instance IDs stable so only the branches of the struck tree disappear.
function breakable(
  mesh: T.InstancedMesh,
  kind: "tree" | "rock" | "flower",
  foliage?: {
    mesh: T.InstancedMesh
    offsets: number[]
  },
) {
  const tree = kind === "tree"
  const original = mesh.instanceMatrix.array.slice()
  const leaves = foliage?.mesh.instanceMatrix.array.slice()
  const broken = new Set<number>()
  const matrix = new T.Matrix4()
  const hidden = new T.Matrix4().makeScale(0, 0, 0)
  const point = new T.Vector3()
  const size = new T.Vector3()

  function damage(blast: T.Sphere, scatter: Scatter) {
    const before = broken.size
    for (let i = 0; i < mesh.count; i++) {
      if (broken.has(i)) continue
      matrix.fromArray(original, i * 16)
      point.setFromMatrixPosition(matrix)
      size.setFromMatrixScale(matrix)
      if (tree) point.y = T.MathUtils.clamp(blast.center.y, point.y, point.y + size.y)
      if (point.distanceTo(blast.center) > blast.radius + (tree ? 0 : size.x)) continue
      broken.add(i)
      if (tree) {
        point.y = height(point.x, point.z)
        scatter(point, "wood", size.y)
        if (foliage) {
          const { offsets, mesh: branches } = foliage
          for (let k = offsets[i]; k < offsets[i + 1]; k++) branches.setMatrixAt(k, hidden)
          // Only near trees have a separate trunk to leave behind as a stump.
          matrix.makeScale(size.x, 0.4 + size.y * 0.035, size.z)
          matrix.setPosition(point.x, point.y - 0.16, point.z)
        } else matrix.copy(hidden)
      } else if (kind === "rock" && size.x > 0.24) {
        scatter(point, "rock", size.x)
        matrix.scale(size.set(0.62, 0.39, 0.55))
      } else {
        matrix.copy(hidden)
      }
      mesh.setMatrixAt(i, matrix)
    }
    if (broken.size === before) return
    mesh.instanceMatrix.needsUpdate = true
    if (foliage) foliage.mesh.instanceMatrix.needsUpdate = true
  }
  function reset() {
    if (!broken.size) return
    broken.clear()
    mesh.instanceMatrix.array.set(original)
    mesh.instanceMatrix.needsUpdate = true
    if (foliage && leaves) {
      foliage.mesh.instanceMatrix.array.set(leaves)
      foliage.mesh.instanceMatrix.needsUpdate = true
    }
  }
  return { damage, reset }
}

function batch(
  scene: T.Scene,
  geometry: T.BufferGeometry,
  material: T.Material,
  transforms: T.Object3D[],
  colors?: T.Color[],
) {
  const mesh = new T.InstancedMesh(geometry, material, transforms.length)
  transforms.forEach((copy, i) => {
    copy.updateMatrix()
    mesh.setMatrixAt(i, copy.matrix)
    if (colors) mesh.setColorAt(i, colors[i])
  })
  scene.add(mesh)
  return mesh
}

function at(x: number, y: number, z: number, sx: number, sy: number, sz: number) {
  const o = new T.Object3D()
  o.position.set(x, y, z)
  o.scale.set(sx, sy, sz)
  return o
}

// Every bough grows radially around the trunk and droops towards its tip.
function boughGeometry() {
  const geo = new T.PlaneGeometry(1, 1, 2, 1)
  const pos = geo.getAttribute("position")
  for (let i = 0; i < pos.count; i++) {
    const t = pos.getX(i) + 0.5
    const v = pos.getY(i)
    pos.setXYZ(i, t, -0.29 * Math.sin(t * 1.94) - 0.2 * Math.abs(v), v * 0.7)
  }
  geo.computeVertexNormals()
  return geo
}

function pines(scene: T.Scene, branch: T.Texture) {
  const random = randomSource(379)
  const trunks: T.Object3D[] = []
  const boughs: T.Object3D[] = []
  const offsets = [0]
  const colors: T.Color[] = []
  const distant: T.Object3D[] = []
  function pine(x: number, z: number, h: number, base = 0.18, extension = false) {
    const y = height(x, z) - 0.24
    const w = h * (0.14 + random() * 0.078)
    if (z < -36 || z > (extension ? 69 : 29) || Math.abs(x - pathX(z)) > 16) {
      const o = at(x, y, z, w, h, w)
      o.rotation.y = random() * tau
      distant.push(o)
      return
    }
    const stem = at(x, y - 0.85, z, h * 0.022, h + 0.85, h * 0.022)
    trunks.push(stem)
    const count = Math.abs(x - pathX(z)) > 12 || z < -24 ? 48 : 64 + Math.floor(h * 3)
    for (let i = 0; i < count; i++) {
      const t = (i + random()) / count
      const a = i * 2.4 + random() * 0.56
      const r = w * (0.9 + random() * 0.39) * (1.08 - t ** 1.43)
      const bough = at(x, y + h * (base + (1 - base) * t), z, r, r, r)
      bough.rotation.order = "YXZ"
      bough.rotation.set(random() - 0.5, a, -0.11 + 0.25 * random() + 0.42 * t ** 3)
      const tint = new T.Color(0x474284).lerp(new T.Color(0x7d76bd), random() * 0.67 + 0.3 * t)
      boughs.push(bough)
      colors.push(tint)
    }
    offsets.push(boughs.length)
  }
  for (const [x, z, h, base] of [
    [-4.55, -1.3, 11, 0.34],
    [5.45, -1.45, 10, 0.33],
    [-5.6, -5.9, 8, 0.16],
    [7.65, -7, 8.7, 0.17],
    [-7.8, -10, 7, 0.14],
    [10.6, -14, 7.8, 0.11],
    [-9.2, -17, 9, 0.13],
    [13, -19, 9, 0.17],
    [-4.63, -13, 4, 0.09],
    [-5.6, -15, 5, 0.07],
    [8.7, -16, 5.8, 0.09],
    [10.5, -19, 7, 0.05],
    [9.65, -20, 6, 0.04],
    [9.2, -25, 4.6, 0.09],
    [-1.6, -22, 4.7, 0.08],
    [-2.2, -20, 4.5, 0.1],
  ])
    pine(x, z, h, base)
  for (let i = 0; i < 480; i++) {
    const z = -68 + random() * 101
    const x = pathX(z) + (i % 2 ? 1 : -1) * (5.3 + random() * 29)
    if (z > -32 && z < 3 && Math.abs(x) < 7 - z * 0.46) continue
    const h = 3 + random() * 7.3
    if (z <= 16 || roadside(x, z) >= 0.9) pine(x, z, h)
  }
  const behind = randomSource(3181)
  for (let i = 0; i < 134; i++) {
    const z = 23 + behind() * 52
    const x = pathX(z) + (i % 2 ? 1 : -1) * (roadWidth(z) + 1.4 + behind() * 25)
    pine(x, z, 3.8 + behind() * 6.4, 0.19, true)
  }
  const bark = new T.CylinderGeometry(0.18, 1, 1, 9).translate(0, 0.5, 0)
  const stems = batch(scene, bark, new T.MeshLambertMaterial({ color: 0x382c38 }), trunks)
  stems.castShadow = true
  const branches = batch(
    scene,
    boughGeometry(),
    new T.MeshBasicMaterial({
      map: branch,
      alphaTest: 0.38,
      side: T.DoubleSide,
    }),
    boughs,
    colors,
  )
  const outline = [
    [0.0, 0.0],
    [0.09, 0],
    [0.09, 0.17],
    [1, 0.13],
    [0.52, 0.38],
    [0.89, 0.32],
    [0.36, 0.58],
    [0.64, 0.51],
    [0.28, 0.74],
    [0.46, 0.66],
    [0, 1],
  ]
  const tree = new T.LatheGeometry(
    outline.map(([r, y]) => new T.Vector2(r, y)),
    6,
  )
  const pos = tree.getAttribute("position")
  for (let i = 0; i < pos.count; i++) pos.setY(i, pos.getY(i) + random() * 0.053)
  tree.computeVertexNormals()
  const far = batch(
    scene,
    tree,
    new T.MeshLambertMaterial({ color: 0x273d4d, emissive: 0x12142b }),
    distant,
  )
  return { stems, branches, offsets, far }
}

function stones(scene: T.Scene, soil: T.Texture) {
  const random = randomSource(143)
  const copies: T.Object3D[] = []
  const colors: T.Color[] = []
  for (let i = 0; i < 1840; i++) {
    const z = i < 1200 ? random() * 57 - 34 : 19 + random() * 54
    const side = i % 2 ? 1 : -1
    const offset =
      i < 450
        ? (random() - 0.33) * 7
        : i < 1200
          ? random() * 3.3 + 1.3
          : roadWidth(z) + random() * 3
    const x = pathX(z) + offset * side
    const edge = roadside(x, z)
    const r = edge < 0.32 ? 0.028 + random() ** 3 * 0.125 : 0.045 + random() ** 5 * 0.88
    const s = at(
      x,
      height(x, z) - r * 0.18,
      z,
      r,
      r * (edge < 0 ? 0.35 : random() * 0.58 + 0.48),
      r * (random() * 0.85 + 0.52),
    )
    s.rotation.set(random() * 0.55, random() * tau, random() * 0.7)
    copies.push(s)
    colors.push(new T.Color(edge < 0 ? 0xdbccf2 : 0x7d849e).multiplyScalar(0.6 + random() * 0.74))
  }
  // Readable silhouettes distinguish the two clearings without adding new collision rules.
  for (const [z, side, span, size] of [
    [31, -1, 2.2, 1.18],
    [56, 1, 4.4, 1.55],
  ]) {
    for (let i = 0; i < 5; i++) {
      const zz = z + (i - 2) * span * 0.58
      const x = pathX(zz) + side * (roadWidth(zz) + 1.9 + (i % 2) * 1.1)
      const r = size * (1 - 0.22 * Math.abs(i - 2))
      const s = at(x, height(x, zz) - 0.12, zz, r, r * 0.95, r * 0.93)
      s.rotation.y = random() * tau
      copies.push(s)
      colors.push(new T.Color(i % 2 ? 0x8c859a : 0x9e9bb4))
    }
  }
  const rock = new T.IcosahedronGeometry(1)
  const geo = rock.getAttribute("position")
  for (let i = 0; i < geo.count; i++) geo.setX(i, geo.getX(i) + Math.sin(geo.getZ(i) * 3) * 0.16)
  const rocks = batch(scene, rock, new T.MeshLambertMaterial({ map: soil }), copies, colors)
  rocks.receiveShadow = true
  return rocks
}

function meadow(scene: T.Scene) {
  const rnd = randomSource(924)
  const vertices: number[] = []
  const colors: number[] = []
  const flowers: T.Object3D[] = []
  const petals: T.Color[] = []
  const dark = new T.Color(0x1b2732)
  const greens = [0x828253, 0x769264, 0xc1af69, 0x636e68, 0x44654b, 0xc98454].map(
    (c) => new T.Color(c),
  )
  for (let i = 0; i < 12400; i++) {
    const z = i < 8800 ? rnd() * 42 - 24 : 18 + rnd() * 53
    const x = pathX(z) + (i % 2 ? 1 : -1) * (roadWidth(z) - 0.27 + rnd() ** 1.28 * 4.4)
    const y = height(x, z) - 0.029
    const scale = 0.1 + (0.26 + 0.12 * Math.sin(x * 3 + z)) * rnd()
    const hue = greens[Math.floor(rnd() * greens.length)].clone().multiplyScalar(0.48 + 0.6 * rnd())
    for (let j = 0; j < 6; j++) {
      const a = j * 2.4 + rnd()
      const dx = Math.sin(a) * scale
      const dz = Math.cos(a) * scale
      const h = scale * (0.65 + rnd() * 0.8)
      vertices.push(
        x - dz * 0.068,
        y,
        z + dx * 0.068,
        x + dx * 0.6 + 0.03,
        y + h,
        z + dz * 0.6,
        x + dz * 0.068,
        y,
        z - dx * 0.068,
      )
      colors.push(dark.r, dark.g, dark.b, hue.r, hue.g, hue.b, dark.r, dark.g, dark.b)
    }
    if (rnd() < 0.076) {
      const bloom = at(x + 0.02, y + scale * 0.91, z, 0.027, 0.026, 0.027)
      bloom.rotation.set(rnd(), rnd(), rnd())
      flowers.push(bloom)
      petals.push(new T.Color([0xffaa51, 0xfde1ae, 0xde879f, 0xcab6ff][i % 4]))
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute("position", new T.Float32BufferAttribute(vertices, 3))
  geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3))
  const grass = new T.Mesh(geo, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }))
  scene.add(grass)
  const blooms = batch(
    scene,
    new T.IcosahedronGeometry(),
    new T.MeshBasicMaterial(),
    flowers,
    petals,
  )
  return { grass, blooms }
}

export function makeForest(scene: T.Scene, branch: T.Texture, soil: T.Texture) {
  const { grass, blooms } = meadow(scene)
  const { stems: trunks, branches, offsets, far } = pines(scene, branch)
  const rocks = stones(scene, soil)
  const props = [
    breakable(trunks, "tree", { mesh: branches, offsets }),
    breakable(rocks, "rock"),
    breakable(far, "tree"),
    breakable(blooms, "flower"),
  ]
  const blades = grass.geometry.getAttribute("position")
  const rest = blades.array.slice()
  const root = new T.Vector3()
  return {
    trunks,
    rocks,
    far,
    damage(blast: T.Sphere, scatter: Scatter) {
      for (const group of props) group.damage(blast, scatter)
      // Each clump contains six triangles. Collapse the whole clump together.
      let changed = false
      for (let i = 0; i < blades.count; i += 18) {
        if (!blast.containsPoint(root.fromArray(rest, i * 3))) continue
        blades.array.fill(0, i * 3, (i + 18) * 3)
        changed = true
      }
      if (changed) blades.needsUpdate = true
    },
    reset() {
      for (const group of props) group.reset()
      blades.array.set(rest)
      blades.needsUpdate = true
    },
  }
}
