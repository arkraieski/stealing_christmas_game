import { Geo, type VertexPosition, dark, red, wood, gold, snow, ice } from './render'
import { cos, sin, PI, mirrorLake, district } from './valley'
import { star } from './models'
import type { Site } from './world'
import { lightLayers } from './cheer'

const brass = 0xd0994d, pine = 0x125347, wine = 0x962039, mint = 0x62fff1, pink = 0xff4e99

// These details use fixed positions. Never advance the valley's seeded spawn stream.
function lamp(site: Site, area: number, layer: number, x: number, y: number, z: number, color: number, r: number) {
  site.geometry.ball(x, y, z, r * 0.91, dark, 0, 1, 1, 6)
  site.festive[area][layer].ball(x, y, z, r, color, 1, 1, 1, 6)
  site.shine[area][layer].glow(x, y, z, r * 7, color)
}

function frostpeak(site: Site) {
  const g = site.geometry
  // A crossed pair of vintage skis over the lodge entrance.
  for (const side of [-1, 1]) {
    const dx = side * 0.55
    g.line([-dx * 3, 122.8, -316.7], [dx * 3, 127.6, -316.7], 0.24, red, 0.5)
    g.line([dx * 1.9, 126.72, -316.7], [dx * 2.4, 127.12, -316.7], 0.25, snow)
    g.ball(dx * 3, 127.6, -316.7, 0.27, red)
    for (let i = 0; i < 7; i++) {
      const x = side * (2.7 + i * 1.12)
      g.cone(x, 125.82 - Math.abs(x) * 0.21, -316.6, 0.17, -0.4 - (i % 3) * 0.28, ice, 0, 5, 0.4)
    }
  }
  star(site.festive[0][0], 0, 125.1, -316.32, 1.35)
  site.shine[0][0].glow(0, 125.1, -315.85, 4, gold)
}

function hollyHeights(site: Site) {
  const g = site.geometry
  for (const house of site.buildings) {
    if (district(house.x, house.z) !== 1) continue
    const { x, z, width, depth } = house
    const front = z - depth / 2 - 3
    // Leave the cottage's loading bay wide enough to park beside the tree route.
    const gate = house.open ? 4.8 : 3
    for (const side of [-1, 1]) {
      const mid = x + side * (width / 2 + gate) / 2, length = width / 2 - gate
      for (const y of [0.42, 1]) g.box(mid, y, front, length, 0.15, 0.13, wood)
      for (let i = 0; i <= 8; i++) {
        const px = mid + length * (i / 8 - 0.5)
        g.box(px, 0.62, front, 0.26, 1.27, 0.21, 0xd8b988)
        g.box(px, 1.29, front, 0.31, 0.13, 0.28, snow)
        if (!(i % 2)) lamp(site, 1, (i / 2) % lightLayers, px, 1.05, front - 0.19, i % 4 ? gold : red, 0.1)
      }
      site.obstacle(mid, front, length + 0.25, 0.24, 1.33)
      const post = x + side * gate
      site.obstacle(post, front, 0.45, 0.45, 2.57)
      g.box(post, 0.98, front, 0.45, 1.97, 0.45, pine)
      g.box(post, 1.96, front, 0.64, 0.14, 0.64, snow)
      lamp(site, 1, 0, post, 2.25, front, gold, 0.32)
      for (let i = 0; i < 3; i++)
        g.ball(mid + (i - 1) * 1.4, 0, front - 0.15, 1, snow, 0, 0.39, 0.66)
    }
    // Red letterbox with raised flag.
    g.box(x - gate, 1.52, front - 0.48, 0.76, 0.56, 0.65, red, 0.35)
    g.box(x - gate, 1.59, front - 0.82, 0.48, 0.075, 0.05, dark)
    g.box(x - gate + 0.42, 1.86, front - 0.42, 0.07, 0.68, 0.1, brass)
    g.box(x - gate + 0.54, 2.13, front - 0.42, 0.28, 0.16, 0.1, red)
  }
}

