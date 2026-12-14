import * as T from "three"

export const tau = 2 * Math.PI
export const smooth = T.MathUtils.smoothstep

// All emissive shaders use display-referred palettes for the game's untonemapped sRGB canvas.
export function additive(parameters: T.ShaderMaterialParameters) {
  return new T.ShaderMaterial({
    blending: T.AdditiveBlending,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    forceSinglePass: true,
    ...parameters,
  })
}

export function noiseVolume() {
  const bytes = new Uint8Array(32 ** 3)
  for (let i = 0; i < bytes.length; i++) bytes[i] = Math.random() * 256
  const noise = new T.Data3DTexture(bytes, 32, 32, 32)
  noise.format = T.RedFormat
  noise.minFilter = noise.magFilter = T.LinearFilter
  noise.wrapS = noise.wrapT = noise.wrapR = T.RepeatWrapping
  noise.needsUpdate = true
  return noise
}

export const noiseShader = `
  uniform highp sampler3D field;
  float noiseAt(vec3 p) { return texture(field, p / 32.).r; }
  float detail(vec3 p) {
    return noiseAt(p)*.55 + noiseAt(p.zxy*2.17)*.3 + noiseAt(p.yzx*4.41)*.15;
  }
`

// A halo only, not the light source. The depth offset puts its glint on the front of a solid.
export function halo(scene: T.Scene, tint: number, star = 0) {
  const power = { value: 0 }
  const color = { value: new T.Color(tint).convertLinearToSRGB() }
  const flare = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    additive({
      uniforms: { power, color, star: { value: star } },
      vertexShader: `
      varying vec2 p;
      void main() {
        p = position.xy;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
      fragmentShader: `
      varying vec2 p;
      uniform float power, star;
      uniform vec3 color;
      void main() {
        float r = length(p);
        float bloom = max(0., exp(-4.5*r) - .012);
        vec2 a = abs(p);
        vec2 b = abs(vec2(p.x+p.y, p.x-p.y));
        float rays = exp(-80.*min(a.x, a.y)-4.7*r) + .63*exp(-113.*min(b.x,b.y)-8.*r);
        vec3 glow = color*bloom + star*(vec3(1.,.9,.52)*rays + exp(-25.*r));
        gl_FragColor = vec4(glow*power, 1.);
      }`,
    }),
  )
  scene.add(flare)
  flare.renderOrder = 6
  return (
    at: T.Vector3,
    camera: T.Camera,
    radius: number,
    strength: number,
    bias = 0,
    roll = 0,
  ) => {
    flare.visible = strength > 0.005
    if (!flare.visible) return
    power.value = strength
    flare.position.lerpVectors(
      at,
      camera.position,
      Math.min(0.75, bias / Math.max(0.01, camera.position.distanceTo(at))),
    )
    flare.quaternion.copy(camera.quaternion)
    flare.rotateZ(roll)
    flare.scale.setScalar(radius)
  }
}

export const gold = 0
export const cyan = 1
export const flame = 2

// A single dynamic triangle strip batch for streaks, arcs and sparks. Each point is a
// cross-section of a trail in world space. Face the cross-section (not the path) to the eye.
export function trails(scene: T.Scene) {
  const capacity = 4096
  const geo = new T.BufferGeometry()
  const positions = new T.BufferAttribute(new Float32Array(capacity * 6), 3).setUsage(
    T.DynamicDrawUsage,
  )
  const styles = new T.BufferAttribute(new Float32Array(capacity * 6), 3).setUsage(
    T.DynamicDrawUsage,
  )
  const indices = new T.BufferAttribute(new Uint16Array(capacity * 6), 1).setUsage(
    T.DynamicDrawUsage,
  )
  geo.setAttribute("position", positions)
  geo.setAttribute("style", styles)
  geo.setIndex(indices)
  const mesh = new T.Mesh(
    geo,
    additive({
      vertexShader: `
      attribute vec3 style;
      varying vec3 vStyle;
      void main(){
        vStyle = style;
        gl_Position = projectionMatrix * viewMatrix * vec4(position,1.);
      }`,
      fragmentShader: `
      varying vec3 vStyle;
      void main() {
        float d = abs(vStyle.x);
        float softness = max(.1,.45*fwidth(vStyle.x));
        float core = 1.-smoothstep(.12-softness,.12+softness,d);
        core *= min(1., .34/softness);
        float edge = max(0.,1.-d);
        float aura = edge*edge*edge;
        vec3 body = vec3(1.,.39,.06);
        vec3 hot = vec3(1.,.93,.58);
        if(vStyle.z > 1.5) {
          body = vec3(1.,.095,.015); hot = vec3(1.,.75,.22);
        } else if(vStyle.z > .5) {
          body = vec3(.01,.38,1.); hot = vec3(.42,1.,1.);
        }
        gl_FragColor = vec4((core*hot + aura*body)*vStyle.y,1.);
      }`,
    }),
  )
  mesh.frustumCulled = false
  mesh.renderOrder = 4
  scene.add(mesh)
  const eye = new T.Vector3()
  const previous = new T.Vector3()
  const current = new T.Vector3()
  const tangent = new T.Vector3()
  const side = new T.Vector3()
  let vertex = 0
  let index = 0
  let start = true
  let firstWidth = 0
  let hue = gold

  function offset(point: T.Vector3, width: number, i: number) {
    const { x, y, z } = point
    positions.setXYZ(i, x + side.x * width, y + side.y * width, z + side.z * width)
    positions.setXYZ(i + 1, x - side.x * width, y - side.y * width, z - side.z * width)
  }
  return {
    begin(camera: T.Camera) {
      eye.copy(camera.position)
      vertex = index = 0
    },
    line(color: number) {
      start = true
      hue = color
    },
    point(x: number, y: number, z: number, width: number, power: number) {
      current.set(x, y, z)
      styles.setXYZ(vertex, -1, power, hue)
      styles.setXYZ(vertex + 1, 1, power, hue)
      if (start) {
        firstWidth = width
        start = false
      } else {
        tangent.subVectors(current, previous)
        side.subVectors(eye, previous).cross(tangent).normalize()
        if (firstWidth >= 0) {
          offset(previous, firstWidth, vertex - 2)
          firstWidth = -1
        }
        offset(current, width, vertex)
        indices.setXYZ(index, vertex - 2, vertex - 1, vertex)
        indices.setXYZ(index + 3, vertex, vertex - 1, vertex + 1)
        index += 6
      }
      vertex += 2
      previous.copy(current)
    },
    end() {
      geo.setDrawRange(0, index)
      mesh.visible = index > 0
      if (!mesh.visible) return
      positions.addUpdateRange(0, vertex * 3)
      styles.addUpdateRange(0, vertex * 3)
      indices.addUpdateRange(0, index)
      positions.needsUpdate = styles.needsUpdate = indices.needsUpdate = true
    },
  }
}

export type Trails = ReturnType<typeof trails>
