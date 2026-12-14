import * as T from "three"
import { duration, impact } from "../game"
import { additive, flame, gold, halo, noiseShader, smooth, type Trails } from "./light"

// Each lobe is a closed, displaced surface. Its own rolling noise field breaks up both
// the silhouette and the cooling front, so the same volume turns from plasma into ash.
function billows(parent: T.Group, noise: T.Data3DTexture) {
  const clock = { value: 0 }
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: true,
    uniforms: { field: { value: noise }, clock },
    vertexShader: `
      ${noiseShader}
      uniform float clock;
      varying vec3 samplePos, radial, local;
      varying float heat;
      void main(){
        float seed = float(gl_InstanceID)*7.81;
        samplePos = position*2.3 + vec3(seed, seed-clock*1.52, seed*.36);
        float swell = detail(samplePos);
        vec3 shell = position*(.78+.43*swell);
        vec4 p = instanceMatrix*vec4(shell,1.);
        radial = position;
        local = p.xyz;
        heat = instanceColor.r;
        gl_Position = projectionMatrix * modelViewMatrix * p;
      }`,
    fragmentShader: `
      ${noiseShader}
      uniform float clock;
      varying vec3 samplePos, radial, local;
      varying float heat;
      void main() {
        vec3 p = samplePos;
        float plume = detail(p);
        float folds = detail(p*2.5+plume*2.6);
        float fleck = noiseAt(p*17. + folds*4.);
        float ash = smoothstep(2.22,4.73,clock);
        float opacity = 1.-smoothstep(.08+plume*.45,.56+folds*.44,ash);
        if(opacity < .025) discard;
        vec3 n = normalize(radial);
        vec3 source = local - vec3(0.,.19+clock*.08,0.);
        float dist = length(source);
        float inward = -dot(n, normalize(source));
        float bright = dot(n,vec3(.28,.76,-.4));
        float chaos = (plume-.5)*1.17 + (folds-.5)*.91 + (fleck-.5)*.1;
        float h = heat + chaos + .15*inward - .51*dist;
        vec3 soot = mix(vec3(.105,.066,.129),vec3(.34,.265,.32),smoothstep(-.44,.55,chaos+bright*.42));
        soot += vec3(.34,.099,.031)*max(0.,inward+.34)*max(0.,1.-clock*.33);
        vec3 color = mix(soot, vec3(.50,.065,.049),smoothstep(-.12,.13,h));
        color = mix(color,vec3(.98,.125,.01),smoothstep(.1,.2,h));
        color = mix(color,vec3(1.,.45,.018),smoothstep(.23,.41,h));
        color = mix(color,vec3(1.,.82,.115),smoothstep(.42,.52,h));
        color = mix(color,vec3(1.,.98,.66),smoothstep(.53,.74,h));
        color = mix(color,vec3(1.),smoothstep(.7,1.06,h));
        // Backlight the rising ash with the last hot seams.
        color += vec3(.88,.22,.045)*smoothstep(.48,.84,folds)*smoothstep(-.62,-.1,h)*(1.-smoothstep(.0,.19,h));
        gl_FragColor = vec4(color,opacity);
      }`,
  })
  const count = 58
  const cloud = new T.InstancedMesh(new T.SphereGeometry(1, 24, 17), material, count)
  cloud.frustumCulled = false
  cloud.renderOrder = 1
  cloud.instanceMatrix.setUsage(T.DynamicDrawUsage)
  const color = new T.Color()
  const shape = new T.Matrix4()
  const lobes = Array.from({ length: count }, (_, i) => {
    const a = i * 2.4
    const low = i > 34
    const core = i === 0
    const r = core ? 0 : low ? 0.62 + 0.48 * Math.random() : 0.27 + 0.45 * Math.random()
    const y = core ? 0.08 : low ? Math.random() * 0.23 - 0.17 : Math.sin(1.27 * i) * 0.42 + 0.19
    const size = core ? 0.58 : low ? 0.14 + 0.18 * Math.random() : 0.26 + 0.265 * Math.random()
    const delay = core ? -0.065 : Math.random() * 0.18 + (low ? 0.06 : 0)
    return {
      x: Math.cos(a) * r,
      y,
      z: Math.sin(a) * r,
      size,
      delay,
      rise: low ? 0.09 : 0.14 + 0.17 * Math.random(),
      fuel: core ? 0.22 : Math.random() * 0.26 - 0.12,
    }
  })
  parent.add(cloud)
  return (t: number, reduced: boolean) => {
    clock.value = t
    for (let i = 0; i < count; i++) {
      const b = lobes[i]
      const u = Math.max(0, t - b.delay)
      const expansion = 1 - Math.exp(-u * (reduced ? 1.82 : 3.65))
      const growth = 1 - Math.exp(-u * (reduced ? 3 : 6))
      const r = b.size * growth * (1 + 0.14 * u)
      shape.makeScale(r, r * (1 + 0.18 * expansion), r)
      shape.setPosition(b.x * expansion, b.y * expansion + u * b.rise, b.z * expansion)
      cloud.setMatrixAt(i, shape)
      const temp = 1.17 + b.fuel + 0.59 * Math.exp(-u * 8) - 0.45 * u
      cloud.setColorAt(i, color.setRGB(temp, 0, 0))
    }
    cloud.instanceMatrix.needsUpdate = true
    if (cloud.instanceColor) cloud.instanceColor.needsUpdate = true
  }
}

