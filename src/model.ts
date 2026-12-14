import * as T from "three"
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js"

// Pattern dimensions and joint offsets are in centimetres inside the rig.
export type XYZ = [number, number, number]
export type Surface = (u: number, v: number) => XYZ
export const tau = 2 * Math.PI
export const ink = 0x261a2b
export const plum = 0x453043
export const gold = 0xffb544
export const glint = 0xffdf87
export const crimson = 0xcc2539
export const wine = 0x75172e
export const skin = 0xffd3bb
export const leather = 0x352432

export function celMaterial() {
  return new T.ShaderMaterial({
    side: T.DoubleSide,
    vertexColors: true,
    uniforms: { magic: { value: 0 }, ruby: { value: new T.Vector3() } },
    vertexShader: `
      attribute float surface;
      varying vec3 dye, n, world;
      varying float kind;
      void main(){
        world=(modelMatrix*vec4(position,1.)).xyz;
        n=mat3(modelMatrix)*normal;
        dye=color;
        kind=surface;
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader: `
      varying vec3 dye, n, world;
      varying float kind;
      uniform vec3 ruby;
      uniform float magic;
      void main(){
        vec3 V=normalize(cameraPosition-world);
        vec3 N=normalize(n)*(gl_FrontFacing?1.:-1.);
        vec3 L=normalize(vec3(-20.,25.,-30.));
        float sun=dot(N,L);
        float facing=clamp(dot(N,V),0.,1.);
        float edge=1.-facing;
        float diffuse=.12*sun+.23*smoothstep(-.08,.025,sun)+.10*smoothstep(.55,.65,sun);
        // Soften the shadow boundary on the face only.
        if(kind<-.5) diffuse=.13+.10*sun+.11*smoothstep(-.42,.37,sun)+.10*smoothstep(.46,.74,sun);
        vec3 sky=mix(vec3(.56,.47,.54),vec3(.81,.75,.87),.5+.5*N.y);
        vec3 shade=dye*(sky+diffuse*vec3(1.,.78,.5));
        shade+=vec3(.065,.046,.083)*smoothstep(.25,.7,dot(N,normalize(vec3(.65,.7,.3))));
        float rim=smoothstep(-.29,.48,sun)*(pow(edge,3.2)+.15*smoothstep(.68,.84,edge));
        float shine=pow(max(dot(N,normalize(V+L)),0.),24.);
        float reflection=pow(max(dot(N,normalize(vec3(.52,.84,.18))),0.),34.);
        if(kind>.5) {
          shade+=vec3(.8,.55,.26)*(shine+.6*reflection)+dye*.1;
        }
        shade=mix(shade,shade*vec3(.38,.24,.43),smoothstep(.84,.98,edge));
        shade+=vec3(1.,.53,.205)*(1.16*rim+.094*shine+.057*smoothstep(.54,.8,sun));
        shade+=vec3(.25,.21,.38)*pow(edge,3.)*smoothstep(.1,.9,N.x);
        vec3 toRuby=ruby-world;
        float power=(.09+magic*1.1)/(1.+4.*dot(toRuby,toRuby));
        float lit=max(dot(N,normalize(toRuby)),0.);
        shade+=vec3(1.,.23,.08)*power*(lit+.75*edge*edge+.3*step(.45,lit));
        if(kind>1.5){
          float spark=dot(N,normalize(V+vec3(-.48,.61,.08)));
          float fire=pow(facing,3.)+.9*smoothstep(.65,.95,edge);
          vec3 facet=reflect(-V,N);
          float gloss=smoothstep(.09,.14,facet.y)*smoothstep(-.16,.36,facet.x);
          float core=pow(facing,9.)+.26*gloss;
          shade=vec3(.59,.015,.12)+vec3(.61,.11,.05)*(fire+magic)
           +vec3(.94,.42,.21)*(core+.65*magic)+vec3(1.,.85,.7)*smoothstep(.982,.995,spark);
          shade+=smoothstep(.86,.98,edge)*vec3(.8,.33,.13);
        }
        // The cel palette is authored in display space; composite in linear space.
        gl_FragColor=vec4(pow(max(shade,vec3(0.)),vec3(2.2)),1.);
        #include <colorspace_fragment>
      }`,
  })
}

export function grid(cols: number, rows: number, point: Surface) {
  const vertices = []
  const indices = []
  for (let j = 0; j <= rows; j++)
    for (let i = 0; i <= cols; i++) {
      vertices.push(...point(i / cols, j / rows))
      if (i === cols || j === rows) continue
      const a = j * (cols + 1) + i
      const b = a + cols + 1
      indices.push(a, a + 1, b, b, a + 1, b + 1)
    }
  const geo = new T.BufferGeometry()
  geo.setAttribute("position", new T.Float32BufferAttribute(vertices, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

// A rigid bone, including all its seams, fasteners and decoration, is one draw.
export class Part {
  private pieces: T.BufferGeometry[] = []
  add(geo: T.BufferGeometry, color: number, kind = color === gold || color === glint ? 1 : 0) {
    geo.deleteAttribute("uv")
    const n = geo.getAttribute("position").count
    const c = new T.Color(color).convertLinearToSRGB()
    const data = new Float32Array(3 * n)
    for (let i = 0; i < n; i++) c.toArray(data, 3 * i)
    geo.setAttribute("color", new T.BufferAttribute(data, 3))
    geo.setAttribute("surface", new T.BufferAttribute(new Float32Array(n).fill(kind), 1))
    this.pieces.push(geo)
  }
  oval(color: number, center: XYZ, r: XYZ, tilt = 0) {
    this.add(
      new T.SphereGeometry(1, 18, 12)
        .scale(...r)
        .rotateZ(tilt)
        .translate(...center),
      color,
    )
  }
  loft(color: number, rings: [number, number, number, number, number?][], n = 28) {
    this.add(
      grid(n, rings.length - 1, (u, t) => {
        const [x, y, z, w, d = w] = rings[Math.round(t * (rings.length - 1))]
        return [x + w * Math.sin(tau * u), y, z + d * Math.cos(tau * u)]
      }),
      color,
    )
  }
  rod(color: number, from: XYZ, to: XYZ, r: number, end = r, segments = 12) {
    const a = new T.Vector3(...from)
    const b = new T.Vector3(...to)
    const axis = b.clone().sub(a)
    const g = new T.CylinderGeometry(end, r, axis.length(), segments)
    g.applyQuaternion(
      new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), axis.normalize()),
    )
    this.add(g.translate(...a.lerp(b, 0.5).toArray()), color)
  }
  cord(color: number, points: XYZ[], radius: number, closed = false) {
    const curve = new T.CatmullRomCurve3(
      points.map((p) => new T.Vector3(...p)),
      closed,
    )
    this.add(
      new T.TubeGeometry(curve, points.length * (points.length < 10 ? 4 : 2), radius, 6, closed),
      color,
    )
  }
  ring(color: number, point: (u: number) => XYZ, radius: number, n = 40) {
    this.cord(
      color,
      Array.from({ length: n }, (_, i) => point(i / n)),
      radius,
      true,
    )
  }
  finish(parent: T.Object3D, material: T.Material) {
    const mesh = new T.Mesh(mergeGeometries(this.pieces), material)
    mesh.castShadow = true
    parent.add(mesh)
    return mesh
  }
}
