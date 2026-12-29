import { createShadows, shadowShader } from './shadows'
import { Engine } from '@babylonjs/core/Engines/engine'
import '@babylonjs/core/Engines/Extensions/engine.alpha'
import { Scene } from '@babylonjs/core/scene'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { PI, sin, cos, clamp, type Save } from './valley'
export { Vector3, Mesh }
export type VertexPosition = [x: number, y: number, z: number]
export const snow = 0xe2f3ff,
  wood = 0x784039,
  dark = 0x182138,
  red = 0xe12b40,
  gold = 0xffb329,
  ice = 0x79cbea
export const lights = [0xff2542, 0xffbb24, 0x24fff4, 0xff50be, 0xffee8b, 0x79ff49]
const byteMask = 0xff
const redShift = 16
const greenShift = 8
export function tint(color: number, shade: number) {
  return (
    (clamp((color >> redShift) * shade, 0, byteMask) << redShift) |
    (clamp(((color >> greenShift) & byteMask) * shade, 0, byteMask) << greenShift) |
    clamp((color & byteMask) * shade, 0, byteMask) |
    0
  )
}
let scene: Scene, surfaceMaterial: ShaderMaterial, halo: ShaderMaterial
// Per-face brightness is baked into vertex colours, independent of ambient light.
const boxShade = { back: 0.9, front: 0.82, right: 0.62, left: 0.76, top: 1.08, bottom: 0.49 }
const coneShade = { base: 0.84, contrast: 0.22, lightAngle: 2.3, cap: 1.1 }
const lineShade = { side: 0.8, top: 1, bottom: 0.65 }
const ballProfile = {
  lowerShade: 0.9,
  baseShade: 0.8,
  upperHeight: 0.68,
  upperRadius: 0.74,
  capHeight: 0.32,
  lowerHeight: 0.72,
  lowerRadius: 0.7,
  baseHeight: 0.28,
}
const defaultSegments = 8
const verticalThreshold = 0.95
export class Geo {
  private readonly positions: number[] = []
  private readonly indices: number[] = []
  private readonly colors: number[] = []
  get vertexCount() {
    return this.positions.length / 3
  }
  private point(vertex: VertexPosition, color: number, emission: number, shade = 1) {
    this.positions.push(...vertex)
    this.colors.push(
      ((color >> redShift) * shade) / byteMask,
      (((color >> greenShift) & byteMask) * shade) / byteMask,
      ((color & byteMask) * shade) / byteMask,
      emission,
    )
  }
  tri(
    first: VertexPosition,
    second: VertexPosition,
    third: VertexPosition,
    color: number,
    emission = 0,
    shade = 1,
  ) {
    const firstIndex = this.vertexCount
    this.point(first, color, emission, shade)
    this.point(second, color, emission, shade)
    this.point(third, color, emission, shade)
    this.indices.push(firstIndex, firstIndex + 1, firstIndex + 2)
  }
  private indexQuad(firstIndex: number) {
    this.indices.push(
      firstIndex,
      firstIndex + 1,
      firstIndex + 2,
      firstIndex,
      firstIndex + 2,
      firstIndex + 3,
    )
  }
  quad(
    first: VertexPosition,
    second: VertexPosition,
    third: VertexPosition,
    fourth: VertexPosition,
    color: number,
    emission = 0,
    shade = 1,
  ) {
    const firstIndex = this.vertexCount
    for (const vertex of [first, second, third, fourth]) this.point(vertex, color, emission, shade)
    this.indexQuad(firstIndex)
  }
  box(
    x: number,
    y: number,
    z: number,
    width: number,
    height: number,
    depth: number,
    color: number,
    emission = 0,
    roll = 0,
    yaw = 0,
  ) {
    const cosRoll = cos(roll),
      sinRoll = sin(roll),
      sinYaw = sin(yaw),
      cosYaw = cos(yaw)
    const corner = (sideX: number, sideY: number, sideZ: number): VertexPosition => {
      const rotatedX = (sideX * width * cosRoll - sideY * height * sinRoll) * 0.5
      return [
        x + rotatedX * cosYaw + sideZ * depth * sinYaw * 0.5,
        y + (sideX * width * sinRoll + sideY * height * cosRoll) * 0.5,
        z - rotatedX * sinYaw + sideZ * depth * cosYaw * 0.5,
      ]
    }
    const backBottomLeft = corner(-1, -1, -1),
      backBottomRight = corner(1, -1, -1),
      backTopRight = corner(1, 1, -1),
      backTopLeft = corner(-1, 1, -1),
      frontBottomLeft = corner(-1, -1, 1),
      frontBottomRight = corner(1, -1, 1),
      frontTopRight = corner(1, 1, 1),
      frontTopLeft = corner(-1, 1, 1)
    this.quad(backBottomLeft, backBottomRight, backTopRight, backTopLeft, color, emission, boxShade.back)
    this.quad(
      frontBottomLeft,
      frontBottomRight,
      frontTopRight,
      frontTopLeft,
      color,
      emission,
      boxShade.front,
    )
    this.quad(
      backBottomRight,
      frontBottomRight,
      frontTopRight,
      backTopRight,
      color,
      emission,
      boxShade.right,
    )
    this.quad(backBottomLeft, backTopLeft, frontTopLeft, frontBottomLeft, color, emission, boxShade.left)
    this.quad(backTopLeft, backTopRight, frontTopRight, frontTopLeft, color, emission, boxShade.top)
    this.quad(
      backBottomLeft,
      backBottomRight,
      frontBottomRight,
      frontBottomLeft,
      color,
      emission,
      boxShade.bottom,
    )
  }
  cone(
    x: number,
    y: number,
    z: number,
    radius: number,
    height: number,
    color: number,
    topRadius = 0,
    segments = defaultSegments,
    emission = 0,
    depthScale = 1,
  ) {
    let previousBase: VertexPosition = [x + radius, y, z],
      previousTop: VertexPosition = [x + topRadius, y + height, z]
    for (let index = 1; index <= segments; index++) {
      const angle = (index * 2 * PI) / segments,
        basePoint: VertexPosition = [x + radius * cos(angle), y, z + radius * sin(angle) * depthScale],
        topPoint: VertexPosition = [
          x + topRadius * cos(angle),
          y + height,
          z + topRadius * sin(angle) * depthScale,
        ],
        shade = coneShade.base + coneShade.contrast * cos(angle + coneShade.lightAngle)
      if (topRadius) this.quad(previousBase, previousTop, topPoint, basePoint, color, emission, shade)
      else this.tri(previousBase, topPoint, basePoint, color, emission, shade)
      if (topRadius) this.tri(previousTop, [x, y + height, z], topPoint, color, emission, coneShade.cap)
      previousBase = basePoint
      previousTop = topPoint
    }
  }
  ball(
    x: number,
    y: number,
    z: number,
    radius: number,
    color: number,
    emission = 0,
    heightScale = 1,
    depthScale = 1,
    segments = defaultSegments,
  ) {
    this.cone(
      x,
      y,
      z,
      radius,
      radius * ballProfile.upperHeight * heightScale,
      color,
      radius * ballProfile.upperRadius,
      segments,
      emission,
      depthScale,
    )
    this.cone(
      x,
      y + ballProfile.upperHeight * radius * heightScale,
      z,
      ballProfile.upperRadius * radius,
      radius * ballProfile.capHeight * heightScale,
      color,
      0,
      segments,
      emission,
      depthScale,
    )
    this.cone(
      x,
      y,
      z,
      radius,
      -radius * ballProfile.lowerHeight * heightScale,
      tint(color, ballProfile.lowerShade),
      radius * ballProfile.lowerRadius,
      segments,
      emission,
      depthScale,
    )
    this.cone(
      x,
      y - ballProfile.lowerHeight * radius * heightScale,
      z,
      ballProfile.lowerRadius * radius,
      -radius * ballProfile.baseHeight * heightScale,
      tint(color, ballProfile.baseShade),
      0,
      segments,
      emission,
      depthScale,
    )
  }
  line(start: VertexPosition, end: VertexPosition, radius: number, color: number, emission = 0) {
    const direction = Vector3.FromArray(end).subtract(Vector3.FromArray(start)).normalize(),
      right = Vector3.Cross(
        direction,
        Math.abs(direction.y) > verticalThreshold ? Vector3.Right() : Vector3.Up(),
      )
        .normalize()
        .scale(radius),
      up = Vector3.Cross(direction, right)
    const corner = (center: VertexPosition, side: number, vertical: number) =>
      Vector3.FromArray(center)
        .add(right.scale(side))
        .add(up.scale(vertical))
        .asArray() as VertexPosition
    for (const sign of [-1, 1]) {
      this.quad(
        corner(start, sign, -1),
        corner(start, sign, 1),
        corner(end, sign, 1),
        corner(end, sign, -1),
        color,
        emission,
        lineShade.side,
      )
      this.quad(
        corner(start, -1, sign),
        corner(start, 1, sign),
        corner(end, 1, sign),
        corner(end, -1, sign),
        color,
        emission,
        sign === 1 ? lineShade.top : lineShade.bottom,
      )
    }
  }
  // The halo shader divides alpha by the 1-based corner number to recover the radius.
  glow(x: number, y: number, z: number, radius: number, color: number) {
    const firstIndex = this.vertexCount
    for (let corner = 1; corner <= 4; corner++) this.point([x, y, z], color, radius * corner)
    this.indexQuad(firstIndex)
  }
  mesh(name = 'geo', glow = false) {
    const mesh = new Mesh(name, scene),
      data = new VertexData()
    data.positions = new Float32Array(this.positions)
    data.indices = this.indices
    data.colors = new Float32Array(this.colors)
    data.applyToMesh(mesh)
    mesh.material = glow ? halo : surfaceMaterial
    mesh.hasVertexAlpha = false
    mesh.isPickable = false
    return mesh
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
#ifndef HALO
${shadowShader}
#endif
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
 vec3 normal=cross(dFdx(point),dFdy(point));
 if(col.a<1. && d>1.){
   float shadow=shadeAt(point, normal)*smoothstep(1.,1.6,d)*(.67+.33*day)*(1.-.8*mist);
   c*=1.-vec3(.40,.30,.16)*shadow;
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
    const materialInstance = new ShaderMaterial(
      'alpine',
      scene,
      { vertexSource: vert, fragmentSource: frag },
      {
        attributes: ['position', 'color'],
        uniforms: ['world', 'view', 'projection', 'eye', 'day', 'mist', 'clock', 'shadowGrid'],
        samplers: glow ? [] : ['sunMap'],
        defines: glow ? ['#define HALO'] : [],
        needAlphaBlending: glow,
      },
    )
    materialInstance.backFaceCulling = false
    if (glow) {
      materialInstance.alphaMode = Engine.ALPHA_ADD
      materialInstance.disableDepthWrite = true
    }
    return materialInstance
  }
  surfaceMaterial = material()
  halo = material(true)
  const updateShadows = createShadows(scene, surfaceMaterial)
  const skyGeometry = new Geo()
  skyGeometry.box(0, 0, 0, 1600, 1600, 1600, 0, 10)
  const sky = skyGeometry.mesh('sky')
  function draw(state: Save) {
    sky.position.copyFrom(camera.position)
    let day = clamp(0.4 + 0.9 * cos(((state.hour - 12) * PI) / 12))
    for (let materialInstance of [surfaceMaterial, halo])
      materialInstance
        .setVector3('eye', camera.position)
        .setFloat('day', day)
        .setFloat('clock', state.elapsed)
        .setFloat('mist', [0, 0, 0.45, 0.83, 1][state.weather])
    updateShadows(camera.position, state.settings.quality)
    scene.render()
  }
  return { engine, scene, camera, draw }
}
