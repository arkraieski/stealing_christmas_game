import { Geo, type P, wood, red, dark, gold, snow } from './render'
import { PI, cos, sin } from './valley'
import { star, pine } from './models'

const fir = 0x126449,
  spruce = 0x073e3c

// Face the street (-Z). Keep all trim clear of shop doorways.
function wreath(g: Geo, x: number, y: number, z: number, r: number) {
  for (let i = 0; i < 16; i++) {
    const a = (i * PI) / 8,
      xx = x + sin(a) * r,
      yy = y + cos(a) * r
    g.box(xx, yy, z, r * 0.53, r * 0.39, 0.21, i % 2 ? fir : spruce, 0.43, -a)
    if (i % 2 === 0) g.ball(xx, yy, z - 0.14, r * 0.106, i % 4 ? red : gold, 0.95, 1, 1, 5)
  }
  for (const s of [-1, 1]) {
    g.box(x + s * r * 0.245, y - r, z - 0.18, r * 0.46, r * 0.32, 0.12, red, 0.69, s * 0.3)
    g.box(x + s * r * 0.19, y - r * 1.28, z - 0.14, r * 0.2, r * 0.56, 0.1, red, 0.58, s * 0.38)
  }
  g.ball(x, y - r, z - 0.29, r * 0.158, gold, 1)
}

export function frontage(
  g: Geo,
  halo: Geo,
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
  h: number,
  shop: string,
) {
  const front = z - d / 2,
    crest = y + h + w * 0.092
  const accent = shop === 'station' ? 0x2955ac : shop === 'mall' ? fir : red
  const radius = Math.min(w * 0.047, 1.1)
  // Half-timbered gables, shutters and a pair of porch lanterns.
  for (const s of [-1, 1]) {
    g.line(
      [x + s * w * 0.36, y + h, front - 0.08],
      [x + s * w * 0.117, y + h + w * 0.153, front - 0.08],
      0.094,
      0xb67952,
      0.31,
    )
    g.box(x + s * w * 0.117, y + h + w * 0.079, front - 0.1, 0.18, w * 0.158, 0.19, 0x9f603f, 0.3)
    const wx = x + s * w * 0.315
    if (shop) {
      const width = 0.42
      for (let j = -4; j <= 4; j++) {
        const a = wx + j * width,
          b = a + width / 2,
          c = a - width / 2,
          t = j % 2 ? snow : accent
        g.quad(
          [c, y + 3.56, front - 0.21],
          [b, y + 3.56, front - 0.21],
          [b, y + 3.08, front - 1.58],
          [c, y + 3.08, front - 1.58],
          t,
          0.55,
        )
        g.box(a, y + 2.97, front - 1.58, width, 0.23, 0.07, t, 0.49)
        g.tri(
          [c, y + 2.86, front - 1.6],
          [b, y + 2.86, front - 1.6],
          [a, y + 2.73, front - 1.6],
          t,
          0.55,
        )
      }
      g.box(wx, y + 3.55, front - 0.26, 3.86, 0.14, 0.38, snow)
      g.box(wx, y + 0.59, front - 0.29, 2.49, 0.32, 0.42, fir, 0.48)
      for (let j = -2; j <= 2; j++)
        g.ball(wx + j * 0.46, y + 0.64, front - 0.53, 0.087, j % 2 ? red : gold, 0.94)
    } else {
      for (const side of [-1, 1]) {
        const sx = wx + side * 1.44
        g.box(sx, y + 1.83, front - 0.22, 0.56, 1.77, 0.11, spruce, 0.44)
        for (const k of [-1, 1])
          g.box(sx, y + 1.83 + k * 0.61, front - 0.294, 0.49, 0.085, 0.06, fir, 0.5)
      }
    }
    const post = x + s * (shop ? 2.22 : 1.3)
    g.box(post, y + 2.52, front - 0.32, 0.33, 0.7, 0.38, dark)
    g.box(post, y + 2.52, front - 0.35, 0.27, 0.49, 0.39, 0xffd680, 1)
    g.cone(post, y + 2.86, front - 0.32, 0.32, 0.24, dark, 0, 4)
    halo.glow(post, y + 2.5, front - 0.59, 1.45, gold)
    // The back of each block is visible from the next street.
    const rear = z + d / 2 + (shop ? 0.235 : 0.06)
    for (let j = 0; j < Math.floor(h / 3); j++) {
      const wy = y + 1.8 + j * 3
      g.box(wx, wy, rear, 2.17, 1.94, 0.14, wood)
      g.box(wx, wy, rear + 0.08, 1.86, 1.61, 0.08, 0xffbb58, 0.86)
      g.box(wx, wy, rear + 0.14, 0.12, 1.7, 0.08, wood)
      g.box(wx, wy, rear + 0.14, 1.91, 0.11, 0.08, wood)
      g.box(wx, wy - 0.94, rear + 0.16, 2.35, 0.17, 0.42, snow)
    }
  }
  if (shop) {
    wreath(g, x, crest, front - 0.18, radius)
    star(g, x, crest, front - 0.32, radius * 0.59)
    // A warm timber display at the far end of each shop.
    const back = z + d / 2 - 0.27
    g.box(x, y + 2.45, back, 5.7, 4.9, 0.16, wood, 0.52)
    g.box(x, y + 2.45, back - 0.1, 5.3, 4.5, 0.08, spruce, 0.45)
    wreath(g, x, y + 2.47, back - 0.28, 1.44)
    for (const side of [-1, 1]) pine(g, x + side * 3.64, y + 0.14, back - 0.76, 3.5)
  } else {
    g.box(x, crest, front - 0.11, 0.2, w * 0.186, 0.2, 0x9f603f, 0.33)
    if (x < 0) wreath(g, x, crest, front - 0.26, radius * 0.83)
    else star(g, x, crest, front - 0.26, radius * 0.79)
    g.box(x, y + 3.23, front - 0.44, 2.1, 0.2, 1.06, wood)
    g.box(x, y + 3.37, front - 0.44, 2.19, 0.15, 1.12, snow)
  }
}

