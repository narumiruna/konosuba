import * as T from "three"
import { height } from "../terrain"
import { additive, noiseShader, smooth, tau } from "./light"

// Engrave one reusable seal. Lines, inlaid runes and sun medallions share a radial grid.
function engraving() {
  const canvas = document.createElement("canvas")
  canvas.width = canvas.height = 1536
  const ink = canvas.getContext("2d")
  if (!ink) throw new Error("Cannot draw the spell seal")
  const c = ink
  c.translate(768, 768)
  c.scale(1.5, 1.5)
  c.strokeStyle = "white"
  c.lineJoin = "round"
  c.lineCap = "round"
  function ring(radius: number, weight: number, x = 0, y = 0) {
    c.beginPath()
    c.arc(x, y, radius, 0, tau)
    c.lineWidth = weight
    c.stroke()
  }
  function line(weight: number, ...points: number[]) {
    c.beginPath()
    c.moveTo(points[0], points[1])
    for (let i = 2; i < points.length; i += 2) c.lineTo(points[i], points[i + 1])
    c.lineWidth = weight
    c.stroke()
  }
  function around(count: number, engrave: (i: number) => void) {
    c.save()
    for (let i = 0; i < count; i++) {
      engrave(i)
      c.rotate(tau / count)
    }
    c.restore()
  }
  for (const [r, w] of [
    [459, 2],
    [448, 6],
    [435, 2],
    [378, 3],
    [368, 6],
    [344, 1.8],
    [260, 2],
    [177, 4],
    [168, 2],
    [75, 4],
    [61, 2],
  ])
    ring(r, w)
  around(144, (i) => line(i % 3 === 0 ? 3 : 1.7, 0, 459, 0, i % 3 === 0 ? 473 : 465))
  // Alternating spines and angular ligatures, with a diamond at every sixth glyph.
  around(72, (i) => {
    if (i % 6 === 0) {
      line(4, 0, 382, 13, 406, 0, 430, -13, 406, 0, 382)
      ring(4, 3, 0, 406)
      return
    }
    const bits = (i * 37) ^ (i >> 1)
    c.save()
    c.translate(0, 406)
    if (bits & 1) c.scale(-1, 1)
    line(4, -6, -17, -6, 17, 8, 7)
    line(3.5, bits & 2 ? -12 : -6, bits & 4 ? -9 : 0, 10, -16, bits & 8 ? 10 : -6, 4)
    if (bits & 16) line(3, 0, 0, 10, 15)
    c.restore()
  })
  around(6, () => {
    line(4, -302, -175, 0, 349, 302, -175)
    line(1.8, -283, -164, 0, 327, 283, -164)
    ring(142, 2.3, 0, 205)
    ring(37, 4, 0, 296)
    ring(28, 2, 0, 296)
    line(3, 0, 268, 11, 296, 0, 324, -11, 296, 0, 268)
    ring(6, 3, 0, 296)
    c.rotate(tau / 12)
    line(4, -19, 451, 0, 500, 19, 451)
    line(3, 0, 373, 0, 487)
    line(3, -46, 311, 0, 348, 46, 311)
    ring(10, 3, 0, 318)
  })
  around(12, (i) => {
    line(3, -18, 82, 0, i % 2 === 0 ? 167 : 134, 18, 82)
    line(2.5, 0, 77, 0, 114)
    line(3, -18, 188, 0, 227, 18, 188)
  })
  around(4, () => line(4, -10, 10, 0, 58, 10, 10))
  ring(15, 6)

  // Bake the gold core, orange penumbra and wide red bloom once, not every frame.
  const glow = document.createElement("canvas")
  glow.width = glow.height = canvas.width
  const g = glow.getContext("2d")
  if (!g) throw new Error("Cannot draw seal radiance")
  g.fillStyle = "black"
  g.fillRect(0, 0, 1536, 1536)
  g.globalCompositeOperation = "lighter"
  for (const [blur, color] of [
    [36, "#f20c03"],
    [13, "#fe2402"],
    [4, "#ff6e04"],
    [0, "#ffda72"],
  ] as const) {
    c.save()
    c.resetTransform()
    c.globalCompositeOperation = "source-in"
    c.fillStyle = color
    c.fillRect(0, 0, 1536, 1536)
    c.restore()
    g.filter = `blur(${blur}px)`
    g.drawImage(canvas, 0, 0)
  }
  const texture = new T.CanvasTexture(glow)
  texture.anisotropy = 4
  return texture
}

const vertexShader = `
  varying vec2 st;
  void main(){
    st = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
  }`

