import * as T from "three"
import { breakableCastle, type Section } from "./ruins"

const { sin, cos, PI } = Math
const tau = PI * 2
const V = T.Vector3
const color = (hex: number, shade = 1) => new T.Color(hex).multiplyScalar(shade)
const stone = color(0x829dc7)
const trim = color(0xbacadf)
const shade = color(0x414d76)
const slate = color(0x2f406b)
const iron = color(0x19203f)
const gilt = color(0xe99449)
const rim = color(0xff9953, 2.3)
const red = color(0xb51835)

// Tileable stone grain. The same noise is stretched along the bedding planes of
// the crag, but cut into staggered ashlar courses on the curtain wall.
function stoneTexture(cliff: boolean) {
  const size = 256
  const pixels = new Uint8Array(size * size * 4)
  const cells = new Float32Array(size * size)
  let state = 198
  for (let i = 0; i < cells.length; i++) {
    state = (state * 16807) % 2147483647
    cells[i] = state / 2147483647
  }
  function noise(x: number, y: number, cols: number, rows: number) {
    const ix = Math.floor(x)
    const iy = Math.floor(y)
    const sample = (u: number, v: number) => cells[(v & (rows - 1)) * size + (u & (cols - 1))]
    return T.MathUtils.lerp(
      T.MathUtils.lerp(sample(ix, iy), sample(ix + 1, iy), x - ix),
      T.MathUtils.lerp(sample(ix, iy + 1), sample(ix + 1, iy + 1), x - ix),
      y - iy,
    )
  }
  for (let i = 0; i < cells.length; i++) {
    const u = (i % size) / size
    const v = Math.floor(i / size) / size
    const warp = noise(8 * u, 8 * v, 8, 8) - 0.5
    const x = u + warp * (cliff ? 0.06 : 0.01)
    const y = v + warp * (cliff ? 0.07 : 0.01)
    const grain = noise(64 * x, cliff ? 16 * y : 64 * y, 64, cliff ? 16 : 64)
    let t = 175 + 32 * grain + 24 * cells[i]
    if (cliff) {
      const fault = noise(32 * x, 4 * y, 32, 4) + grain * 0.5
      t =
        95 + 96 * fault + 38 * grain + 22 * cells[i] + (fault > 0.94 ? 25 : fault < 0.49 ? -28 : 0)
    } else {
      const row = Math.floor(y * 16)
      const col = x * 8 + (row & 1) * 0.5
      const block = cells[(row & 15) * size + (Math.floor(col) & 7)]
      const seam = y * 16 - row < 0.08 || col - Math.floor(col) < 0.043
      t += block * 50 - (seam ? 45 : 0)
    }
    pixels.fill(T.MathUtils.clamp(t, 0, 255), i * 4, i * 4 + 3)
    pixels[i * 4 + 3] = 255
  }
  const map = new T.DataTexture(pixels, size, size)
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.magFilter = T.LinearFilter
  map.minFilter = T.LinearMipmapLinearFilter
  map.generateMipmaps = true
  map.needsUpdate = true
  return map
}

// Emit directly into material batches. Separate face vertices preserve sharp creases.
class Batch {
  positions: number[] = []
  colors: number[] = []
  indices: number[] = []

  vertex(p: T.Vector3, c: T.Color) {
    this.positions.push(p.x, p.y, p.z)
    this.colors.push(c.r, c.g, c.b)
    return this.positions.length / 3 - 1
  }

  tri(a: T.Vector3, b: T.Vector3, c: T.Vector3, t: T.Color, u = t, v = t) {
    this.indices.push(this.vertex(a, t), this.vertex(b, u), this.vertex(c, v))
  }

  quad(a: T.Vector3, b: T.Vector3, c: T.Vector3, d: T.Vector3, t: T.Color, u = t, v = u, w = v) {
    const i = this.vertex(a, t)
    this.vertex(b, u)
    this.vertex(c, v)
    this.vertex(d, w)
    this.indices.push(i, i + 1, i + 2, i, i + 2, i + 3)
  }

  mesh(material: T.Material) {
    const g = new T.BufferGeometry()
    g.setAttribute("position", new T.Float32BufferAttribute(this.positions, 3))
    g.setAttribute("color", new T.Float32BufferAttribute(this.colors, 3))
    g.setIndex(this.indices)
    if (material instanceof T.MeshLambertMaterial) {
      g.computeVertexNormals()
      if (material.map) {
        const normals = g.getAttribute("normal")
        const uv = new Float32Array(normals.count * 2)
        for (let i = 0; i < normals.count; i++) {
          const x = this.positions[i * 3]
          const y = this.positions[i * 3 + 1]
          const z = this.positions[i * 3 + 2]
          const side = Math.abs(normals.getX(i)) > Math.abs(normals.getZ(i))
          uv[i * 2] = (side ? z : x) / 6
          uv[i * 2 + 1] = (Math.abs(normals.getY(i)) > 0.82 ? (side ? x : z) : y) / 5
        }
        g.setAttribute("uv", new T.BufferAttribute(uv, 2))
      }
    }
    this.positions.length = 0
    this.indices.length = 0
    this.colors.length = 0
    return new T.Mesh(g, material)
  }
}

