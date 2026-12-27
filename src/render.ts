import { Engine } from '@babylonjs/core/Engines/engine'
import '@babylonjs/core/Engines/Extensions/engine.alpha'
import { Scene } from '@babylonjs/core/scene'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { PI, sin, cos, clamp, type Save } from './valley'
export { Vector3 as V, Mesh }
export type P = [number, number, number]
export const snow = 0xe2f3ff,
  wood = 0x784039,
  dark = 0x182138,
  red = 0xe12b40,
  gold = 0xffb329,
  ice = 0x79cbea
export const lights = [0xff2542, 0xffbb24, 0x24fff4, 0xff50be, 0xffee8b, 0x79ff49]
export function tint(c: number, k: number) {
  return (
    (clamp((c >> 16) * k, 0, 255) << 16) |
    (clamp(((c >> 8) & 255) * k, 0, 255) << 8) |
    clamp((c & 255) * k, 0, 255) |
    0
  )
}
let scene: Scene, mat: ShaderMaterial, halo: ShaderMaterial
export class Geo {
  p: number[] = []
  i: number[] = []
  c: number[] = []
  point(p: P, c: number, l: number, k = 1) {
    this.p.push(...p)
    this.c.push(((c >> 16) * k) / 255, (((c >> 8) & 255) * k) / 255, ((c & 255) * k) / 255, l)
  }
  tri(a: P, b: P, c: P, color: number, l = 0, k = 1) {
    const n = this.p.length / 3
    this.point(a, color, l, k)
    this.point(b, color, l, k)
    this.point(c, color, l, k)
    this.i.push(n, n + 1, n + 2)
  }
  quad(a: P, b: P, c: P, d: P, color: number, l = 0, k = 1) {
    let n = this.p.length / 3
    for (const p of [a, b, c, d]) this.point(p, color, l, k)
    this.i.push(n, n + 1, n + 2, n, n + 2, n + 3)
  }
  box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    c: number,
    l = 0,
    roll = 0,
    yaw = 0,
  ) {
    let a = cos(roll),
      b = sin(roll),
      s = sin(yaw),
      t = cos(yaw)
    const pt = (i: number, j: number, k: number): P => {
      let u = (i * w * a - j * h * b) * 0.5
      return [
        x + u * t + k * d * s * 0.5,
        y + (i * w * b + j * h * a) * 0.5,
        z - u * s + k * d * t * 0.5,
      ]
    }
    const A = pt(-1, -1, -1),
      B = pt(1, -1, -1),
      C = pt(1, 1, -1),
      D = pt(-1, 1, -1),
      E = pt(-1, -1, 1),
      F = pt(1, -1, 1),
      G = pt(1, 1, 1),
      H = pt(-1, 1, 1)
    this.quad(A, B, C, D, c, l, 0.9)
    this.quad(E, F, G, H, c, l, 0.82)
    this.quad(B, F, G, C, c, l, 0.62)
    this.quad(A, D, H, E, c, l, 0.76)
    this.quad(D, C, G, H, c, l, 1.08)
    this.quad(A, B, F, E, c, l, 0.49)
  }
  cone(
    x: number,
    y: number,
    z: number,
    r: number,
    h: number,
    c: number,
    top = 0,
    n = 8,
    l = 0,
    depth = 1,
  ) {
    let A: P = [x + r, y, z],
      B: P = [x + top, y + h, z]
    for (let i = 1; i <= n; i++) {
      const t = (i * 2 * PI) / n,
        a: P = [x + r * cos(t), y, z + r * sin(t) * depth],
        b: P = [x + top * cos(t), y + h, z + top * sin(t) * depth],
        k = 0.84 + 0.22 * cos(t + 2.3)
      if (top) this.quad(A, B, b, a, c, l, k)
      else this.tri(A, b, a, c, l, k)
      if (top) this.tri(B, [x, y + h, z], b, c, l, 1.1)
      A = a
      B = b
    }
  }
  ball(x: number, y: number, z: number, r: number, c: number, l = 0, h = 1, d = 1, n = 8) {
    this.cone(x, y, z, r, r * 0.68 * h, c, r * 0.74, n, l, d)
    this.cone(x, y + 0.68 * r * h, z, 0.74 * r, r * 0.32 * h, c, 0, n, l, d)
    this.cone(x, y, z, r, -r * 0.72 * h, tint(c, 0.9), r * 0.7, n, l, d)
    this.cone(x, y - 0.72 * r * h, z, 0.7 * r, -r * 0.28 * h, tint(c, 0.8), 0, n, l, d)
  }
  line(a: P, b: P, r: number, c: number, l = 0) {
    const v = Vector3.FromArray(b).subtract(Vector3.FromArray(a)).normalize(),
      u = Vector3.Cross(v, Math.abs(v.y) > 0.95 ? Vector3.Right() : Vector3.Up())
        .normalize()
        .scale(r),
      w = Vector3.Cross(v, u)
    const p = (b: P, i: number, j: number) =>
      Vector3.FromArray(b).add(u.scale(i)).add(w.scale(j)).asArray() as P
    for (let i of [-1, 1]) {
      this.quad(p(a, i, -1), p(a, i, 1), p(b, i, 1), p(b, i, -1), c, l, 0.8)
      this.quad(p(a, -1, i), p(a, 1, i), p(b, 1, i), p(b, -1, i), c, l, i === 1 ? 1 : 0.65)
    }
  }
  glow(x: number, y: number, z: number, r: number, c: number) {
    const n = this.p.length / 3
    for (let i = 0; i < 4; i++) this.point([x, y, z], c, r * (i + 1))
    this.i.push(n, n + 1, n + 2, n, n + 2, n + 3)
  }
  mesh(name = 'geo', glow = false) {
    const m = new Mesh(name, scene),
      v = new VertexData()
    v.positions = new Float32Array(this.p)
    v.indices = this.i
    v.colors = new Float32Array(this.c)
    v.applyToMesh(m)
    m.material = glow ? halo : mat
    m.hasVertexAlpha = false
    m.isPickable = false
    return m
  }
}
const vert = `precision highp float;
attribute vec3 position; attribute vec4 color;
uniform mat4 world,view,projection;
varying vec4 col; varying vec3 point; varying vec2 uv;
void main(){point=(world*vec4(position,1.)).xyz; col=color;
vec4 v=view*vec4(point,1.);
#ifdef HALO
float i=mod(float(gl_VertexID),4.);
uv=vec2(i==0.||i==3.?-1.:1.,i<2.?-1.:1.);
v.xy+=uv*color.a/(i+1.);v.z-=min(.25,.045*v.z);
#else
uv=vec2(0.);
#endif
gl_Position=projection*v;}`
const frag = `precision highp float;
varying vec4 col;varying vec3 point;varying vec2 uv;
uniform vec3 eye;uniform float day,mist,clock;
vec3 sky(vec3 p){
 float h=clamp(p.y*1.65,0.,1.);
 vec3 base=mix(vec3(.35,.46,.76),vec3(.016,.036,.17),pow(h,.58));
 base=mix(base,mix(vec3(.88,.93,1.),vec3(.14,.54,.94),sqrt(h)),day);
 base+=vec3(.42,.12,.05)*exp(-abs(p.y)*7.)*(1.-day);
 return mix(base,vec3(.72,.8,.92),mist*.65);
}
void main(){
vec3 dir=normalize(point-eye); float d=length(point-eye);
float f=1.-exp(-pow(d*(.00172+mist*mist*.018),1.52));
#ifdef HALO
float a=max(0.,1.-length(uv));
gl_FragColor=vec4(col.rgb,a*a*(.38+1.2*pow(a,6.))*(1.-f*.85));
#else
if(col.a>8.){
 vec3 c=sky(dir);
 float m=distance(dir,normalize(vec3(.355,.236,1.)));
 vec2 u=vec2(atan(dir.x,dir.z),dir.y)*145.;
 float star=fract(sin(dot(floor(u),vec2(43.81,31.74)))*42758.215);
 c+=((1.-smoothstep(.055,.057,m))*vec3(.98,.91,.65)+vec3(.29,.52,.73)*exp(-m*11.)+step(.986,star)*(1.-smoothstep(.0,.17,length(fract(u)-.5)))*smoothstep(.06,.35,dir.y)*(1.-day))*(1.-mist);
 gl_FragColor=vec4(c,1.);return;}
 vec3 c=col.rgb*mix(vec3(.46,.60,.86),vec3(.96,.98,1.),day);
 if(col.a<.05&&col.b>.74&&col.r>.55){
 float grains=fract(sin(dot(floor(point.xz*21.),vec2(18.4,88.7)))*22435.);
 c+=.013*(grains-.5)*(1.-smoothstep(8.,26.,d));
 c+=.015*sin(point.x*.65+sin(point.z)*.65+point.z*.35);
 }
 c=mix(c,col.rgb*1.19,min(col.a,1.));
 if(col.a>1.2)c*=1.+.14*sin(clock*4.+point.x*2.);
 gl_FragColor=vec4(mix(c,sky(dir),f*(1.-min(.69,col.a*.48))),1.);
#endif
}`
export function renderer(canvas: HTMLCanvasElement) {
  const engine = new Engine(canvas, true, { preserveDrawingBuffer: false, stencil: false })
  scene = new Scene(engine)
  const camera = new FreeCamera('eyes', new Vector3(), scene)
  camera.inputs.clear()
  // TargetCamera normally refreshes its up axis only when roll changes.
  // Also refresh it on yaw and pitch, even when a previous bank has settled.
  camera.updateUpVectorFromRotation = true
  camera.minZ = 0.035
  camera.maxZ = 1700
  scene.activeCamera = camera
  function material(glow = false) {
    const m = new ShaderMaterial(
      'alpine',
      scene,
      { vertexSource: vert, fragmentSource: frag },
      {
        attributes: ['position', 'color'],
        uniforms: ['world', 'view', 'projection', 'eye', 'day', 'mist', 'clock'],
        defines: glow ? ['#define HALO'] : [],
        needAlphaBlending: glow,
      },
    )
    m.backFaceCulling = false
    if (glow) {
      m.alphaMode = Engine.ALPHA_ADD
      m.disableDepthWrite = true
    }
    return m
  }
  mat = material()
  halo = material(true)
  const sk = new Geo()
  sk.box(0, 0, 0, 1600, 1600, 1600, 0, 10)
  const sky = sk.mesh('sky')
  function draw(s: Save) {
    sky.position.copyFrom(camera.position)
    let day = clamp(0.4 + 0.9 * cos(((s.hour - 12) * PI) / 12))
    for (let m of [mat, halo])
      m.setVector3('eye', camera.position)
        .setFloat('day', day)
        .setFloat('clock', s.elapsed)
        .setFloat('mist', [0, 0, 0.45, 0.83, 1][s.weather])
    scene.render()
  }
  return { engine, scene, camera, draw }
}