type Obstacle = (x: number, z: number, w: number, d: number, h: number) => void

export function square(g: Geo, halo: Geo, festive: Geo[], shine: Geo[], obstacle: Obstacle) {
  const polar = (r: number, a: number, y = 0.113): P => [sin(a) * r, y, 43 + cos(a) * r]
  // Ice mosaic around the Grand Fir, flush with the square.
  for (let i = 0; i < 64; i++) {
    const a = (i * PI) / 32,
      b = ((i + 1) * PI) / 32
    for (const [inner, outer, color] of [
      [18.3, 19, 0x6985ac],
      [17.94, 18.16, snow],
      [14.8, 14.95, snow],
      [4, 4.5, 0x739ac1],
    ]) {
      g.quad(polar(inner, a), polar(outer, a), polar(outer, b), polar(inner, b), color)
    }
    if (i % 4 === 0) {
      const tip = polar(i % 8 === 0 ? 14.1 : 10.4, a)
      const base = polar(4.5, a)
      g.tri(base, tip, polar(6.1, a - 0.134), snow)
      g.tri(base, tip, polar(6.1, a + 0.134), 0x94b5dc)
    }
    if (i % 2 === 1) {
      g.quad(polar(15.55, a), polar(16.42, a + 0.037), polar(17.29, a), polar(16.42, a - 0.037), snow)
    }
  }
  // Leave the approaches, relays and gift routes open.
  for (const side of [-1, 1])
    for (const end of [-1, 1]) {
      const x = side * 13,
        z = 43 + end * 14
      g.box(x, 0.08, z, 4.5, 0.018, 1.3, 0x91add1)
      for (const s of [-1, 1]) {
        g.box(x + s * 1.34, 0.38, z, 0.2, 0.64, 0.67, dark)
        g.box(x + s * 1.34, 0.86, z + end * 0.34, 0.19, 1.1, 0.17, dark)
      }
      for (let i = 0; i < 3; i++) g.box(x, 0.69, z + (i - 1) * 0.26, 3.56, 0.15, 0.24, 0xab6242, 0.32)
      for (let i = 0; i < 2; i++) g.box(x, 1.04 + 0.25 * i, z + end * 0.36, 3.56, 0.22, 0.13, wood, 0.33)
      g.box(x, 1.43, z + end * 0.36, 3.63, 0.11, 0.22, snow)
      obstacle(x, z, 3.5, 0.78, 1.35)
      const lx = x - side * 2.58
      g.cone(lx, 0, z, 0.44, 0.75, spruce, 0.34, 8, 0.37)
      g.cone(lx, 0.7, z, 0.48, 0.14, gold, 0.45, 8, 0.58)
      pine(g, lx, 0.77, z, 3.4)
      obstacle(lx, z, 0.73, 0.73, 2.6)
      for (let j = 0; j < 10; j++) {
        const xx = lx + 0.59 * sin((j * PI) / 5),
          zz = z + 0.59 * cos((j * PI) / 5)
        festive[j % 4].ball(xx, 1.78, zz, 0.075, j % 2 ? gold : red, 1.6)
        shine[j % 4].glow(xx, 1.78, zz, 0.48, gold)
      }
      // Glowing decorative ribbons frame the main approaches.
      const px = side * 8.7,
        pz = 43 + end * 23
      g.cone(px, 0, pz, 0.41, 0.65, dark, 0.29, 8)
      g.cone(px, 0.57, pz, 0.146, 5.3, red, 0.146, 8, 0.59)
      for (let j = 0; j < 9; j++) g.cone(px, 0.74 + j * 0.58, pz, 0.152, 0.24, snow, 0.152, 8)
      g.cone(px, 5.66, pz, 0.48, 0.22, dark, 0.35, 6)
      g.cone(px, 5.88, pz, 0.34, 0.76, 0xffda79, 0.49, 6, 1)
      g.cone(px, 6.64, pz, 0.63, 0.49, dark, 0, 6)
      g.cone(px, 6.76, pz, 0.57, 0.49, snow, 0, 6)
      halo.glow(px, 6.24, pz, 3, gold)
      obstacle(px, pz, 0.39, 0.39, 6.6)
      g.box(px + side * 1.02, 5.48, pz, 2.12, 0.13, 0.11, gold, 0.6)
      g.box(px + side * 1.05, 4.02, pz, 1.47, 2.77, 0.09, red, 0.53)
      for (const f of [-1, 1]) {
        const flagX = px + side * 1.05,
          flagZ = pz + f * 0.063
        star(g, flagX, 4.13, flagZ, 0.58)
        for (const k of [-1, 1]) g.box(flagX, 4.02 + k * 1.18, flagZ, 1.46, 0.08, 0.019, gold, 0.78)
      }
    }
  for (const end of [-1, 1]) {
    const z = 43 + end * 23
    for (let j = -12; j < 12; j++) {
      const knot = (n: number): P => [(8.7 * n) / 12, 4.36 + 1.07 * (n / 12) ** 2, z]
      const [x, y] = knot(j)
      g.line(knot(j), knot(j + 1), 0.077, fir, 0.52)
      festive[(j + 12) % 4].ball(x, y - 0.116, z, 0.104, j % 2 ? gold : 0xffedbc, 1.6)
      shine[(j + 12) % 4].glow(x, y - 0.116, z, 0.84, gold)
    }
    star(g, 0, 3.85, z, 0.56)
  }
  // Paired snow edges and foot crossings distinguish the pedestrian centre.
  for (const x of [-25, 26, 72, -67]) {
    for (const s of [-1, 1]) {
      for (const [a, b] of [
        [-32, -2],
        [10, 75],
        [87, 115],
        [127, 158],
      ]) {
        g.box(x + s * 5.22, 0.055, (a + b) / 2, 0.5, 0.105, b - a, snow)
        g.box(x + s * 6.62, 0.038, (a + b) / 2, 2.3, 0.048, b - a, 0xb3c6de)
      }
    }
    for (const z of [13, 70, 90, 112])
      for (let i = -3; i <= 3; i++) g.box(x + i * 1.36, 0.064, z, 0.71, 0.012, 2.43, 0xcbdded)
  }
}
