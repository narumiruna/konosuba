import * as T from "three"

const { smoothstep, lerp } = T.MathUtils
export const trail = { ravine: -23, forestEnd: 64 } as const
// Leave the original approach untouched; the new forest trail winds between two clearings.
export const pathX = (z: number) =>
  -z * 0.1 - 1.4 * Math.sin(z * 0.255) + 6 * smoothstep(z, 16, 25) * Math.sin((z - 16) * 0.125)
export const roadWidth = (z: number) =>
  2.05 +
  0.21 * Math.sin(z * 0.64) +
  0.13 * Math.sin(z * 1.7) +
  3 * (1 - smoothstep(Math.abs(z - 31), 2.4, 8.5)) +
  4 * (1 - smoothstep(Math.abs(z - 56), 3.5, 9))
export const trailHalfWidth = (z: number) => roadWidth(z) + 0.52
export const roadside = (x: number, z: number) => Math.abs(x - pathX(z)) - roadWidth(z)

// Share the same elevation function between the ground mesh, walking and props.
export function height(x: number, z: number) {
  const edge = roadside(x, z)
  const hill = smoothstep(edge, -0.28, 4.6)
  const slope =
    0.033 * z +
    0.13 * Math.sin(z * 0.37) -
    1.6 * smoothstep(-z, 3, 23) -
    28 * smoothstep(-z, 24, 56)
  return (
    slope +
    hill *
      (1.18 +
        0.52 * Math.sin(x * 1.4 + z * 0.34) +
        0.26 * Math.sin(z * 1.5) +
        0.135 * Math.sin(x * 4) * Math.sin(z * 3)) +
    0.028 * Math.sin(x * 2.2) * Math.sin(z * 1.65) +
    smoothstep(edge, 3, 24) * (5 + 3 * Math.sin(x * 0.29 + z * 0.22))
  )
}

export function randomSource(seed: number) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

export function makeGround(scene: T.Scene, soil: T.Texture) {
  soil.wrapS = soil.wrapT = T.MirroredRepeatWrapping
  soil.anisotropy = 4
  const land = new T.PlaneGeometry(2, 2, 80, 210)
  const pos = land.getAttribute("position")
  const uv = land.getAttribute("uv")
  const tint = new T.Float32BufferAttribute(new Float32Array(pos.count * 3), 3)
  const color = new T.Color()
  const earth = new T.Color(0xb2b0bb)
  const moss = new T.Color(0x487467)
  const random = randomSource(43598)
  for (let i = 0; i < pos.count; i++) {
    // Concentrate vertices along the winding, walkable portion of the road.
    const u = pos.getX(i)
    const v = -pos.getY(i)
    const z = v * 28 - 3 + (v < 0 ? 57 : 9) * v ** 9 + 48 * Math.max(0, v) ** 3
    const x = pathX(z) + 11 * u + 27 * u ** 5
    const edge = roadside(x, z) + random() * 0.48 - 0.26
    const shade =
      0.54 +
      0.27 * Math.sin(x * 1.1 + z * 0.77) +
      0.13 * Math.cos(z * 3.24 - x * 2.4) +
      random() * 0.12
    color
      .copy(earth)
      .lerp(moss, smoothstep(edge, -0.42, 0.57))
      .multiplyScalar(shade + 0.5 * Math.exp(-Math.abs(x) * 0.27))
    tint.setXYZ(i, color.r, color.g, color.b)
    pos.setXYZ(i, x, height(x, z), z)
    uv.setXY(i, x * 0.19 + z * 0.041, z * 0.19 - x * 0.041)
  }
  land.setAttribute("color", tint)
  land.computeVertexNormals()
  const ground = new T.Mesh(land, new T.MeshLambertMaterial({ map: soil, vertexColors: true }))
  ground.receiveShadow = true
  scene.add(ground)
  return ground
}

export function scorchMarks(ground: T.Mesh) {
  const vertices = ground.geometry.getAttribute("position")
  const colors = ground.geometry.getAttribute("color")
  const rest = colors.array.slice()
  const point = new T.Vector3()
  return {
    burn(blast: T.Sphere) {
      for (let i = 0; i < vertices.count; i++) {
        point.fromBufferAttribute(vertices, i)
        const d = point.distanceTo(blast.center) / blast.radius
        if (d >= 1) continue
        const ash = 0.13 + 0.07 * Math.sin(2 * point.x + point.z) + 0.05 * Math.cos(4 * point.z)
        const shade = lerp(ash, 1, smoothstep(d + ash * 0.45, 0.36, 1.03))
        for (let c = 0; c < 3; c++) {
          const k = i * 3 + c
          colors.array[k] = Math.min(colors.array[k], rest[k] * shade)
        }
      }
      colors.needsUpdate = true
    },
    reset() {
      colors.array.set(rest)
      colors.needsUpdate = true
    },
  }
}

export function ranges(scene: T.Scene) {
  const ridges = []
  const random = randomSource(4958)
  for (const [layer, radius] of [105, 164, 235, 313].entries()) {
    const slices = 560
    const rows = 5
    const geo = new T.PlaneGeometry(1, 1, slices, rows)
    const pos = geo.getAttribute("position")
    const colors = new T.Float32BufferAttribute(new Float32Array(pos.count * 3), 3)
    const peaks = new T.Color([0x2a3153, 0x3d456b, 0x555075, 0x756489][layer])
    const mist = new T.Color([0x99758c, 0xc88199, 0xe894a0, 0xffaaa0][layer])
    for (let i = 0; i <= slices; i++) {
      const a = (i * Math.PI * 2) / slices
      const f = a * 4 + layer * 18
      const skyline =
        0.03 * Math.sin(f) +
        0.035 * Math.sin(a * 11 + layer * 6) +
        0.016 * Math.sin(f * 5) +
        0.009 * Math.sin(a * 57) +
        random() * 0.022
      const top = radius * (skyline + (layer - 1) * 0.042 + 0.003)
      const spine = radius * (1 + Math.sin(a * 7) * 0.05 + Math.cos(a * 16) * 0.04)
      for (let j = 0; j <= rows; j++) {
        const k = j * (slices + 1) + i
        const t = j / rows
        const r = spine - 25 * t + random() * 3
        const h = lerp(top, -55, t) + random() * 0.8
        const c = peaks
          .clone()
          .lerp(mist, smoothstep(-h, -15, 28) * 0.75)
          .multiplyScalar(0.88 + random() * 0.18 + 0.13 * Math.sin(f * 5))
        colors.setXYZ(k, c.r, c.g, c.b)
        pos.setXYZ(k, r * Math.sin(a), h, -r * Math.cos(a))
      }
    }
    geo.setAttribute("color", colors)
    const ridge = new T.Mesh(
      geo,
      new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }),
    )
    scene.add(ridge)
    ridges.push(ridge)
  }
  return ridges
}
