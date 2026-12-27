import { Geo, Mesh, wood, red, dark, snow, gold, lights, type P } from './render'
import { pine, gift, star, person } from './models'
import { frontage, square } from './town'
import {
  abs,
  clamp,
  cos,
  sin,
  PI,
  rng,
  hypot,
  ground,
  run,
  lake,
  district,
  positions,
  rows,
  cols,
  type Point,
} from './valley'
export type Thing = Point & { id: string; kind: string; name: string; y: number; m?: Mesh }
export type Body = Point & { w: number; d: number; h: number }
export type Agent = Point & {
  kind: string
  m: Mesh
  origin: Point
  target: Point
  panic: number
  down: number
  hp: number
  arms?: Mesh[]
  fire: number
  phase: number
}
export function build() {
  const random = rng(557),
    things: Thing[] = [],
    walls: Body[] = [],
    people: Agent[] = [],
    buildings: Body[] = []
  const decor: Mesh[][] = [],
    bulbs: Mesh[][] = []
  const obstacle = (x: number, z: number, w: number, d: number, h = 100) =>
    walls.push({ x, z, w: w / 2, d: d / 2, h: ground(x, z) + h })
  function add(id: string, kind: string, x: number, z: number, name: string, m?: Mesh, h = 0) {
    const y = ground(x, z) + h
    if (m) m.position.set(x, y, z)
    let t = { id, kind, x, z, y, name, m }
    things.push(t)
    return t
  }
  function place(id: string, kind: string = id, m?: Mesh) {
    const [x, z, name] = positions[id]
    return add(id, kind, x, z, name, m)
  }
  let g = new Geo(),
    halo = new Geo()
  let festive = Array.from({ length: 6 }, () => Array.from({ length: 4 }, () => new Geo())),
    shine = festive.map((a) => a.map(() => new Geo()))
  function string(a: P, b: P, count: number, sag: number) {
    const id = district(a[0], a[2]),
      k = Math.floor(random() * 4),
      f = festive[id][k],
      s = shine[id][k]
    let last = a
    for (let i = 1; i <= count; i++) {
      let t = i / count,
        x = a[0] + (b[0] - a[0]) * t,
        y = a[1] + (b[1] - a[1]) * t - 4 * t * (1 - t) * sag,
        z = a[2] + (b[2] - a[2]) * t
      let p: P = [x, y, z]
      f.line(last, p, 0.026, dark)
      last = p
      let c = lights[i % 6]
      f.cone(x, y - 0.245, z, 0.105, 0.235, c, 0.06, 5, 2)
      s.glow(x, y - 0.12, z, 0.97, c)
    }
  }
  // Terrain tiles double as the collision heightfield.
  for (let x0 = -300; x0 < 300; x0 += 100)
    for (let z0 = -400; z0 < 300; z0 += 100) {
      const tile = new Geo(),
        s = z0 < 0 ? 2 : 4
      for (let x = x0; x < x0 + 100; x += s)
        for (let z = z0; z < z0 + 100; z += s) {
          let a: P = [x, ground(x, z), z],
            b: P = [x + s, ground(x + s, z), z],
            c: P = [x + s, ground(x + s, z + s), z + s],
            d: P = [x, ground(x, z + s), z + s]
          let k = clamp(
            0.97 + (b[1] - a[1]) * 0.091 + (d[1] - a[1]) * 0.039 + random() * 0.027,
            0.46,
            1.05,
          )
          let color = z < -44 && [0, 1, 2, 3].some((i) => abs(run(i, z) - x) < 9) ? 0xf2fbff : 0xd4e9ff
          tile.tri(a, b, c, color, 0, k)
          tile.tri(a, c, d, color, 0, k * 0.986)
        }
      tile.mesh('snowfield').freezeWorldMatrix()
    }
  for (let i = 0; i < 58; i++) {
    let t = (i * 2 * PI) / 58,
      h = 125 + random() * 213 + sin(5 * t) * 35,
      x = sin(t) * 472,
      z = cos(t) * 520 - 69
    let last: P = [0, 0, 0],
      peak: P = [x + random() * 45, h, z],
      mid: P = [0, 0, 0]
    for (let j = 0; j <= 13; j++) {
      let a = (j * 2 * PI) / 13,
        p: P = [x + cos(a) * 178, -32, z + sin(a) * 178],
        r = 0.35 + random() * 0.42,
        q: P = [p[0] + (peak[0] - p[0]) * r, h * r - 16, p[2] + (peak[2] - p[2]) * r]
      if (j) {
        let k = 0.69 + 0.32 * cos(a + 1)
        g.quad(last, p, q, mid, 0x536493, 0, k)
        g.tri(mid, q, peak, 0xd1ddff, 0, k)
      }
      last = p
      mid = q
    }
  }
  for (let x of cols)
    for (let z = -38; z < 169; z += 3) if (lake(x, z) > 1) g.box(x, 0.015, z, 10, 0.04, 3.02, 0x596887)
  for (let z of rows)
    for (let x = -177; x < 180; x += 3) if (lake(x, z) > 1) g.box(x, 0.028, z, 3.02, 0.04, 10, 0x5c6984)
  g.cone(-151, 0.065, 136, 68, 0.001, 0x79bfe6, 0, 48, 0, 47 / 68)
  for (let j = 0; j < 75; j++) {
    let x = -201 + random() * 100,
      z = 104 + random() * 64
    if (lake(x, z) < 0.86) g.tri([x, 0.08, z], [x + 6, 0.08, z + 0.8], [x + 3, 0.08, z + 0.7], 0xb4edff)
  }
  // An irregular band of foothills keeps the far treeline continuous.
  for (let j = 0; j < 8; j++) {
    const pines = new Geo()
    for (let n = 0; n < 124; n++) {
      let x = -260 + j * 65 + random() * 65,
        z = 184 + random() * 111
      pine(pines, x, ground(x, z) - 1.3, z, 5 + random() * 15)
    }
    pines.mesh('foothills').freezeWorldMatrix()
  }
  const trunks: Point[] = []
  for (let area = 0; area < 20; area++) {
    const grove = new Geo()
    for (let n = 0; n < 142; n++) {
      let x = ((area % 5) - 2.5 + random()) * 108,
        z = (Math.floor(area / 5) - 3 + random()) * 147 + 65
      if (abs(x - run(3, -251)) < 9 && abs(z + 251) < 6) continue
      if (
        (z > -55 && z < 181 && abs(x) < 205) ||
        (z < -298 && abs(x) < 145) ||
        abs(x + 18) < 5 ||
        hypot(x + 134, z + 185) < 11
      )
        continue
      if (z < -40 && [0, 1, 2, 3].some((i) => abs(x - run(i, z)) < 11)) continue
      let h = 4 + random() * 10
      pine(grove, x, ground(x, z) - 0.6, z, h)
      if (abs(x) < 205 && z > -340) {
        obstacle(x, z, 0.75, 0.75, h)
        trunks.push({ x, z })
      }
    }
    if (grove.p.length) grove.mesh('forest').freezeWorldMatrix()
  }
  function tree(x: number, z: number, h: number, lit = false) {
    let y = ground(x, z)
    pine(g, x, y, z, h, true)
    obstacle(x, z, 1.1, 1.1, h)
    g.cone(x, y + 0.082, z, h * 0.237, 0.01, 0x94b6dc, 0, 11, 0, 0.76)
    if (lit)
      for (let i = 0; i < 24; i++) {
        let a = (i * PI) / 4,
          r = h * (0.22 - i * 0.0069),
          c = lights[i % 6],
          px = x + cos(a) * r,
          pz = z + sin(a) * r,
          py = y + h * (0.21 + i * 0.03)
        let f = festive[district(x, z)][i % 4]
        f.cone(px, py, pz, 0.155, 0.28, c, 0.1, 6, 2)
        shine[district(x, z)][i % 4].glow(px, py, pz, 1, c)
      }
  }
  // Leave room under the branches for the summit snowmobile at x = 14.
  for (let edge of [-11, 9]) {
    for (let i = 0; i < 7; i++)
      tree(edge + Math.sign(edge) * random() * 2, -306 + i * 8, 7 + random() * 5, i < 3)
  }
  for (let x of [-64, -31, 33, 79, 126, 166])
    for (let z of [-28, 12, 72, 113, 150]) tree(x, z, 5 + random() * 4, true)
  for (let i = 0; i < 22; i++) {
    let t = (PI * i) / 11
    tree(-151 + 72 * cos(t), 135 + 52 * sin(t), 6 + random() * 6)
  }
  function house(x: number, z: number, w: number, d: number, h: number, label = '', color = 0xb75145) {
    const y = ground(x, z),
      front = z - d / 2,
      open = !!label,
      roof = w * 0.23
    buildings.push({ x, z, w, d, h })
    frontage(g, halo, x, y, z, w, d, h, label)
    const wall = (a: number, b: number, W: number, D: number, c: number) => {
      g.box(a, y + h * 0.5, b, W, h, D, c, open ? 0.31 : 0)
      if (open) obstacle(a, b, W, D, h)
    }
    if (open) {
      g.box(x, y + 0.097, z, w, 0.09, d, 0x9b5c36, 0.58)
      g.box(x, y + h - 0.17, z, w, 0.3, d, 0xa66346)
      wall(x, z + d / 2, w, 0.35, color)
      g.box(x, y + (h + 3.76) / 2, front, 3.6, h - 3.76, 0.35, color, 0.31)
      g.box(x, y + 3.75, front - 0.22, 4.21, 0.32, 0.62, wood, 0.42)
      g.box(x, y + 3.98, front - 0.27, 4.35, 0.15, 0.73, snow)
      for (let j = 0; j < Math.floor(h / 3) - 1; j++) {
        const mid = y + 4.92 + j * 3
        g.box(x, mid, front - 0.21, 2.26, 1.54, 0.14, wood)
        g.box(x, mid, front - 0.3, 2.01, 1.32, 0.08, 0xffcc74, 0.88)
        for (let k = -1; k <= 1; k++) g.box(x + k * 0.52, mid, front - 0.38, 0.076, 1.44, 0.09, wood)
        g.box(x, mid - 0.76, front - 0.29, 2.47, 0.13, 0.47, snow)
      }
      for (let s of [-1, 1]) {
        wall(x + (s * w) / 2, z, 0.35, d, color)
        wall(x + (s * (w + 3.6)) / 4, front, (w - 3.6) / 2, 0.35, color)
        g.box(x + s * 1.9, y + 1.93, front - 0.22, 0.29, 3.9, 0.5, wood)
        g.box(x + s * (w / 2 - 1), y + 0.49, z, 1, 0.94, d - 3, wood)
        for (let j = -1; j <= 1; j++)
          gift(g, x + s * (w / 2 - 1), y + 1, z + j * 1.36, 0.75, lights[(j + 2) % 6])
      }
      for (let s of [-1, 1]) {
        for (let i = 0; i < 3; i++) {
          g.box(x + s * (w / 2 - 1), y + 1.6 + i * 0.85, z, 1.3, 0.093, d - 3, 0xefab6a, 0.36)
          for (let j = 0; j < 4; j++)
            gift(
              g,
              x + s * (w / 2 - 1),
              y + 1.66 + i * 0.85,
              z + j * 1.6 - 2.4,
              0.58,
              lights[(j + i) % 6],
            )
        }
        g.box(x + s * w * 0.316, y + 1.77, front + 0.212, 1.95, 1.8, 0.15, 0xffc75c, 1)
        halo.glow(x + s * w * 0.316, y + 1.8, front + 0.4, 3.9, 0xffaa35)
      }
      g.box(x, y + h - 0.71, z, 2, 0.38, 1, 0xffbd57, 1)
      halo.glow(x, y + h - 1, z, 4, gold)
      add(label, 'door', x, front - 0.48, positions[label]?.[2] || label, undefined, 3.65)
    } else {
      wall(x, z, w, d, color)
      obstacle(x, z, w, d, h)
      g.box(x, y + 1.55, front - 0.07, 1.72, 3.1, 0.18, wood)
      g.box(x, y + 2, front - 0.18, 0.99, 0.96, 0.12, 0xffce6b, 1)
    }
    for (let s of [-1, 1]) {
      const end = z + (s * d) / 2
      g.tri([x - w / 2, y + h, end], [x, y + h + roof, end], [x + w / 2, y + h, end], wood)
      g.box(x, y + h - 0.32, end + s * 0.21, w + 0.4, 0.42, 0.32, wood)
      g.box(x + s * (w / 2 - 0.16), y + h / 2, front - 0.19, 0.36, h, 0.37, wood)
      const angle = -s * Math.atan(0.46)
      for (let k of [0, 1])
        g.box(
          x + s * w * 0.25,
          y + h + roof * 0.5 + k * 0.39,
          z,
          w * 0.56 + 1.82,
          0.49,
          d + 1.94,
          k ? snow : wood,
          0,
          angle,
        )
      for (let j = 0; j < Math.floor(h / 3); j++) {
        const yy = y + j * 3 + 1.79
        for (let side of [true, false]) {
          let xx = side ? x + s * w * 0.315 : x + s * (w / 2 + 0.21),
            zz = side ? front - 0.22 : z
          const pane = (width: number, height: number, depth: number, c: number, l = 0) =>
            g.box(xx, yy, zz, side ? width : depth, height, side ? depth : width, c, l)
          pane(2.24, 2.03, 0.136, wood)
          pane(1.91, 1.72, 0.155, random() < 0.5 ? 0xffb249 : 0xffdc76, 1)
          pane(0.102, 1.8, 0.185, wood)
          pane(2, 0.1, 0.185, wood)
          halo.glow(xx, yy, zz, 2.6, 0xff9339)
          g.box(xx, yy - 1, zz, side ? 2.38 : 0.5, 0.157, side ? 0.52 : 2.38, snow)
        }
      }
      string(
        [x, y + h + roof + 0.04, front - 1.04],
        [x + s * (w / 2 + 0.55), y + h - 0.18, front - 1.04],
        Math.ceil(w / 1.45),
        0.14,
      )
    }
    g.box(x + w * 0.26, y + h + roof, z + 1, 1, 2.95, 1, wood)
    g.box(x + w * 0.26, y + h + roof + 1.5, z + 1, 1.29, 0.22, 1.29, snow)
    g.box(x, y + 0.062, z, w + 1, 0.035, d + 1, 0x8198c2)
  }
  // The lodge faces uphill on its inside. Its exit is the full downhill side.
  for (let s of [-1, 1]) {
    g.box(s * 10, 121, -325, 0.55, 6, 15, wood)
    obstacle(s * 10, -325, 0.6, 15)
    g.box(s * 6.6, 121, -317.8, 6.8, 6, 0.5, wood)
    obstacle(s * 6.6, -317.8, 6.8, 0.5)
    g.box(s * 5, 125, -325, 12, 0.7, 17, snow, 0, -s * 0.21)
    g.box(s * 6, 120.4, -317.49, 3.78, 2.32, 0.19, 0xffb444, 1)
    halo.glow(s * 6, 120.4, -317.2, 4, gold)
  }
  for (let sign of [-1, 1]) {
    g.box(sign * 5.8, 121, -332, 8.4, 6, 0.5, wood)
    obstacle(sign * 5.8, -332, 8.4, 0.5)
    for (let i = 0; i < 6; i++) {
      g.box(sign * 9.6, 121, -331 + i * 2.5, 0.77, 6, 0.3, 0x542c2c)
      g.box(sign * 5.8, 118.48 + i * 0.98, -331.7, 8.28, 0.042, 0.11, 0x472431)
    }
    g.box(sign * 9.55, 121, -325, 0.1, 3, 5, 0xffb950, 1)
    halo.glow(sign * 9.49, 121, -325, 5, gold)
    for (let i = 0; i < 4; i++) g.box(sign * 9.43, 121, -327.5 + i * 1.66, 0.21, 3, 0.087, wood)
  }
  g.box(0, 123, -332, 3.3, 2, 0.56, wood)
  const hatch = new Geo()
  hatch.box(0, 120, -332, 3.2, 4, 0.5, dark)
  const vaultDoor = hatch.mesh()
  for (let j = 0; j < 3; j++) {
    let z = -331 + j * 6
    g.box(0, 123.79, z, 20, 0.58, 0.46, 0x512834)
    string([-9, 123.63, z], [9, 123.63, z], 26, 0.64)
  }
  g.box(0, 124.02, -325, 20.5, 0.44, 15, wood)
  g.box(0, 121.68, -329.19, 4.8, 2.95, 0.45, dark)
  g.box(0, 121.69, -328.92, 4.46, 2.64, 0.15, 0x053f42, 1)
  for (let i = 0; i < 7; i++) g.box(0, 120.53 + i * 0.389, -328.827, 4.42, 0.027, 0.03, 0x248578, 1)
  for (let i = 0; i < 11; i++) g.box(-2 + i * 0.4, 121.69, -328.826, 0.024, 2.47, 0.03, 0x248578, 1)
  for (let i = 0; i < 18; i++) {
    let x = sin(i * 1.34) * 1.86,
      y = 121.41 + cos(i * 1.64) * 0.74
    g.box(x, y, -328.79, 0.19, 0.12, 0.02, 0x8affb7, 1)
    halo.glow(x, y, -328.77, 0.34, 0x89fff3)
  }
  for (let i = 0; i < 3; i++) {
    g.box(7 + i * 0.52, 119.68, -330.34, 0.31, 3.2, 0.2, i === 1 ? gold : red, 0, 0.1)
    g.box(7 + i * 0.52, 120.92, -330.21, 0.3, 0.23, 0.08, snow)
  }
  for (let i = 0; i < 3; i++) {
    g.box(-9.32, 119.5 + i * 0.62, -321, 0.22, 0.3, 2.5, dark)
    g.box(-9.19, 119.46 + i * 0.62, -321, 0.23, 0.21, 1.25, lights[i])
  }
  g.box(0, 118, -325, 20, 0.19, 15, 0xa06745, 0.54)
  g.box(0, 124, -325, 20, 0.3, 15, wood)
  g.box(0, 118.14, -324, 5, 0.03, 10, 0xad3545)
  string([-10, 123.5, -317], [10, 123.5, -317], 20, 1.1)
  for (let id of ['hq', 'bench', 'locker', 'stash', 'garage', 'auto']) {
    let t = place(id, 'facility'),
      { x, y, z } = t
    g.box(x, y + 0.56, z, 3, 1.12, 1.3, dark)
    g.box(x, y + 1.18, z, 3.2, 0.13, 1.5, wood)
    obstacle(x, z, 3, 1.3, 1.18)
    if (id === 'stash') {
      gift(g, x, y + 1.27, z, 0.82)
      continue
    }
    if (id === 'hq') continue
    g.box(x, y + 2, z, 2.46, 1.44, 0.23, dark)
    g.box(x, y + 2, z + 0.125, 2.25, 1.25, 0.03, 0x056665, 1)
    halo.glow(x, y + 2, z + 0.2, 2.5, 0x48ffbf)
    for (let j = 0; j < 5; j++)
      g.box(x - 0.46, y + 1.6 + j * 0.188, z + 0.15, 0.53 + random() * 0.65, 0.077, 0.04, 0x7bffc1, 1)
    star(g, x + 0.56, y + 2, z + 0.17, 0.38)
  }
  for (let x of [-145, -94, -47, 0, 50, 95, 146]) {
    for (let z of [-18, 24, 60, 101, 143]) {
      if (
        (x === -145 && z >= 60) ||
        (x === -94 && z > 80) ||
        (x === -47 && z > 0 && z < 80) ||
        (x === 0 && z < 80) ||
        (x === 146 && z > 0 && z < 80) ||
        (x === 95 && z < 80) ||
        (x === 50 && z === 101)
      )
        continue
      const sign =
        z === 101
          ? x === 0
            ? 'Yule Regret It'
            : x === 95
              ? 'Elf Storage'
              : 'Snow Business'
          : x === 50 && z === 24
            ? 'Sleighbucks'
            : ''
      house(
        x,
        z,
        13 + random() * 6,
        13,
        5 + Math.floor(random() * 3) * 3,
        sign,
        [0xad4d43, 0x3b7796, 0xe29852, 0x7b5683, 0x368476][Math.floor(random() * 5)],
      )
    }
  }
  house(146, 40, 39, 32, 10, 'toys', 0x438198)
  house(51, 98, 26, 17, 7, 'mall', 0xad3553)
  house(95, -19, 26, 18, 7, 'station', 0x3e567d)
  for (let x of [134, 158])
    for (let z of [32, 40, 48]) {
      g.box(x, 1.7, z, 4, 3.4, 4, wood)
      obstacle(x, z, 4, 4, 3.4)
      gift(g, x, 3.4, z, 2)
    }
  for (let i = 0; i < 6; i++) {
    let x = -47 + (i % 2 ? 10 : -10),
      z = 21 + Math.floor(i / 2) * 20
    g.box(x, 1, z, 9, 2, 4, wood)
    obstacle(x, z, 9, 4, 2)
    const stripe = [red, 0x177561, 0x2e6c9f][Math.floor(i / 2)]
    for (const side of [-1, 1]) {
      g.box(x, 1, z + side * 2.025, 8.78, 1.45, 0.08, stripe, 0.46)
      for (let k = -3; k <= 3; k++) g.box(x + k * 1.26, 1, z + side * 2.086, 0.1, 1.55, 0.08, wood)
      g.box(x, 1.85, z + side * 2.06, 9.25, 0.17, 0.34, 0xc68753, 0.42)
      for (let k = -1; k <= 1; k++) star(g, x + k * 2.52 + 0.63, 1, z + side * 2.16, 0.34)
    }
    for (let k = -4; k <= 4; k++) {
      g.box(x + k, 3.8, z, 1, 0.45, 5, k % 2 ? snow : stripe)
      gift(g, x + k, 2, z, 0.67, lights[(k + 6) % 6])
    }
    for (let s of [-1, 1]) g.box(x + s * 4, 2, z, 0.25, 4, 0.25, wood)
    string([x - 4, 3.62, z - 2.5], [x + 4, 3.62, z - 2.5], 10, 0.2)
  }
  for (let x of [-24, 25])
    for (let z of [-38, 4, 41, 80, 121, 163]) {
      for (let s of [-1, 1]) {
        let a = x + s * 6
        g.cone(a, 0, z, 0.19, 5, dark, 0.103)
        g.box(a, 5, z, 0.61, 1, 0.61, 0xffc85c, 1)
        g.cone(a, 5.5, z, 0.77, 0.61, dark)
        halo.glow(a, 5, z, 3.2, gold)
        if (z !== 41 && s === 1) string([a, 5.34, z], [a + 37, 5.34, z], 30, 1.6)
      }
    }
  square(g, halo, festive[2], shine[2], obstacle)
  g.cone(0, 0.091, 43, 19, 0.011, 0xb5caee, 0, 50)
  g.cone(0, 0, 43, 1.58, 9, wood, 1.2)
  obstacle(0, 43, 3, 3)
  for (let k = 0; k < 6; k++) {
    let r = 10 - k * 1.24,
      y = 3.6 + k * 4.2
    g.cone(0, y, 43, r, 10, 0x05634d, 0, 16)
    g.cone(0, y + 1.31, 43, r * 0.878, 8.81, 0x249377, 0, 16)
    for (let j = 0; j < 38; j++) {
      let a = (j * PI) / 19,
        dy = 1.46 + cos(a * 6) * 0.8,
        R = r * (1 - dy / 10) + 0.26
      let x = cos(a) * R,
        z = 43 + sin(a) * R,
        c = lights[(k + j) % 6]
      festive[2][k % 4].ball(x, y + dy, z, j % 3 ? 0.24 : 0.45, c, 2, 1, 1, 6)
      shine[2][k % 4].glow(x, y + dy, z, 2, c)
    }
  }
  const crown = new Geo()
  star(crown, 0, 0, 0, 3.64)
  const topper = crown.mesh()
  topper.position.set(0, 35.6, 43)
  let lump = new Geo()
  lump.ball(0, 35.35, 43, 2.52, dark, 0.24, 0.85, 1, 7)
  for (let side of [-1, 1])
    lump.box(0.74 * side, 35.66, 40.78, 0.76, 0.33, 0.29, 0xff4422, 1, 0.3 * side)
  const coal = lump.mesh()
  let aura = new Geo()
  aura.glow(0, 35.6, 43, 10, gold)
  const starGlow = aura.mesh('star', true)
  for (let z = -312; z <= -38; z += 27.4) {
    let y = ground(-18, z)
    g.cone(-18, y, z, 0.29, 8, dark, 0.23)
    g.box(-18, y + 8, z, 5, 0.31, 0.38, red)
    if (z < -39)
      for (let s of [-1, 1])
        g.line([-18 + s * 2, y + 8, z], [-18 + s * 2, ground(-18, z + 27.4) + 8, z + 27.4], 0.059, dark)
  }
  place('lift', 'lift')
  place('liftTop', 'lift')
  let chairs = Array.from({ length: 13 }, () => {
    let a = new Geo()
    a.box(0, -1.69, 0, 2.31, 1.98, 1.8, red)
    a.box(0, -1.37, 0, 2.33, 0.81, 1.82, dark)
    a.box(0, -0.66, 0, 2.51, 0.18, 1.98, snow)
    a.box(0, -0.3, 0, 0.18, 0.61, 0.18, dark)
    return a.mesh()
  })
  for (let i = 0; i < 4; i++)
    for (let z = -280; z < -42; z += 23)
      for (let s of [-1, 1]) {
        let x = run(i, z) + 8 * s,
          y = ground(x, z)
        g.box(x, y + 1, z, 0.11, 2, 0.11, dark)
        g.box(x, y + 1.65, z, 0.62, 0.63, 0.09, [0x37da69, 0x239fff, 0x141831, 0xbc5ad9][i], 0.67)
      }
  for (let [id, x, z] of [
    ['gate', run(3, -251), -251],
    ['cache', -134, -185],
  ] as const) {
    const y = ground(x, z)
    for (let s of [-1, 1]) {
      g.box(x + 6 * s, y + 2, z, 2, 7, 9, 0x607998)
      obstacle(x + 6 * s, z, 2, 9)
    }
    g.box(x, y + 5, z, 14, 1.45, 9, snow)
    if (id === 'cache') {
      for (let k = -4; k <= 4; k++) {
        g.cone(x + k, y + 4.4, z + 4, 0.55, -1 - random() * 2, 0x7fddff, 0, 5, 0.51)
        g.cone(x + k, y + 4.4, z - 4, 0.43, -1 - random() * 2, 0x7fddff, 0, 5, 0.51)
      }
      for (let i of [-1, 1]) {
        halo.glow(x + 4 * i, y + 2, z, 3, 0x44eaff)
        g.cone(x + 4 * i, y - 1, z, 1, 4.13, 0x2abcdc, 0, 6, 0.65)
      }
    }
  }
  const barrier = new Geo()
  barrier.box(run(3, -251), ground(run(3, -251), -251) + 1, -251, 11, 1.9, 0.42, red)
  const gate = barrier.mesh()
  // Interactive props retain stable identifiers across saves.
  for (let [i, [x, z]] of [
    [-72, -5],
    [18, 18],
    [64, 75],
    [-106, 57],
    [19, 43],
    [-19, 43],
    [-124, 93],
    [-183, 112],
    [-138, 173],
  ].entries()) {
    const a = new Geo()
    a.box(0, 1, 0, 0.34, 2, 0.34, dark)
    a.box(0, 1.33, 0, 1.13, 1.37, 0.61, red)
    star(a, 0, 2.75, 0, 1)
    a.box(0, 1.41, -0.35, 0.53, 0.35, 0.2, 0xbaff59, 1)
    add('bulb' + i, 'bulb', x, z, 'Light relay', a.mesh())
  }
  for (let [i, [x, z]] of [
    [-132, 8],
    [-106, 37],
    [-77, 64],
  ].entries()) {
    let a = new Geo()
    a.ball(0, 0.69, 0, 0.75, snow)
    a.ball(0, 1.72, 0, 0.55, snow)
    a.box(0, 2.245, 0, 1, 0.12, 1, dark)
    for (let s of [-1, 1]) a.ball(s * 0.19, 1.76, -0.49, 0.061, dark)
    a.box(0, 1.65, -0.63, 0.108, 0.108, 0.5, 0xff9232)
    add('man' + i, 'man', x, z, 'Snowman', a.mesh())
  }
  for (let i = 0; i < 3; i++) {
    let a = new Geo()
    a.box(0, 1, 0, 1.3, 2, 0.8, dark)
    a.box(0, 1.37, -0.41, 0.91, 0.91, 0.1, [0xff3344, 0x41aaff, gold][i], 1)
    add('switch' + i, 'switch', 139 + i * 7, 50, ['Red', 'Blue', 'Gold'][i] + ' switch', a.mesh())
  }
  for (let [i, [x, z]] of [
    [-56, 15],
    [-85, 46],
    [41, 85],
    [147, 43],
    [10, 34],
    [-12, 38],
    [9, 51],
    [-9, 49],
    [-51, 57],
    [61, 16],
    [-155, -22],
    [90, 42],
    [39, 134],
    [138, -29],
    [182, 92],
    [2, -302],
    [-22, -42],
    [30, 58],
    [-105, 123],
    [120, 87],
    [6, -323],
    [-3, 19],
    [31, -37],
    [-77, 75],
    [147, 18],
  ].entries()) {
    const a = new Geo()
    gift(a, 0, 0, 0, 1.18, [red, 0x318dd4, 0xaa40b2, 0x22b46a][i % 4])
    add('gift' + i, 'gift', x, z, i === 3 ? 'Priority freight' : 'Present', a.mesh())
  }
  for (let [i, [x, z]] of [
    [-134, -185],
    [-188, 66],
    [51, 102],
    [158, 37],
    [-46, 35],
    [-110, 109],
  ].entries()) {
    let a = new Geo()
    a.box(0, 1, 0, 0.55, 1, 0.49, gold, 1)
    a.box(0.19, 0.56, 0, 0.85, 0.43, 0.51, gold, 1)
    a.box(0, 1.55, 0, 0.62, 0.24, 0.57, snow, 1)
    add('sock' + i, 'sock', x, z, i === 5 ? 'Lost mittens' : 'Gold stocking', a.mesh())
  }
  for (let i = 2; i < 7; i++) {
    let a = new Geo()
    a.box(0, 0.28, 0, 1.36, 0.56, 0.8, 0x254656)
    a.box(0, 0.56, 0, 1.38, 0.14, 0.82, 0x70ffac, 1)
    add(
      'gun' + i,
      'gun',
      [-134, 93, 47, 151, -175][i - 2],
      [-181, -16, 100, 36, 138][i - 2],
      'Weapon case',
      a.mesh(),
    )
  }
  for (let i = 0; i < 6; i++)
    for (let j = 0; j < 4; j++)
      if (!festive[i][j].p.length) {
        festive[i][j].box(0, -10, 0, 1, 1, 1, 0)
        shine[i][j].glow(0, -10, 0, 0.01, 0)
      }
  for (let a of festive) decor.push(a.map((b) => b.mesh()))
  for (let a of shine) bulbs.push(a.map((b) => b.mesh('bloom', true)))
  g.mesh('village').freezeWorldMatrix()
  halo.mesh('light', true)
  for (let i = 0; i < 63; i++) {
    let kind =
      i < 3
        ? 'Courier'
        : i < 14
          ? 'Patrol'
          : i < 21
            ? i % 2
              ? 'Skier'
              : 'Sledder'
            : i < 34
              ? 'Reveler'
              : i < 39
                ? 'Shopkeeper'
                : i % 2
                  ? 'Resident'
                  : 'Shopper'
    let x = cols[i % 8],
      z = rows[i % 5]
    if (i < 3) {
      x = [-66, 26, 73][i]
      z = [5, 77, 21][i]
    } else if (i < 14) {
      x = [16, -22, 76, 108, -66, 26, 118, 72, -117, 3, -23][i - 3]
      z = [1, 52, 88, 12, 54, -32, 85, 46, -11, 110, 78][i - 3]
    } else if (i < 21) {
      z = -280 + random() * 200
      x = run(i % 3, z)
    } else if (i < 34) {
      x = 14 * cos(i)
      z = 43 + 14 * sin(i)
    } else if (i < 39) {
      x = i % 2 ? -37 : -57
      z = 17 + Math.floor((i - 34) / 2) * 20
    }
    people.push({
      kind,
      x,
      z,
      ...person(kind, i),
      origin: { x, z },
      target: { x, z },
      down: 0,
      panic: 0,
      hp: 2,
      fire: 1,
      phase: i,
    })
  }
  const vault = Array.from({ length: 30 }, (_, i) => {
    const a = new Geo()
    gift(a, -9 + (i % 6) * 1.03, 118.12 + Math.floor(i / 6), -330.6, 0.97, lights[i % 6])
    return a.mesh()
  })
  const trophies = Array.from({ length: 15 }, (_, i) => {
    let a = new Geo()
    star(a, -7 + i, 122.55, -331.5, 0.44)
    return a.mesh()
  })
  let extension = new Geo()
  extension.box(0, 120, -341, 14, 4, 0.5, 0x905049)
  for (let s of [-1, 1]) extension.box(s * 7, 120, -337, 0.4, 4, 9, wood)
  extension.box(0, 118, -337, 14, 0.2, 9, wood)
  extension.box(0, 122, -337, 15, 0.48, 10, snow)
  for (let i = -5; i <= 5; i++) gift(extension, i, 118, -340, 1)
  const annex = extension.mesh()
  return {
    things,
    walls,
    buildings,
    people,
    decor,
    bulbs,
    chairs,
    topper,
    coal,
    starGlow,
    gate,
    trophies,
    vault,
    vaultDoor,
    annex,
    trunks,
  }
}
export type World = ReturnType<typeof build>