/** Adds the raycastable fortress. Call update with elapsed time in seconds. */
export function createCastle(scene: T.Scene) {
  const group = new T.Group()
  group.name = "fortress"
  // Model x and y are world coordinates. Model z measures distance from the plateau centre.
  group.position.z = -102
  let solid = new Batch()
  const glass = new Batch()
  const glow = new Batch()
  const cloth = new Batch()
  // Keep one draw call per material, but remember which faces belong to each building.
  const sections: Section[] = []
  function boundary() {
    sections.push({
      vertex: solid.positions.length / 3,
      details: [glass.indices.length, glow.indices.length, cloth.indices.length],
    })
  }
  let seed = 41615
  function rand() {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  function at(x: number, y: number, z: number, a: number, r: number) {
    return new V(x + sin(a) * r, y, z + cos(a) * r)
  }
  function block(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    t: T.Color,
    a = 0,
  ) {
    const side = new V((cos(a) * w) / 2, 0, (-sin(a) * w) / 2)
    const front = new V((sin(a) * d) / 2, 0, (cos(a) * d) / 2)
    const p = new V(x, y - h / 2, z)
    const pts = [
      p.clone().sub(side).add(front),
      p.clone().add(side).add(front),
      p.clone().add(side).sub(front),
      p.clone().sub(side).sub(front),
    ]
    const top = pts.map((v) => new V(v.x, v.y + h, v.z))
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4
      const c = t.clone().lerp(rim, Math.max(0, -sin(a + (i * PI) / 2)) ** 4 * 0.18)
      solid.quad(
        pts[i],
        pts[j],
        top[j],
        top[i],
        c.clone().multiplyScalar(h > 2 ? 0.45 : 0.78),
        c.clone().multiplyScalar(h > 2 ? 0.45 : 0.78),
        c,
        c,
      )
    }
    solid.quad(top[0], top[1], top[2], top[3], t)
    solid.quad(pts[3], pts[2], pts[1], pts[0], t.clone().multiplyScalar(0.5))
  }

  // The bottom and top edges of each lathed course can have different colours.
  function course(
    x: number,
    z: number,
    n: number,
    b: number,
    r: number,
    y: number,
    s: number,
    t: T.Color,
    u = t,
  ) {
    const step = tau / n
    for (let i = 0; i < n; i++) {
      const a = (i - 0.5) * step
      const e = a + step
      const sun = Math.max(0, -sin(i * step - 0.16)) ** 10
      const c = t.clone().lerp(rim, sun * 0.17)
      const d = u.clone().lerp(rim, sun * (u === iron ? 0.47 : 0.61))
      const l = at(x, b, z, a, r)
      const m = at(x, b, z, e, r)
      const h = at(x, y, z, e, s)
      if (!r) solid.tri(l, h, at(x, y, z, a, s), c, d, d)
      else if (!s) solid.tri(l, m, h, c, c, d)
      else solid.quad(l, m, h, at(x, y, z, a, s), c, c, d, d)
    }
  }

  // A shallow vault of warm light sits against each lit opening, not the camera.
  function halo(p: T.Vector3, a: number, w: number, h: number, power: number) {
    const dark = color(0)
    const c = color(0xff5309, power * 0.6)
    const mid = at(p.x, p.y, p.z, a, w * 0.26)
    const edge = (b: number) =>
      new V(p.x + cos(a) * w * cos(b), p.y + h * sin(b), p.z - sin(a) * w * cos(b))
    const dim = c.clone().multiplyScalar(0.038)
    for (let i = 0; i < 12; i++) {
      const l = edge((i * tau) / 12)
      const r = edge(((i + 1) * tau) / 12)
      const u = mid.clone().lerp(l, 0.52)
      const v = mid.clone().lerp(r, 0.52)
      glow.tri(mid, u, v, c, dim, dim)
      glow.quad(u, l, r, v, dim, dark, dark, dim)
    }
  }

  function windowAt(p: T.Vector3, a: number, w: number, h: number, lit: boolean) {
    const point = (x: number, y: number, z: number) =>
      new V(p.x + cos(a) * x + sin(a) * z, p.y + y, p.z - sin(a) * x + cos(a) * z)
    function arch(batch: Batch, r: number, b: number, top: number, z: number, t: T.Color, u = t) {
      const spring = top - r * 1.45
      const l = point(-r, spring, z)
      const m = point(r, spring, z)
      const v = point(-r * 0.78, top - r * 0.7, z)
      const k = point(r * 0.78, top - r * 0.7, z)
      batch.quad(point(-r, b, z), point(r, b, z), m, l, t, t, u, u)
      batch.quad(l, m, k, v, u)
      batch.tri(v, k, point(0, top, z), u)
    }
    arch(solid, w * 0.74, -0.09, h + 0.16, 0.035, trim, stone)
    arch(solid, w * 0.63, -0.05, h + 0.08, 0.06, iron)
    if (!lit) return
    arch(glass, w / 2, 0, h, 0.085, color(0xff6318), color(rand() < 0.6 ? 0xffdc71 : 0xffb545))
    if (w > 0.38) {
      const base = point(0, -0.06, 0.07)
      block(base.x, base.y, base.z, w * 1.66, 0.14, 0.21, trim, a)
      const cross = point(0, h * 0.68, 0.1)
      block(cross.x, cross.y, cross.z, w, 0.055, 0.04, iron, a)
      if (w > 0.51) {
        const bar = point(0, h * 0.48, 0.1)
        block(bar.x, bar.y, bar.z, 0.046, h * 0.96, 0.045, shade, a)
      }
    }
    halo(point(0, h * 0.49, 0.11), a, w * 2.73, h * 1.31, 0.47)
  }

  function pennant(x: number, y: number, z: number, length: number) {
    const h = length * 0.43
    course(x, z, 6, y - 0.32, 0.065, y + h + 0.32, 0.038, gilt)
    course(x, z, 6, y + h + 0.2, 0.11, y + h + 0.58, 0, gilt, trim)
    const start = cloth.positions.length / 3
    for (let i = 0; i <= 16; i++) {
      const f = i / 16
      const notch = Math.max(0, f - 0.68) * 0.85
      for (let j = 0; j <= 4; j++) {
        const v = j / 4
        const u = f - (1 - Math.abs(2 * v - 1)) * notch
        const t = color(j === 4 ? 0xff6547 : j === 0 ? 0x840e36 : 0xe31e38)
        const k = cloth.vertex(
          new V(x + u * length, y + h * (0.5 + (v - 0.5) * (1 - u * 0.46)), z),
          t,
        )
        if (i && j) cloth.indices.push(k - 6, k - 1, k, k - 6, k, k - 5)
      }
    }
    flags.push({ start, end: cloth.positions.length / 3, x, length })
  }
  const flags: { start: number; end: number; x: number; length: number }[] = []

  function spire(x: number, z: number, y: number, r: number, tip: number, flag = 0) {
    const n = r > 1.7 ? 16 : 10
    const h = tip - y
    course(x, z, n, y - 0.12, 0, y, r, iron)
    course(x, z, n, y, r, y + 0.14, r, shade, trim)
    course(x, z, n, y + 0.14, r, y + h * 0.23, r * 0.65, slate, slate)
    course(x, z, n, y + h * 0.23, r * 0.68, y + h * 0.77, r * 0.14, slate, iron)
    course(x, z, n, y + h * 0.77, r * 0.166, y + h * 0.8, r * 0.157, gilt, trim)
    course(x, z, n, y + h * 0.8, r * 0.157, tip, 0, slate)
    if (r > 1.45) {
      // Lead seams and gilded lightning rods catch the last light.
      for (let i = 0; i < n; i += 2) {
        const a = ((i - 0.5) * tau) / n
        const b = at(x, y + h * 0.22, z, a, r * 0.689)
        const v = at(x, y + h * 0.78, z, a, r * 0.155)
        const edge = new V(0.069 * cos(a), 0, -0.069 * sin(a))
        solid.quad(b, b.clone().add(edge), v.clone().add(edge), v, sin(a) < -0.6 ? rim : shade)
      }
      course(x, z, n, y + h * 0.23, r * 0.684, y + h * 0.23 + 0.057, r * 0.681, shade)
      course(x, z, n, y + 0.14, r * 1.012, y + 0.225, r * 0.994, trim, shade)
    }
    if (flag) pennant(x, tip - 0.14, z, flag)
    else course(x, z, 5, tip - 0.3, 0.055, tip + 0.36, 0, gilt)
  }

  function tower(x: number, z: number, r: number, y: number, tip = 0, flag = 0, base = 13.6) {
    boundary()
    const n = r > 2 ? 16 : 12
    const step = tau / n
    const end = y - 0.76
    course(x, z, n, base, r * 1.12, base + 0.88, r, shade, stone)
    course(x, z, n, base + 0.88, r, end, r, shade, stone)
    course(x, z, n, end, r, y - 0.35, r * 1.16, iron, stone)
    course(x, z, n, y - 0.35, r * 1.16, y, r * 1.16, stone, trim)
    course(x, z, n, y, r * 1.16, y, 0, shade)
    for (let i = 0; i < n; i++) {
      const a = step * i
      const p = at(x, y, z, a, r * 1.045)
      block(p.x, y + 0.28, p.z, r * step * 0.6, 0.58, 0.38, stone, a)
      block(p.x, y - 0.48, p.z, 0.19, 0.62, 0.39, trim, a)
      if (!tip) block(p.x, y + 0.58, p.z, r * step * 0.64, 0.095, 0.45, trim, a)
    }
    for (let j = 0; end - 2.35 - j * 3 > base + 0.65; j++) {
      const b = end - 2.35 - j * 3
      if (j === 0) course(x, z, n, b - 0.24, r * 1.04, b - 0.08, r * 1.04, shade, trim)
      for (let i = 0; i < n; i += 2) {
        const a = i * step
        const lit = rand() < (j ? 0.31 : 0.8) || (!j && i === 0)
        if (z === 15.85 && !i && !j) continue
        windowAt(
          at(x, b, z, a, r * cos(step / 2)),
          a,
          Math.min(0.55, r * 0.29) * (j ? 0.7 : 1),
          j ? 1.08 : 1.55,
          lit,
        )
      }
    }
    if (tip) spire(x, z, y + 0.33, r * 1.21, tip, flag)
  }

  function wall(x: number, z: number, u: number, v: number, y: number) {
    boundary()
    const d = Math.hypot(u - x, v - z)
    const a = Math.atan2(z - v, u - x)
    function piece(
      offset: number,
      b: number,
      depth: number,
      w: number,
      h: number,
      thick: number,
      c: T.Color,
    ) {
      block(
        x + offset * cos(a) + depth * sin(a),
        b,
        z - offset * sin(a) + depth * cos(a),
        w,
        h,
        thick,
        c,
        a,
      )
    }
    piece(d / 2, (y + 13) / 2, 0, d, y - 13, 1.45, stone)
    piece(d / 2, y - 0.54, 0, d, 0.35, 1.77, shade)
    piece(d / 2, y - 0.19, 0, d, 0.4, 1.94, trim)
    const count = Math.round(d / 1.12)
    for (let i = 0; i < count; i++) {
      const s = (d * i) / count
      piece(s, y + 0.37, 0.55, 0.61, 0.77, 0.83, stone)
      piece(s, y + 0.8, 0.55, 0.69, 0.1, 0.91, trim)
      piece(s, y - 0.68, 0.81, 0.29, 0.52, 0.34, stone)
      if (i % 4 === 0) {
        piece(s, (y + 12.7) / 2, 0.78, 0.65, y - 13.6, 0.66, stone)
        piece(s, y - 1, 0.81, 0.75, 0.17, 0.78, trim)
        piece(s, 14.6, 0.78, 0.86, 1.26, 0.88, shade)
      }
      if (i % 2) piece(s, y - 1.5, 0.75, 0.115, 0.66, 0.05, iron)
      if (i % 4 === 2) {
        windowAt(
          new V(x + s * cos(a) + 0.74 * sin(a), y - 2.68, z - s * sin(a) + 0.74 * cos(a)),
          a,
          0.29,
          1.04,
          rand() < 0.55,
        )
      }
    }
  }

  // Great hall, with a tall gable and recessed tracery on the south end.
  function hall(x: number, z: number, w: number, d: number, y: number, tip: number) {
    boundary()
    block(x, (y + 14) / 2, z, w, y - 14, d, stone)
    block(x, y - 0.23, z, w + 0.5, 0.42, d + 0.45, trim)
    const front = z + d / 2
    const l = new V(x - w / 2 - 0.28, y, front + 0.3)
    const r = new V(x + w / 2 + 0.28, y, front + 0.3)
    const v = new V(x, tip, front + 0.3)
    const back = new V(0, 0, -d - 0.6)
    const m = l.clone().add(back)
    const n = r.clone().add(back)
    const k = v.clone().add(back)
    solid.tri(l, r, v, stone)
    solid.tri(n, m, k, stone)
    solid.quad(l, v, k, m, slate)
    solid.quad(v, r, n, k, slate)
    block(x, tip, z, 0.24, 0.25, d + 0.82, trim)
    for (const side of [-1, 1]) {
      const p = new V(x + side * (w / 2 + 0.26), y - 0.36, front + 0.36)
      const q = new V(x, tip + 0.36, front + 0.36)
      solid.quad(p, q, q.clone().add(new V(0, -0.54, 0)), p.clone().add(new V(0, -0.54, 0)), trim)
      for (let i = 0; i < 4; i++) {
        const depth = z + ((i - 1.5) * d) / 4
        block(x + (side * w) / 2, (y + 14) / 2, depth, 0.62, y - 14, 0.5, trim)
        spire(x + (side * w) / 2, depth, y, 0.48, y + 1.75)
      }
    }
    for (let i = -2; i <= 2; i++) {
      windowAt(new V(x + i * w * 0.16, y - 3.8, front), 0, 0.68, 2.74, true)
    }
    for (let i = -1; i <= 1; i++)
      windowAt(
        new V(x + i * 0.97, y + 0.12, front + 0.3),
        0,
        0.46,
        (tip - y) * 0.61 - Math.abs(i) * 0.76,
        true,
      )
  }

  // The keep steps down asymmetrically from the high lantern to the outer wards.
  hall(17, -2, 13, 10, 23.9, 28.5)
  for (let i = -3; i <= 3; i++) {
    windowAt(new V(17 + i * 1.37, 19.2, -7), PI, 0.58, 3.28, true)
    windowAt(
      new V(17 + i * 1.37, 24.45, -7.3),
      PI,
      0.5,
      2.84 - 0.56 * Math.abs(i),
      Math.abs(i) <= 1,
    )
  }
  hall(9.69, 3, 5.5, 7, 23.65, 27.78)
  hall(23, 4, 5.45, 7, 22, 25.8)
  tower(19, 3, 2.49, 30.7, 38, 3.72)
  for (const side of [-1, 1]) {
    const x = 19 + side * 2.32
    course(x, 3, 8, 26.8, 0, 28.2, 0.62, shade, trim)
    course(x, 3, 8, 28.2, 0.62, 31.18, 0.62, stone, trim)
    spire(x, 3, 31.18, 0.8, 34.12)
  }
  tower(5.35, -2, 1.98, 25.7, 31.8, 2.75)
  tower(27.6, -2, 1.83, 26.5, 32.8, 2.31)
  tower(12.8, -5, 1.41, 27.8, 33.35)
  tower(23.4, -5, 1.23, 28.3, 33.4)
  tower(14.82, 5.2, 1.35, 26.1, 31.45)
  tower(22.68, 4.2, 1.4, 26, 30.58)
  tower(7.7, 6, 1.41, 22.6, 26)
  tower(30.4, 4.1, 1.64, 22.2, 26.4)
  const ward = [
    [1, 10],
    [10, 15],
    [16, 15],
    [25, 13],
    [34, 7],
    [32, -8],
    [24, -14],
    [6, -13],
    [-2, -3],
    [1, 10],
  ]
  for (let i = 1; i < ward.length; i++) {
    const [x, z] = ward[i - 1]
    const [u, v] = ward[i]
    wall(x, z, u, v, i === 1 ? 18.9 : 18)
  }
  tower(-2, -3, 1.92, 18.8)
  tower(1, 10, 1.87, 20.7, 25, 2)
  tower(25, 13, 1.76, 19.9)
  tower(34, 7, 2.1, 20.75, 25.3, 2.36)
  tower(32, -8, 1.69, 19.8)
  tower(24, -14, 1.47, 20.3, 24.2)
  tower(6, -13, 1.55, 20.4)

  // Portcullis, double archivolt and sunburst seal.
  tower(10, 15.85, 1.37, 21, 24.35)
  tower(16, 15.85, 1.37, 21, 24.35)
  boundary()
  block(13, 17.27, 15.93, 4.32, 6.94, 4.14, stone)
  block(13, 20.65, 15.93, 4.53, 0.36, 4.44, trim)
  for (let i = -3; i <= 3; i++) block(13 + i * 0.77, 21.1, 17.84, 0.41, 0.57, 0.55, stone)
  const gate = (t: number, r: number, z: number) =>
    new V(13 + r * sin(t), 16.86 + r * cos(t) * 1.32, z)
  for (let i = 0; i < 16; i++) {
    const a = ((i - 8) * PI) / 16
    const b = a + PI / 16
    solid.quad(
      gate(a, 2.11, 18.13),
      gate(b, 2.11, 18.13),
      gate(b, 1.59, 18.13),
      gate(a, 1.59, 18.13),
      i % 2 ? trim : stone,
    )
    solid.quad(
      gate(a, 1.59, 18.13),
      gate(b, 1.59, 18.13),
      gate(b, 1.39, 18.04),
      gate(a, 1.39, 18.04),
      iron,
    )
    glass.tri(
      gate(a, 1.39, 18.04),
      gate(b, 1.39, 18.04),
      gate(0, 0, 18.04),
      color(0xf57821),
      color(0xf57821),
      color(0x762830),
    )
  }
  glass.quad(
    new V(11.61, 14, 18.04),
    new V(14.39, 14, 18.04),
    new V(14.39, 16.86, 18.04),
    new V(11.61, 16.86, 18.04),
    color(0x291a30),
    color(0x291a30),
    color(0x762830),
    color(0x762830),
  )
  for (let i = -4; i <= 4; i++) {
    const h = 2.86 + 1.86 * Math.sqrt(1 - (i * 0.23) ** 2)
    block(13 + i * 0.32, 14 + h / 2, 18.1, 0.105, h, 0.1, iron)
  }
  for (const y of [14.85, 15.75, 16.8, 17.45]) block(13, y, 18.14, 2.8, 0.108, 0.13, iron)
  for (const side of [-1, 1]) {
    const x = 13 + side * 1.85
    block(x, 15.35, 18, 0.52, 3.04, 0.45, trim)
    block(x, 16.8, 18, 0.78, 0.27, 0.61, trim)
    block(x, 15.94, 18.33, 0.19, 0.92, 0.23, iron)
    windowAt(new V(x, 16.16, 18.49), 0, 0.33, 0.81, true)
    halo(new V(x, 16.55, 18.61), 0, 1.94, 2.6, 0.72)
    const u = 13 + side * 3.01
    block(u, 18.77, 17.39, 0.85, 2.7, 0.08, red)
    solid.tri(
      new V(u - 0.425, 17.43, 17.44),
      new V(u + 0.425, 17.43, 17.44),
      new V(u, 16.76, 17.44),
      red,
    )
    block(u, 20.1, 17.39, 1.07, 0.09, 0.13, gilt)
    block(u, 18.77, 17.46, 0.075, 1.73, 0.05, gilt)
    for (const dir of [-1, 1]) {
      const point = (dx: number, dy: number) => new V(u + dx * dir, 19 + dy, 17.49)
      solid.quad(point(0, 0.58), point(0.34, 0), point(0.19, 0), point(0, 0.28), gilt)
      solid.quad(point(0, -0.58), point(0.34, 0), point(0.19, 0), point(0, -0.28), gilt)
    }
    // Corner pinnacles and a peaked hood above the gate.
    const gable = (dx: number, dy: number) => new V(13 + side * dx, dy, 18.27)
    solid.tri(gable(0, 20.85), gable(2, 20.85), gable(0, 22.38), stone)
    solid.quad(gable(0, 22.38), gable(2, 20.85), gable(2.12, 20.98), gable(0, 22.65), trim)
    block(13 + 1.93 * side, 20.07, 18.23, 0.23, 1.87, 0.32, trim)
    spire(13 + 1.93 * side, 18.23, 21, 0.3, 22.16)
    for (let n = 0; n < 3; n++) {
      block(13 + side * (2.38 + n * 0.15), 14.25, 18.63 + n * 0.65, 0.36, 0.49, 0.7, trim)
    }
  }
  spire(13, 18.24, 22.48, 0.24, 23.24)
  block(13, 14, 19.25, 4.28, 0.17, 2.61, shade)
  for (let i = 0; i < 4; i++) {
    block(13, 13.93 - i * 0.22, 20.86 + i * 0.36, 3.92, 0.29, 0.42, stone)
  }
  for (let i = 0; i < 10; i++) {
    const a = (i * tau) / 10
    const p = (b: number, r: number) => new V(13 + cos(b) * r, 20.65 + sin(b) * r, 18.33)
    solid.quad(p(a, 0.79), p(a + 0.63, 0.79), p(a + 0.63, 0.59), p(a, 0.59), i % 2 ? stone : trim)
    glass.tri(p(a, 0.57), p(a + 0.54, 0.57), p(a, 0), gilt, gilt, trim)
  }
  halo(new V(13, 20.65, 18.36), 0, 1.56, 1.56, 0.43)

  boundary()
  const masonry = solid
  solid = new Batch()
  // The headland is undercut on the west. Each ring shares the same fault lines,
  // so the flakes bend with the cliff rather than forming a stack of terraces.
  const profile = [
    [14, 16, 22.9, 20.1],
    [13.56, 16, 23.4, 20.7],
    [12.46, 16, 23.65, 20.6],
    [10.22, 16, 23.55, 20.55],
    [7.7, 16.56, 23.28, 20],
    [2.4, 19.94, 20.99, 18.64],
    [-3.1, 22.02, 19.79, 18.36],
    [-8.2, 22.3, 20.08, 19.13],
    [-13.3, 23, 21.4, 20.83],
    [-20.3, 23, 24.3, 24.41],
    [-27.7, 23, 28.21, 28.5],
    [-36, 23, 32.5, 31.3],
  ]
  const count = 144
  const faults = Array.from({ length: count }, (_, i) => {
    const a = (i * tau) / count
    return {
      a: a + (rand() - 0.5) * 0.027,
      ripple:
        sin(8 * a + 0.84) * 0.56 + cos(13 * a) * 0.48 + sin(24 * a) * 0.51 + rand() * 1.4 - 0.67,
      lean: rand() - 0.5,
      tint: rand(),
    }
  })
  const rock = color(0x566b93)
  const seam = color(0x1e2243)
  const turf = color(0x2b4a56)
  const moss = color(0x668867)
  const layers = profile.map(([y, x, w, d], row) =>
    faults.map(({ a, ripple, lean }) => {
      const f = row <= 1 ? 0.32 : 1
      const off = (ripple + (rand() - 0.5) * (row < 2 ? 0.48 : 1.35)) * f
      const twist = sin(y * 0.21 + a * 5) * 0.019 + lean * 0.025
      const height =
        y +
        (row === 0 || row === profile.length - 1
          ? 0
          : (rand() - 0.5) * Math.min(row * 0.93, 3.6) + sin(a * 6 + y * 0.25) * f * 0.62)
      return new V(x + sin(a + twist) * (w + off), height, cos(a + twist) * (d + off))
    }),
  )
  function cragTone(a: number, c: T.Color, light: number) {
    const edge = Math.max(0, -sin(a)) ** 8
    return c
      .clone()
      .multiplyScalar(light)
      .lerp(rim, edge * 0.095 * light)
  }
  for (let i = 0; i < count; i++) {
    const k = (i + 1) % count
    const { a, tint, ripple } = faults[i]
    solid.tri(layers[0][i], layers[0][k], new V(16, 14, 0), turf, shade, turf)
    const base = layers[layers.length - 1]
    solid.tri(base[k], base[i], new V(23, -36, 0), seam)
    for (let j = 1; j < layers.length; j++) {
      const l = layers[j][i]
      const r = layers[j][k]
      const u = layers[j - 1][k]
      const v = layers[j - 1][i]
      const value = (0.48 + tint * 0.51 + rand() * 0.45) * (0.9 + 0.21 * ripple)
      const c = cragTone(a, j < 2 ? moss : j === 2 ? turf : rock, value * (j < 6 ? 0.84 : 1))
      const shadow = c.clone().lerp(seam, j < 4 ? 0.66 : 0.41)
      const highlight = c.clone().multiplyScalar(0.74 + rand() * 0.71)
      solid.tri(l, r, u, c, shadow, highlight)
      solid.tri(l, u, v, c.clone().multiplyScalar(0.77), highlight, shadow)
      // Long fissures cut across the larger facets.
      if (j > 2 && rand() < 0.54) {
        const shift = new V(0.075 * sin(a), 0, 0.075 * cos(a))
        const q = v.clone().add(shift)
        const s = l.clone().add(shift)
        solid.tri(s, q, q.clone().lerp(u.clone().add(shift), rand() * 0.3), seam, seam, shade)
      }
    }
  }

  function pine(x: number, y: number, z: number, h: number) {
    const foliage = color(rand() < 0.48 ? 0x172d45 : 0x214253)
    course(x, z, 4, y - 0.44, h * 0.043, y + h * 0.86, 0.02, iron)
    const lean = (rand() - 0.5) * h * 0.14
    for (let j = 0; j < 4; j++) {
      const f = j * 0.195
      const w = h * (0.233 - f * 0.187)
      const tip = new V(x + lean * (f + 0.3), y + h * (0.46 + f), z)
      const path = Array.from({ length: 10 }, (_, i) =>
        at(
          x + lean * f,
          y + h * (f + 0.12 + rand() * 0.059),
          z,
          (i * tau) / 10 + j,
          w * (i % 2 === 0 ? 0.55 : 0.86 + rand() * 0.26),
        ),
      )
      for (let i = 0; i < 10; i++) {
        const a = (i * tau) / 10 + j
        const c = cragTone(a, foliage, 0.6 + rand() * 0.6)
        solid.tri(path[i], path[(i + 1) % 10], tip, c, c, foliage)
      }
    }
  }
  // Clustered shrub crowns and loose hanging sprays on the exposed shelves.
  function thicket(p: T.Vector3, w: number) {
    const shade = color(0x1a3544)
    const leaf = color(0x365f54)
    for (let j = 0; j < 5; j++) {
      const c = at(p.x, p.y + w * (rand() - 0.32) * 0.48, p.z, j * 2.4, rand() * w * 0.85)
      const radius = w * (0.36 + rand() * 0.48)
      const crown = new V(c.x, c.y + radius * (0.44 + rand() * 0.45), c.z)
      const root = new V(c.x, c.y - radius * (1 + rand()), c.z)
      const ring = Array.from({ length: 6 }, (_, i) =>
        at(
          c.x,
          c.y + (rand() - 0.5) * radius * 0.36,
          c.z,
          (i * tau) / 6,
          radius * (0.7 + rand() * 0.34),
        ),
      )
      const light = rand() < 0.44 ? leaf : moss
      for (let i = 0; i < 6; i++) {
        const l = ring[i]
        const r = ring[(i + 1) % 6]
        solid.tri(l, r, crown, leaf, turf, light)
        solid.tri(r, l, root, leaf, turf, shade)
      }
    }
  }
  // Shattered outriders across the cliff face. Their lower points fall back
  // into the rock, leaving irregular shelves for small groups of trees.
  function shard(i: number, row: number, width: number, height: number, green: boolean) {
    const p = layers[row][i]
    const { a } = faults[i]
    const n = 7
    const low = layers.findIndex((layer) => layer[i].y <= p.y - height)
    const down = layers[low < 0 ? layers.length - 1 : low][i]
    const fall = new V().subVectors(down, p)
    fall.multiplyScalar(height / Math.max(0.1, -fall.y))
    const foot = p.clone().add(fall)
    foot.x -= width * 0.56 * sin(a)
    foot.z -= width * 0.56 * cos(a)
    const top = at(p.x, p.y, p.z, a, width * 0.13)
    const ring = (o: T.Vector3, w: number, h: number) =>
      Array.from({ length: n }, (_, k) => {
        const b = (k * tau) / n + a
        return at(o.x, o.y + (rand() - 0.5) * h, o.z, b, w * (0.64 + rand() * 0.46))
      })
    const edge = ring(top, width * 0.91, width * 0.36)
    const shoulderCentre = top.clone().lerp(foot, 0.25)
    // Follow the undercut on the west face instead of bridging across the air.
    if (sin(a) < -0.7 && row <= 5) {
      shoulderCentre.x = Math.max(shoulderCentre.x, layers[row + 1][i].x)
      foot.x = Math.max(foot.x, down.x + width)
    }
    const shoulder = ring(shoulderCentre, width, width * 0.76)
    if (p.z > 18 && Math.abs(p.x - 13) < 2.5) {
      for (const v of edge) v.y = Math.min(v.y, 13.54)
    }
    const bottom = ring(foot, width * 0.46, width)
    const point = at(foot.x, foot.y - height * 0.2, foot.z, a, -2.2)
    const tip = new V(top.x, top.y + width * 0.27, top.z)
    if (top.z > 18 && Math.abs(top.x - 13) < 2.5) tip.y -= 1.03
    const tone = cragTone(a, rock, 0.55 + rand() * 0.75)
    for (let k = 0; k < n; k++) {
      const m = (k + 1) % n
      const c = tone.clone().multiplyScalar(0.55 + rand() * 0.88)
      const u = green ? moss : trim.clone().multiplyScalar(0.52)
      solid.tri(edge[k], edge[m], tip, green ? turf : c, u, green ? moss : c)
      solid.quad(
        shoulder[k],
        shoulder[m],
        edge[m],
        edge[k],
        c,
        c,
        green ? turf : c,
        green ? moss : c,
      )
      solid.quad(
        bottom[k],
        bottom[m],
        shoulder[m],
        shoulder[k],
        seam,
        c,
        c,
        c.clone().multiplyScalar(1.22),
      )
      solid.tri(bottom[m], bottom[k], point, c, seam, seam)
    }
    if (green && row > 1) thicket(tip, width * 0.93)
    if (green && width > 1.28 && (row > 1 || Math.abs(sin(a)) > 0.66)) {
      const h = 1.55 + rand() * 2.5
      pine(top.x, top.y, top.z, h)
      if (rand() < 0.7) pine(top.x + 0.65, top.y - 0.15, top.z + 0.21, h * 0.72)
    }
  }
  for (let i = 0; i < count; i++) {
    if (i % 3 === 0) shard(i, 1, 1.06 + rand() * 1.31, 4.1 + rand() * 7.45, true)
    if (i % 2 === 0)
      shard(i, 2 + Math.floor(rand() * 5), 0.46 + rand() * 1.56, 3.5 + rand() * 8.5, rand() < 0.11)
    if (i % 4 === 0)
      shard(i, 6 + Math.floor(rand() * 3), 1.37 + rand() * 2.46, 6 + rand() * 6, true)
    if (i % 3 === 0) shard(i, 7 + ((i % 5) % 3), 1.44 + rand() * 1.88, 7.8, false)
    const { a } = faults[i]
    const p = layers[1][i]
    if (Math.abs(sin(a)) > 0.61 && rand() < 0.62) pine(p.x, p.y, p.z, 1.51 + rand() * 3.24)
    // Tufts breaking the clean lip of the plateau, with hanging ivy trails.
    if (p.z > 18 && p.x > 10.93 && p.x < 15.06) continue
    const u = at(p.x, p.y + 0.35, p.z, a, rand() * 0.81)
    const w = 0.64 + rand() * 1.13
    thicket(u, w)
    if (rand() < 0.55) thicket(at(u.x, u.y - w * 0.72, u.z, a, w * 0.42), w * 0.7)
    if (rand() < 0.36) pine(p.x, p.y, p.z, 1.21 + rand() * 1.5)
  }

  const surface = { vertexColors: true, side: T.DoubleSide }
  const walls = masonry.mesh(new T.MeshLambertMaterial({ ...surface, map: stoneTexture(false) }))
  group.add(walls)
  group.add(solid.mesh(new T.MeshLambertMaterial({ ...surface, map: stoneTexture(true) })))
  const windows = glass.mesh(new T.MeshBasicMaterial(surface))
  const bloom = glow.mesh(
    new T.MeshBasicMaterial({
      ...surface,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      fog: false,
    }),
  )
  bloom.material.forceSinglePass = true
  // Pick the opening itself, not the light in front of it.
  bloom.raycast = () => {}
  const banners = cloth.mesh(new T.MeshBasicMaterial(surface))
  const positions = banners.geometry.getAttribute("position")
  const rest = positions.array.slice()
  if (positions instanceof T.BufferAttribute) positions.setUsage(T.DynamicDrawUsage)
  group.add(windows, bloom, banners)
  scene.add(group)

  function update(time: number) {
    for (const { start, end, x, length } of flags) {
      for (let i = start; i < end; i++) {
        const u = (rest[3 * i] - x) / length
        const phase = 8.2 * u - time * 5 + x
        positions.setXYZ(
          i,
          rest[3 * i],
          rest[3 * i + 1] + u * length * (0.073 * sin(phase) - 0.09),
          rest[3 * i + 2] + u * length * (0.19 * cos(phase * 0.82) + 0.045 * sin(phase * 1.85)),
        )
      }
    }
    positions.needsUpdate = true
    bloom.material.opacity = 0.87 + 0.078 * sin(6 * time) + 0.042 * sin(10.3 * time)
  }
  update(0)
  const damage = breakableCastle(group.position, sections, walls, [windows, bloom, banners])
  return { group, update, ...damage }
}