// Starfall's clock sits on the rear shop overlooking the square.
function clockTower(site: Site) {
  const g = site.geometry, x = 50, z = 60, y = 20
  g.box(x, 13, z, 6, 17, 6, 0x965044, 0.2)
  for (const side of [-1, 1]) {
    for (const end of [-1, 1])
      g.box(x + side * 2.9, 14, z + end * 2.9, 0.45, 16, 0.45, wood)
    g.box(x, y + side * 2.9, z, 6.8, 0.44, 6.8, brass, 0.45)
    g.box(x, y + side * 2.9 + 0.3, z, 6.95, 0.22, 6.95, snow)
  }
  g.box(x, 21.75, z, 6, 2.5, 6, 0x965044, 0.2)
  g.cone(x, 23.3, z, 5.2, 6, pine, 0.36, 8)
  g.cone(x, 24.5, z, 4.46, 5.1, snow, 0.36, 8)
  g.cone(x, 29, z, 0.16, 2.5, brass, 0.07)
  star(site.festive[2][1], x, 31.6, z, 1.5)
  site.shine[2][1].glow(x, 31.6, z - 0.5, 5, gold)
  const face = z - 3.04
  const point = (angle: number, r: number, offset = 0): VertexPosition =>
    [x + r * sin(angle), y + r * cos(angle), face - offset]
  for (let i = 0; i < 24; i++) {
    const a = i * PI / 12, b = a + PI / 12
    g.tri([x, y, face], point(a, 2.52), point(b, 2.52), 0x47526a)
    site.festive[2][0].tri(point(0, 0, 0.03), point(a, 2.52, 0.03), point(b, 2.52, 0.03), 0xffdb82, 1)
    g.line(point(a, 2.52), point(b, 2.52), 0.12, brass, 0.55)
    if (i % 2 === 0) g.line(point(a, 1.86, 0.1), point(a, 2.23, 0.1), 0.09, dark)
  }
  const hand = (length: number, width: number) => {
    const geo = new Geo()
    geo.box(0, length * 0.4, 0, width, length * 1.2, 0.08, dark)
    const mesh = geo.mesh('clock hand')
    mesh.position.set(x, y, face - 0.23)
    return mesh
  }
  return { hour: hand(1.36, 0.23), minute: hand(1.91, 0.14) }
}

function tinselRow(site: Site) {
  const g = site.geometry
  for (const { x, z, width, depth, height } of site.buildings) {
    if (district(x, z) !== 3) continue
    const front = z - depth / 2 - 1.32
    const stripe = x === 51 ? pink : mint
    // A marquee of alternating warm and cool bulbs over the shopping street.
    g.box(x, height - 0.32, front + 0.52, width, 1, 1.28, wine)
    g.box(x, height + 0.22, front + 0.5, width + 0.3, 0.15, 1.43, snow)
    for (let i = 0; i < 24; i++)
      lamp(site, 3, i % lightLayers, x + width * (i - 11.5) / 24, height - 0.34, front - 0.2, i % 2 ? stripe : gold, 0.17)
    if (z > 120) continue
    for (const side of [-1, 1]) {
      const pole = x + side * (width / 2 - 0.6)
      for (let i = 0; i < 12; i++)
        g.cone(pole, i * 0.51, front, 0.33, 0.51, i % 2 ? red : snow, 0.33, 8, 0.45)
      const hook = (a: number): VertexPosition =>
        [pole - side * (1 - cos(a)), 6.12 + sin(a), front]
      for (let i = 0; i < 10; i++)
        g.line(hook(i * PI / 10), hook((i + 1) * PI / 10), 0.31, i % 2 ? red : snow, 0.55)
      lamp(site, 3, 0, pole - side * 2, 6, front, stripe, 0.38)
      site.obstacle(pole, front, 0.66, 0.66, 6.2)
    }
  }
  const bow = site.festive[3][1]
  for (const side of [-1, 1]) {
    bow.box(51 + side * 1.45, 12.3, 88, 1.22, 5.2, 0.49, red, 0.8, side * 0.62)
    bow.ball(51 + side * 2.02, 14.55, 88, 2.18, red, 0.94, 0.76, 0.47)
    bow.ball(51 + side * 2.31, 14.36, 87.44, 1.31, wine, 0.56, 0.6, 0.47)
  }
  bow.ball(51, 14.15, 87.4, 1.18, gold, 1)
  site.shine[3][1].glow(51, 14.15, 86.24, 5, pink)
}

function parcelPoint(site: Site) {
  const g = site.geometry
  for (const side of [-1, 1]) {
    const x = 146 + side * 12
    const top = side === 1 ? 32 : 26
    for (let y = 10; y < top; y += 2)
      g.cone(x, y, 49, 2, 2, y % 4 ? red : snow, 2, 12, 0.32)
    g.cone(x, top, 49, 2.36, 0.68, dark, 2.36, 12)
    g.cone(x, top + 0.68, 49, 2.37, 0.18, snow, 2.31, 12)
    g.cone(x, top + 0.87, 49, 1.9, 0.01, dark, 0, 12)
    for (let i = 0; i < 8; i++)
      lamp(site, 4, i % lightLayers, x + 2.33 * cos(i * PI / 4), top + 0.4,
        49 + 2.33 * sin(i * PI / 4), red, 0.25)
    // Loading bays and hazard stripes either side of the freight entrance.
    const bay = 146 + side * 12.4
    g.box(bay, 2.6, 23.63, 7.5, 5.2, 0.42, dark)
    for (let i = 0; i < 12; i++)
      g.box(bay, 0.22 + i * 0.39, 23.36, 6.6, 0.37, 0.18, 0x698799)
    for (const edge of [-1, 1])
      for (let i = 0; i < 10; i++)
        g.box(bay + edge * 3.55, 0.28 + i * 0.49, 23.27, 0.5, 0.49, 0.22, i % 2 ? dark : gold, 0.4)
    for (let i = -1; i <= 1; i++)
      lamp(site, 4, i + 2, bay + i, 5.63, 23.1, gold, 0.25)
    for (let i = 0; i < 3; i++) {
      const cx = 146 + side * (17 + (i % 2) * 1.98), cy = 0.94 + (i === 2 ? 1.88 : 0)
      g.box(cx, cy, 20, 1.9, 1.88, 1.9, wood, 0.33)
      for (const tilt of [-1, 1])
        g.box(cx, cy, 19, 2.37, 0.18, 0.1, 0xe3a967, 0.38, tilt * PI / 4)
      g.box(cx, cy + 0.96, 20, 1.96, 0.1, 1.95, snow)
    }
    site.obstacle(146 + side * 17, 20, 1.9, 1.9, 3.85)
    site.obstacle(146 + side * 18.98, 20, 1.9, 1.9, 1.95)
  }
  // An illuminated factory cog on the gable.
  for (let i = 0; i < 12; i++) {
    const a = i * PI / 6
    const p = (angle: number): VertexPosition => [146 + 3.1 * sin(angle), 13.6 + 3.1 * cos(angle), 23.6]
    g.line(p(a), p(a + PI / 6), 0.49, brass, 0.52)
    g.box(146 + 3.8 * sin(a), 13.6 + 3.8 * cos(a), 23.6, 1, 1.25, 0.8, brass, 0.45, -a)
    lamp(site, 4, i % lightLayers, 146 + 3.1 * sin(a), 13.6 + 3.1 * cos(a), 23, gold, 0.23)
  }
}

