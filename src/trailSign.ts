import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { Geo, dark, snow, wood } from './render'
import { cos, ground, parkOrange, PI, sin } from './valley'
import type { Site } from './world'

// The board sits on the wedge between Easy and Expert and faces the lodge.
export function buildTrailSign(site: Site) {
  const x = 6, z = -291.5, yaw = 0.4
  const y = ground(x, z)
  const frame = new Geo()
  for (const side of [-1, 1]) {
    const offset = side * 1.29
    frame.box(offset, 1.86, 0, 0.22, 4.72, 0.22, wood)
    frame.box(offset, 0.29, 0, 0.25, 1.2, 0.26, dark)
    site.post(x + offset * cos(yaw), z - offset * sin(yaw), 0.25, 4.5)
  }
  frame.box(0, 3.14, 0, 3.66, 2.76, 0.23, wood)
  frame.box(0, 4.53, 0, 3.92, 0.13, 0.53, dark)
  frame.box(0, 4.64, 0, 3.98, 0.16, 0.56, snow)
  const sign = frame.mesh('summit sign')
  sign.position.set(x, y, z)
  sign.rotation.y = yaw

  // Paint the directory once. Mipmaps keep the lettering steady on approach.
  const scene = sign.getScene()
  const canvas = document.createElement('canvas')
  canvas.width = 768
  canvas.height = 576
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#113231'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.font = 'bold 96px sans-serif'
  ctx.textBaseline = 'middle'
  const routes = [
    ['Ghost', '#c98bff', -1.2],
    ['Park', '#' + parkOrange.toString(16), -0.76],
    ['Easy', '#54e593', 0],
    ['Expert', '#10151e', 0.64],
  ] as const
  routes.forEach(([name, color, angle], index) => {
    const mid = index * 144 + 72
    ctx.save()
    ctx.translate(0, mid)
    ctx.fillStyle = '#72938a'
    if (index) ctx.fillRect(24, -73, 720, 3)
    ctx.fillStyle = color
    ctx.strokeStyle = name === 'Expert' ? 'white' : color
    ctx.lineWidth = 6
    ctx.beginPath()
    if (name === 'Expert' || name === 'Ghost') {
      ctx.moveTo(87, -49)
      ctx.lineTo(130, 0)
      ctx.lineTo(87, 49)
      ctx.lineTo(44, 0)
      ctx.closePath()
    } else ctx.ellipse(87, 0, 43, name === 'Park' ? 27 : 43, 0, 0, 2 * PI)
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = '#fff9e4'
    ctx.fillText(name.toUpperCase(), 173, 5, 423)
    ctx.translate(676, 0)
    ctx.rotate(angle)
    ctx.strokeStyle = ctx.fillStyle
    ctx.lineWidth = 17
    ctx.beginPath()
    ctx.moveTo(0, 46)
    ctx.lineTo(0, -40)
    ctx.moveTo(-41, 1)
    ctx.lineTo(0, -40)
    ctx.lineTo(41, 1)
    ctx.stroke()
    ctx.restore()
  })

  const paint = new DynamicTexture('trail lettering', canvas, scene, true)
  paint.update()
  const material = new ShaderMaterial('trail enamel', scene, {
    vertexSource: `attribute vec3 position;
      attribute vec2 uv;
      uniform mat4 worldViewProjection;
      varying vec2 vUV;
      void main() { vUV = uv; gl_Position = worldViewProjection * vec4(position, 1.0); }`,
    fragmentSource: `precision mediump float;
      varying vec2 vUV;
      uniform sampler2D paint;
      void main() { gl_FragColor = texture2D(paint, vUV); }`,
  }, { attributes: ['position', 'uv'], uniforms: ['worldViewProjection'], samplers: ['paint'] })
  material.setTexture('paint', paint)
  const face = new Geo()
  face.quad([-1.72, -1.29, 0], [1.72, -1.29, 0], [1.72, 1.29, 0], [-1.72, 1.29, 0], snow)
  const panel = face.mesh('trail directory')
  panel.setVerticesData('uv', [0, 0, 1, 0, 1, 1, 0, 1])
  panel.parent = sign
  panel.position.set(0, 3.14, -0.135)
  panel.material = material
}