function shock(parent: T.Group) {
  const power = { value: 0 }
  const ring = new T.Mesh(
    new T.RingGeometry(0.68, 1, 160).rotateX(-Math.PI / 2),
    additive({
      uniforms: { power },
      vertexShader: `varying vec2 p;
      void main(){p=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 p; uniform float power;
      void main(){
        float d=length(p);
        float ridge=abs(d-.935);
        float white=exp(-240.*ridge)+.5*exp(-350.*abs(d-.89));
        vec3 glow=vec3(1.,.32,.036)*exp(-34.*ridge)+vec3(1.,.96,.62)*white;
        glow *= 1.-smoothstep(.95,1.,d);
        gl_FragColor=vec4(power*glow,1.);
      }`,
    }),
  )
  parent.add(ring)
  ring.renderOrder = 3
  return (t: number, y: number, reduced: boolean) => {
    ring.visible = t > 0 && t < 1.54 && !reduced
    ring.scale.setScalar(0.1 + 3.4 * (1 - Math.exp(-t * 1.77)))
    ring.position.y = y + 0.04 * t
    power.value = 1.6 * (1 - smooth(t, 0.28, 1.54))
  }
}

export function explosion(scene: T.Scene, field: T.Data3DTexture, streak: Trails) {
  const group = new T.Group()
  scene.add(group)
  const cloud = billows(group, field)
  const wave = shock(group)
  const second = shock(group)
  const glow = halo(scene, 0xff520c)
  const flash = halo(scene, 0xffd787, 0.6)
  const jets = Array.from({ length: 370 }, (_, i) => {
    const a = i * 2.4
    const speed = 0.48 + Math.random() * 1.53
    return {
      x: Math.cos(a) * speed,
      z: Math.sin(a) * speed,
      y: Math.random() * 2 - 0.39,
      delay: Math.random() * 0.36,
      width: 0.012 + Math.random() * 0.059,
      life: 1.3 + Math.random() * 2.8,
    }
  })
  return (age: number, aim: T.Vector3, radius: number, camera: T.Camera, reduced: boolean) => {
    group.visible = age >= 0 && age < duration - impact
    const t = Math.max(0, age)
    const front = radius * Math.min(1.27, 0.33 + t * 2.9)
    const light = group.visible ? 1 - smooth(t, 0.28, 2.38) : 0
    glow(aim, camera, radius * 3, light * 0.69, front)
    flash(aim, camera, radius * 3.6, reduced ? 0 : light * 1.8 * Math.exp(-5 * t), front)
    if (!group.visible) return
    group.position.copy(aim)
    group.scale.setScalar(radius)
    cloud(t, reduced)
    wave(t, 0.04, reduced)
    second(t - 0.22, 0.42, reduced)
    if (reduced) return
    for (let i = 0; i < jets.length; i++) {
      const b = jets[i]
      const jet = i < 51
      // Needle-shaped bursts break through the first fireball before the slower embers fall.
      if (i < 72 && t < 0.91) {
        const progress = smooth(t, 0, 0.65)
        const end = 0.16 + 1.71 * progress
        const start = end * smooth(t, 0.23, 1.01)
        const width = (0.024 + b.width) * radius * progress
        const power = 1.66 * (1 - smooth(t, 0.25, 0.91))
        streak.line(i % 3 === 0 ? flame : gold)
        for (let j = 0; j < 4; j++) {
          const d = start + ((end - start) * j) / 3
          streak.point(
            aim.x + b.x * radius * d,
            aim.y + (b.y - 0.45) * radius * d,
            aim.z + b.z * radius * d,
            width * (1 - j / 3),
            power * (1 - j * 0.29),
          )
        }
      }
      const age = t - b.delay
      const life = jet ? b.life * 0.44 : b.life
      if (age <= 0 || age >= life) continue
      const fade = 1 - smooth(age, life * 0.51, life)
      const segments = jet ? 18 : 3
      streak.line(jet ? flame : gold)
      for (let k = 0; k <= segments; k++) {
        const q = k / segments
        const u = Math.max(0.001, age - (1 - q) * (jet ? 0.54 : 0.04))
        const d = 1.25 * (1 - Math.exp(-2.63 * u))
        const arc = b.y * d - 0.56 * u * u + (jet ? 0 : 0.45 * u)
        const wiggle = Math.sin(17 * u + i) * 0.028
        const w = jet ? b.width * (0.76 + q + wiggle * 14) : b.width * 0.55
        streak.point(
          aim.x + radius * b.x * d,
          aim.y + radius * (arc + wiggle),
          aim.z + radius * b.z * d,
          radius * w * (k === segments ? 0.02 : q),
          fade * (jet ? 1.45 : 1.24) * q,
        )
      }
    }
  }
}