function mirrorVillage(site: Site) {
  const g = site.geometry
  const { x, z } = mirrorLake
  // Keep the huts inside the oval circuit, clear of the western cache.
  for (const [dx, dz, paint] of [[-11, 0, red], [9, -6, 0x127979], [3, 10, 0x385fa1]]) {
    const cx = x + dx, cz = z + dz
    g.box(cx, 0.21, cz, 5.9, 0.28, 4.8, wood)
    g.box(cx, 1.93, cz, 5.6, 3.22, 4.4, paint, 0.32)
    site.obstacle(cx, cz, 5.9, 4.8, 4.85)
    site.buildings.push({ x: cx, z: cz, width: 5.9, depth: 4.8, height: 4.85, open: false })
    for (const side of [-1, 1]) {
      const face = cz + 2.2 * side
      g.tri([cx - 2.8, 3.52, face], [cx + 2.8, 3.52, face], [cx, 4.94, face], paint, 0.32)
      g.box(cx + side * 1.52, 4.26, cz, 3.74, 0.36, 5.1, snow, 0, -side * 0.45)
      g.box(cx + 1.29, 2, face, 1.93, 1.53, 0.13, dark)
      site.festive[5][side > 0 ? 2 : 1].box(cx + 1.29, 2, face + side * 0.09, 1.68, 1.31, 0.08, gold, 1)
      g.box(cx + 1.29, 2, face + side * 0.18, 0.09, 1.36, 0.09, wood)
      site.shine[5][side > 0 ? 2 : 1].glow(cx + 1.29, 2, face + side * 0.22, 3, gold)
    }
    g.box(cx - 1.2, 1.56, cz - 2.23, 1.42, 2.55, 0.15, wood)
    g.cone(cx + 1.8, 3.9, cz + 1, 0.22, 1.97, dark, 0.22)
    g.cone(cx + 1.8, 5.87, cz + 1, 0.41, 0.26, dark)
    for (let i = -4; i <= 4; i++) {
      const y = 4.51 - Math.abs(i) * 0.31
      g.cone(cx + i * 0.64, y + 0.15, cz - 2.5, 0.12, -0.65 + (i % 2) * 0.2, ice, 0, 5, 0.5)
      lamp(site, 5, (i + 4) % lightLayers, cx + i * 0.64, y, cz - 2.6, mint, 0.14)
    }
    g.cone(cx - 1.3, 0.1, cz - 5.2, 1.15, 0.01, snow, 0, 12)
    g.cone(cx - 1.3, 0.12, cz - 5.2, 0.9, 0.01, 0x214068, 0, 12)
  }
  for (let i = 0; i < 11; i++) {
    const px = x - 20 + i * 3.8, pz = z + 19 + 2 * sin(i)
    const height = 3 + 6 * (0.5 + 0.5 * cos(i * 1.89))
    g.cone(px, 0.04, pz, 1.7, height * 0.7, 0x4bafcf, 1.24, 5, 0.3)
    g.cone(px, 0.04 + height * 0.7, pz, 1.24, height * 0.3, ice, 0, 5, 0.48)
    site.obstacle(px, pz, 2.8, 2.8, height)
    lamp(site, 5, i % lightLayers, px, height, pz, mint, 0.41)
  }
}

export function buildDistricts(site: Site) {
  frostpeak(site)
  hollyHeights(site)
  const clock = clockTower(site)
  tinselRow(site)
  parcelPoint(site)
  mirrorVillage(site)
  return clock
}