export function seals(scene: T.Scene, noise: T.Data3DTexture) {
  const etching = { value: engraving() }
  const field = { value: noise }
  const clock = { value: 0 }
  const disk = new T.PlaneGeometry(2, 2)
  const edge = new T.CylinderGeometry(0.92, 0.88, 0.25, 128, 1, true)
    .translate(0, 0.121, 0)
    .rotateX(Math.PI / 2)
  const axis = new T.Vector3(0, 0, 1)
  const up = new T.Vector3(0, 1, 0)
  const normal = new T.Vector3()
  function seal(withFlames = true) {
    const intensity = { value: 0 }
    const uniforms = { intensity, etching, field, clock }
    const plate = new T.Mesh(
      disk,
      additive({
        uniforms,
        vertexShader,
        fragmentShader: `
        varying vec2 st;
        uniform sampler2D etching;
        uniform float intensity, clock;
        void main(){
          vec2 p = st*2.-1.;
          float r = length(p);
          float wave = .5+.5*cos(6.*atan(p.y,p.x) + clock*3. - r*7.);
          vec3 light = texture2D(etching,st).rgb*(.85+.35*wave);
          light += vec3(1.,.13,.01)*(.22*exp(-12.*abs(r-.87)) + .18*exp(-3.*r));
          gl_FragColor = vec4(intensity*light,1.);
        }`,
      }),
    )
    if (withFlames) {
      const flames = new T.Mesh(
        edge,
        additive({
          uniforms,
          vertexShader,
          fragmentShader: `
        ${noiseShader}
        varying vec2 st;
        uniform float intensity, clock;
        void main(){
          float y = st.y;
          vec3 p = vec3(64.*st.x+y*.9, y*2.2-clock*3.6, clock*.8);
          p.x += noiseAt(p*.5)*1.5;
          float fire = (detail(p)-.29)*1.84 - y;
          vec3 light = mix(vec3(1.,.059,.003),vec3(1.,.7,.14),smoothstep(.34,.85,fire));
          gl_FragColor = vec4(light*intensity*smoothstep(-.04,.26,fire)*(1.-y)*1.16,1.);
        }`,
        }),
      )
      plate.add(flames)
    }
    scene.add(plate)
    return (
      center: T.Vector3,
      dir: T.Vector3,
      height: number,
      scale: number,
      rotation: number,
      power: number,
    ) => {
      plate.visible = power > 0.005
      if (!plate.visible) return
      plate.position.copy(center)
      plate.position.y += height
      plate.quaternion.setFromUnitVectors(axis, dir)
      plate.rotateZ(rotation)
      plate.scale.setScalar(scale)
      intensity.value = power
    }
  }
  const marker = seal(false)
  const center = new T.Vector3()
  const foot = seal()
  const focus = seal()
  const crown = [seal(), seal(), seal()]
  return (
    age: number,
    feet: T.Vector3,
    gem: T.Vector3,
    aim: T.Vector3,
    radius: number,
    strength: number,
    reduced: boolean,
    surface: T.Vector3,
    preview: number,
  ) => {
    const t = reduced ? 0 : age
    clock.value = t
    center.copy(aim).addScaledVector(surface, radius * (0.14 - 0.11 * Math.abs(surface.y)))
    marker(center, surface, 0, radius * 0.87, 0, preview * 0.36)
    const awaken = smooth(age, 0, 0.54)
    const rise = smooth(age, 0.5, 1.22)
    // Fit the seal to the slope of the road, including the descent into the ravine.
    if (strength > 0) {
      const { x, z } = feet
      normal
        .set(height(x - 1, z) - height(x + 1, z), 2, height(x, z - 1) - height(x, z + 1))
        .normalize()
    }
    foot(
      feet,
      normal,
      0.074,
      1.22 * (reduced ? 1 : 0.42 + 0.58 * awaken),
      t * 0.43,
      awaken * strength * 0.87,
    )
    normal.subVectors(aim, gem).normalize()
    focus(
      gem,
      normal,
      0,
      0.44 * (reduced ? 1 : 0.35 + 0.65 * rise),
      -1.12 * t,
      rise * strength * 0.81,
    )
    // Tip the array away from the caster so the engraving reads even from ground level.
    normal.subVectors(aim, feet).setY(0).normalize().multiplyScalar(0.14).add(up).normalize()
    for (let i = 0; i < crown.length; i++) {
      const start = 0.28 + i * 0.82
      const reveal = smooth(age, start, start + 0.65)
      const size = i === 1 ? 0.57 : i === 0 ? 0.87 : 1.03
      const speed = i === 1 ? -0.71 : 0.35 - i * 0.09
      crown[i](
        aim,
        normal,
        radius * (0.09 + i * 0.285),
        radius * size * (reduced ? 1 : 0.12 + 0.88 * reveal),
        t * speed + i * 0.7,
        reveal * strength * (0.78 + i * 0.14),
      )
    }
  }
}
