import * as T from "three"

function celMaterial() {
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

export function applyCelShader(model: T.Object3D) {
  const material = celMaterial()

  const dye = new T.Color()
  model.traverse((part) => {
    if (!(part instanceof T.Mesh)) return
    const { color, _surface: surface } = part.geometry.attributes
    if (!color || !surface) throw new Error(`Missing color or _SURFACE on ${part.name}`)

    // glTF stores linear RGBA; the original cel shader expects display-space RGB.
    const rgb = new Float32Array(color.count * 3)
    for (let i = 0; i < color.count; i++) {
      dye
        .fromBufferAttribute(color, i)
        .convertLinearToSRGB()
        .toArray(rgb, i * 3)
    }
    part.geometry.setAttribute("color", new T.BufferAttribute(rgb, 3))
    part.geometry.setAttribute("surface", surface)
    part.material = material
    part.castShadow = true
  })
  return material
}
