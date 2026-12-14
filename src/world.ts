import * as T from "three"
import { createCastle } from "./castle"
import { makeForest } from "./forest"
import { blastRadius } from "./game"
import { makeGround, randomSource, ranges, scorchMarks } from "./terrain"
import { createDebris, type DebrisKind, type Scatter } from "./vfx/debris"
import { noiseShader, noiseVolume } from "./vfx/light"

function makeSky(scene: T.Scene, clouds: T.Texture) {
  clouds.wrapS = T.MirroredRepeatWrapping
  const shader = new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    uniforms: { clouds: { value: clouds }, light: { value: 1 }, drift: { value: 0 } },
    vertexShader: `varying vec3 dir;
      void main(){
        dir=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `varying vec3 dir;
      uniform sampler2D clouds;
      uniform float light,drift;
      void main(){
        vec3 d=normalize(dir);
        float u=atan(d.x,-d.z)/3.141593+.406+drift;
        float v=asin(d.y)*1.36+.026;
        vec3 color=textureLod(clouds,vec2(u,v),0.).rgb;
        color=mix(color,vec3(.016,.021,.113),smoothstep(.8,1.15,v));
        gl_FragColor=vec4(color*light,1.);
        #include <colorspace_fragment>
      }`,
  })
  const dome = new T.Mesh(new T.SphereGeometry(430, 64, 36), shader)
  dome.renderOrder = -5
  scene.add(dome)
  return { shader, dome }
}

// Thin banks of mist drift through the ravine, below the gate and behind the trail.
function valleyMist(scene: T.Scene) {
  const material = new T.ShaderMaterial({
    uniforms: { field: { value: noiseVolume() }, time: { value: 0 }, light: { value: 1 } },
    transparent: true,
    depthWrite: false,
    vertexShader: `varying vec3 start;
      void main(){
        start=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(start,1.);
      }`,
    fragmentShader: `
      ${noiseShader}
      varying vec3 start;
      uniform float time, light;
      void main(){
        vec3 dir=normalize(start-cameraPosition);
        float opticalDepth=0.;
        for(int i=0;i<7;i++){
          vec3 p=start+dir*(1.5+3.*float(i));
          float layer=1.-smoothstep(0.,9.,abs(p.y+5.-sin(p.x*.22)*1.4));
          float falloff=1.-smoothstep(.56,1.,length(p.xz*vec2(.016,.095)+vec2(0.,6.08)));
          vec3 sampleAt=p*vec3(.135,.42,.16)+vec3(.08*time,0.,.017*time);
          opticalDepth+=smoothstep(.35,.75,detail(sampleAt))*layer*falloff;
        }
        gl_FragColor=vec4(vec3(.94,.73,.85)*light,1.-exp(-.16*opticalDepth));
      }`,
  })
  const mist = new T.Mesh(new T.BoxGeometry(126, 24, 22), material)
  mist.position.set(0, -5, -64)
  scene.add(mist)
  return material.uniforms
}

function dust(scene: T.Scene) {
  const rng = randomSource(173)
  const positions = []
  for (let i = 0; i < 800; i++) positions.push(rng() * 32 - 16, rng() * 8 - 3, rng() * 64 - 42)
  const g = new T.BufferGeometry()
  g.setAttribute("position", new T.Float32BufferAttribute(positions, 3))
  const material = new T.ShaderMaterial({
    uniforms: { time: { value: 0 } },
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    vertexShader: `uniform float time;
      varying float pulse;
      void main(){
        vec3 p=position;
        p.y+=.45*sin(time*.8+p.x*5.);
        p.x+=.42*sin(time+p.z);
        pulse=.54+.46*sin(position.y*4.+time*1.7);
        vec4 mv=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*mv;
        gl_PointSize=clamp(105./-mv.z,1.,25.)*(.5+pulse);
      }`,
    fragmentShader: `varying float pulse;
      void main(){
        float f=1.-smoothstep(.0,.5,length(gl_PointCoord-.5));
        gl_FragColor=vec4(1.,.54,.13,pulse*f*f);
      }`,
  })
  scene.add(new T.Points(g, material))
  return material
}

export async function createWorld(scene: T.Scene) {
  const loader = new T.TextureLoader()
  const [sky, soil, branch] = await Promise.all(
    ["dusk", "trail", "fir"].map(async (name) => {
      const image = await loader.loadAsync(`${import.meta.env.BASE_URL}textures/${name}.webp`)
      image.colorSpace = T.SRGBColorSpace
      return image
    }),
  )
  scene.fog = new T.FogExp2(0x9e7a99, 0.0028)
  const sun = new T.DirectionalLight(0xffbc82, 2.2)
  sun.castShadow = true
  sun.shadow.mapSize.set(512, 512)
  Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 16, far: 68 })
  sun.shadow.bias = -0.00035
  sun.shadow.normalBias = 0.014
  sun.shadow.radius = 2.5
  const ambient = new T.HemisphereLight(0xffe3f3, 0xa48bb5, 1.55)
  scene.add(sun, sun.target, ambient)
  const { dome, shader } = makeSky(scene, sky)
  const sparks = dust(scene)
  const mist = valleyMist(scene)
  const ground = makeGround(scene, soil)
  const mountains = ranges(scene)
  const forest = makeForest(scene, branch, soil)
  const castle = createCastle(scene)
  const scorch = scorchMarks(ground)
  const debris = createDebris(scene)
  scene.updateMatrixWorld()
  const ray = new T.Raycaster()
  const transform = new T.Matrix4()
  const normalMatrix = new T.Matrix3()
  const surfaces = [
    ground,
    castle.group,
    forest.trunks,
    forest.rocks,
    forest.far,
    debris.rubble,
    ...mountains,
  ]
  function pick(coords: T.Vector2, camera: T.Camera) {
    ray.setFromCamera(coords, camera)
    return firstHit()
  }
  function firstHit() {
    const hit = ray.intersectObjects(surfaces, true)[0]
    if (!hit) return
    const { object, point, instanceId } = hit
    const normal = hit.normal ?? hit.face?.normal
    if (!normal) return
    if (object instanceof T.InstancedMesh && instanceId !== undefined) {
      object.getMatrixAt(instanceId, transform)
      transform.premultiply(object.matrixWorld)
    } else {
      transform.copy(object.matrixWorld)
    }
    normal.applyNormalMatrix(normalMatrix.getNormalMatrix(transform))
    if (normal.dot(ray.ray.direction) > 0) normal.negate()
    return { point, normal }
  }
  return {
    pick,
    retarget(aim: T.Vector3, camera: T.Camera) {
      ray.ray.origin.copy(camera.position)
      ray.ray.lookAt(aim)
      const hit = firstHit()
      if (hit && hit.point.distanceTo(aim) <= blastRadius) return hit
      // When the skyline falls below a touch or keyboard target, aim at its ruins.
      ray.ray.origin.copy(aim).y += 0.1
      ray.ray.direction.set(0, -1, 0)
      return firstHit() ?? hit
    },
    trunks: forest.trunks,
    destroy(aim: T.Vector3, reduced: boolean) {
      const blast = new T.Sphere(aim, blastRadius)
      const emit = debris.burst(blast, reduced)
      let material: DebrisKind | undefined
      const scatter: Scatter = (center, kind, size) => {
        material ??= kind
        emit(center, kind, size)
      }
      castle.damage(blast, scatter)
      forest.damage(blast, scatter)
      scorch.burn(blast)
      return material
    },
    reset() {
      castle.reset()
      forest.reset()
      scorch.reset()
      debris.reset()
    },
    updateDebris: debris.update,
    update(time: number, daylight: number, camera: T.Camera, player: T.Vector3) {
      castle.update(time)
      debris.smolder(time)
      for (const ridge of mountains) ridge.material.color.setScalar(daylight)
      dome.position.copy(camera.position)
      shader.uniforms.light.value = daylight
      shader.uniforms.drift.value = 0.0009 * time
      sparks.uniforms.time.value = time
      mist.time.value = time
      mist.light.value = Math.sqrt(daylight)
      ambient.intensity = 1.55 * daylight
      sun.intensity = 2.2 * daylight
      sun.target.position.copy(player)
      sun.position.set(-24, 32, -15).add(player)
    },
  }
}
