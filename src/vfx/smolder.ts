import * as T from "three"
import { noiseShader, noiseVolume } from "./light"

// One column of rising soot and hot cinders per ruined building or broken trunk.
export function smolder(scene: T.Scene) {
  const clock = { value: 0 }
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { field: { value: noiseVolume() }, clock },
    vertexShader: `
      varying vec2 p;
      varying float seed;
      void main(){
        p=uv;
        seed=float(gl_InstanceID)*8.61;
        vec4 base=modelViewMatrix*instanceMatrix[3];
        base.xy+=vec2(position.x,uv.y-.08)*instanceMatrix[0][0];
        gl_Position=projectionMatrix*base;
      }`,
    fragmentShader: `
      ${noiseShader}
      uniform float clock;
      varying vec2 p;
      varying float seed;
      void main(){
        vec2 q=p-vec2(.5,.08);
        float y=max(q.y,0.);
        q.x-=.24*y*y;
        vec3 at=vec3(q*vec2(5.,4.),seed)-vec3(0.,clock*.92,clock*.16);
        float rolling=detail(at);
        float fold=detail(at*2.8+rolling*2.2);
        float edge=abs(q.x+.22*y*(rolling-.5));
        float fade=smoothstep(0.,.08,p.y)*(1.-smoothstep(.27,.92,y));
        float density=1.-smoothstep(.035,.2+.21*y,edge);
        float smoke=smoothstep(.3,.75,rolling*.6+fold*.4)*density*.69;
        float fire=1.-smoothstep(.0,.13+.29*fold,y*.68+edge*.82);
        float heat=fire*smoothstep(.26,.54,fold)*1.72;
        vec3 ash=mix(vec3(.082,.062,.12),vec3(.39,.29,.34),rolling);
        vec3 flame=mix(vec3(1.,.18,.01),vec3(1.,.94,.39),smoothstep(.63,1.32,heat));
        gl_FragColor=vec4(mix(ash,flame,smoothstep(.08,.52,heat)),fade*max(smoke,heat));
      }`,
  })
  const plumes = new T.InstancedMesh(new T.PlaneGeometry(), material, 160)
  plumes.count = 0
  plumes.frustumCulled = false
  scene.add(plumes)
  const matrix = new T.Matrix4()
  return {
    add(center: T.Vector3, y: number, size: number) {
      if (plumes.count === plumes.instanceMatrix.count) return
      matrix.makeScale(size, size, size).setPosition(center.x, y, center.z)
      plumes.setMatrixAt(plumes.count++, matrix)
      plumes.instanceMatrix.needsUpdate = true
    },
    update(time: number) {
      clock.value = time
    },
    reset() {
      plumes.count = 0
    },
  }
}
