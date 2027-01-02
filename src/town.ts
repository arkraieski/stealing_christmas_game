import { Geo, type VertexPosition, wood, red, dark, gold, snow } from './render'
import { PI, cos, sin } from './valley'
import { star, pine } from './models'
import type { Site } from './world'

const fir = 0x126449,
  spruce = 0x073e3c

export function livingRoom(geometry: Geo, halo: Geo, x: number, y: number, z: number, obstacle: Obstacle) {
  // A bordered rug, sofa and cushions flank a clear path from the door to the tree.
  geometry.box(x, y + 0.16, z, 7, 0.03, 7, gold)
  geometry.box(x, y + 0.18, z, 6.7, 0.03, 6.7, 0x9b2642, 0.36)
  geometry.box(x - 4, y + 0.53, z, 1.6, 0.8, 4.6, fir)
  geometry.box(x - 4.7, y + 1.08, z, 0.35, 1.3, 4.6, spruce)
  obstacle(x - 4, z, 1.6, 4.6, 1.5)
  for (const side of [-1, 1]) {
    geometry.box(x - 4, y + 1, z + side * 2.1, 1.6, 0.62, 0.4, spruce)
    geometry.box(x - 4.26, y + 1.26, z + side, 0.38, 0.7, 0.8, red, 0.4, side * 0.2)
  }
  const hearth = z + 5.5
  const back = hearth + 0.73
  geometry.box(x - 1, y + 3.5, back, 3.8, 2.4, 0.15, spruce, 0.24)
  for (const side of [-1, 1]) {
    const windowX = x + side * 4.6
    geometry.box(windowX, y + 2.3, back, 2.36, 2.84, 0.2, wood)
    geometry.box(windowX, y + 2.3, back - 0.12, 2.04, 2.55, 0.08, 0x506ea9, 0.88)
    geometry.box(windowX, y + 2.3, back - 0.2, 0.12, 2.6, 0.1, wood)
    geometry.box(windowX, y + 2.3, back - 0.2, 2.05, 0.12, 0.1, wood)
    geometry.box(windowX, y + 0.92, back - 0.22, 2.8, 0.16, 0.54, wood)
    geometry.box(windowX, y + 3.82, back - 0.2, 3.22, 0.09, 0.1, gold)
    for (const edge of [-1, 1])
      geometry.box(windowX + edge * 1.2, y + 2.33, back - 0.36, 0.62, 2.9, 0.18, red, 0.35)
    const stockingX = x - 1 + side * 1.6
    geometry.box(stockingX, y + 1.99, hearth - 1, 0.36, 0.72, 0.16, red, 0.56)
    geometry.box(stockingX, y + 2.32, hearth - 1, 0.45, 0.18, 0.2, snow, 0.6)
    geometry.box(stockingX - 0.1, y + 1.65, hearth - 1, 0.56, 0.28, 0.17, red, 0.56)
  }
  geometry.box(x - 1, y + 1.22, hearth, 4.1, 2.4, 1.4, 0x793937)
  geometry.box(x - 1, y + 1, hearth - 0.73, 2.65, 1.64, 0.1, dark)
  geometry.box(x - 1, y + 2.47, hearth, 4.6, 0.21, 1.94, wood)
  obstacle(x - 1, hearth, 4.1, 1.5, 2.55)
  for (let index = -3; index <= 3; index++) {
    geometry.cone(x - 1 + index * 0.31, y + 0.3, hearth - 0.88, 0.26,
      1.14 - Math.abs(index) * 0.2, index % 2 ? 0xff6922 : gold, 0, 6, 1)
  }
  halo.glow(x - 1, y + 0.86, hearth - 1.15, 3.3, 0xff8622)
  wreath(geometry, x - 1, y + 3.6, back - 0.18, 0.74)
}

// Face the street (-Z). Keep all trim clear of shop doorways.
function wreath(geometry: Geo, x: number, y: number, z: number, radius: number) {
  for (let index = 0; index < 16; index++) {
    const angle = (index * PI) / 8,
      lightX = x + sin(angle) * radius,
      lightY = y + cos(angle) * radius
    geometry.box(
      lightX,
      lightY,
      z,
      radius * 0.53,
      radius * 0.39,
      0.21,
      index % 2 ? fir : spruce,
      0.43,
      -angle,
    )
    if (index % 2 === 0)
      geometry.ball(lightX, lightY, z - 0.14, radius * 0.106, index % 4 ? red : gold, 0.95, 1, 1, 5)
  }
  for (const side of [-1, 1]) {
    geometry.box(
      x + side * radius * 0.245,
      y - radius,
      z - 0.18,
      radius * 0.46,
      radius * 0.32,
      0.12,
      red,
      0.69,
      side * 0.3,
    )
    geometry.box(
      x + side * radius * 0.19,
      y - radius * 1.28,
      z - 0.14,
      radius * 0.2,
      radius * 0.56,
      0.1,
      red,
      0.58,
      side * 0.38,
    )
  }
  geometry.ball(x, y - radius, z - 0.29, radius * 0.158, gold, 1)
}

export function frontage(
  geometry: Geo,
  lights: Geo,
  halo: Geo,
  x: number,
  y: number,
  z: number,
  buildingWidth: number,
  depth: number,
  height: number,
  shop: string,
) {
  const front = z - depth / 2,
    crest = y + height + buildingWidth * 0.092
  const accent = shop === 'station' ? 0x2955ac : shop === 'mall' ? fir : red
  const radius = Math.min(buildingWidth * 0.047, 1.1)
  // Half-timbered gables, shutters and a pair of porch lanterns.
  for (const side of [-1, 1]) {
    geometry.line(
      [x + side * buildingWidth * 0.36, y + height, front - 0.08],
      [x + side * buildingWidth * 0.117, y + height + buildingWidth * 0.153, front - 0.08],
      0.094,
      0xb67952,
      0.31,
    )
    geometry.box(
      x + side * buildingWidth * 0.117,
      y + height + buildingWidth * 0.079,
      front - 0.1,
      0.18,
      buildingWidth * 0.158,
      0.19,
      0x9f603f,
      0.3,
    )
    const windowX = x + side * buildingWidth * 0.315
    if (shop && shop !== 'toys') {
      const width = 0.42
      for (let index = -4; index <= 4; index++) {
        const center = windowX + index * width,
          right = center + width / 2,
          left = center - width / 2,
          color = index % 2 ? snow : accent
        geometry.quad(
          [left, y + 3.56, front - 0.21],
          [right, y + 3.56, front - 0.21],
          [right, y + 3.08, front - 1.58],
          [left, y + 3.08, front - 1.58],
          color,
          0.55,
        )
        geometry.box(center, y + 2.97, front - 1.58, width, 0.23, 0.07, color, 0.49)
        geometry.tri(
          [left, y + 2.86, front - 1.6],
          [right, y + 2.86, front - 1.6],
          [center, y + 2.73, front - 1.6],
          color,
          0.55,
        )
      }
      geometry.box(windowX, y + 3.55, front - 0.26, 3.86, 0.14, 0.38, snow)
      geometry.box(windowX, y + 0.59, front - 0.29, 2.49, 0.32, 0.42, fir, 0.48)
      for (let index = -2; index <= 2; index++)
        geometry.ball(
          windowX + index * 0.46,
          y + 0.64,
          front - 0.53,
          0.087,
          index % 2 ? red : gold,
          0.94,
        )
    } else if (!shop) {
      for (const side of [-1, 1]) {
        const shutterX = windowX + side * 1.44
        geometry.box(shutterX, y + 1.83, front - 0.22, 0.56, 1.77, 0.11, spruce, 0.44)
        for (const edge of [-1, 1])
          geometry.box(shutterX, y + 1.83 + edge * 0.61, front - 0.294, 0.49, 0.085, 0.06, fir, 0.5)
      }
    }
    const post = x + side * (shop ? 2.22 : 1.3)
    geometry.box(post, y + 2.52, front - 0.32, 0.33, 0.7, 0.38, dark)
    lights.box(post, y + 2.52, front - 0.35, 0.27, 0.49, 0.39, 0xffd680, 1)
    geometry.cone(post, y + 2.86, front - 0.32, 0.32, 0.24, dark, 0, 4)
    halo.glow(post, y + 2.5, front - 0.59, 1.45, gold)
    // The back of each block is visible from the next street.
    const rear = z + depth / 2 + (shop ? 0.235 : 0.06)
    for (let floor = 0; floor < Math.floor(height / 3); floor++) {
      const windowY = y + 1.8 + floor * 3
      geometry.box(windowX, windowY, rear, 2.17, 1.94, 0.14, wood)
      lights.box(windowX, windowY, rear + 0.08, 1.86, 1.61, 0.08, 0xffbb58, 0.86)
      geometry.box(windowX, windowY, rear + 0.14, 0.12, 1.7, 0.08, wood)
      geometry.box(windowX, windowY, rear + 0.14, 1.91, 0.11, 0.08, wood)
      geometry.box(windowX, windowY - 0.94, rear + 0.16, 2.35, 0.17, 0.42, snow)
    }
  }
  if (shop) {
    wreath(lights, x, crest, front - 0.18, radius)
    star(lights, x, crest, front - 0.32, radius * 0.59)
    // A warm timber display at the far end of each shop.
    const back = z + depth / 2 - 0.27
    geometry.box(x, y + 2.45, back, 5.7, 4.9, 0.16, wood, 0.52)
    geometry.box(x, y + 2.45, back - 0.1, 5.3, 4.5, 0.08, spruce, 0.45)
    wreath(geometry, x, y + 2.47, back - 0.28, 1.44)
    for (const side of [-1, 1]) pine(geometry, x + side * 3.64, y + 0.14, back - 0.76, 3.5)
  } else {
    geometry.box(x, crest, front - 0.11, 0.2, buildingWidth * 0.186, 0.2, 0x9f603f, 0.33)
    if (x < 0) wreath(lights, x, crest, front - 0.26, radius * 0.83)
    else star(lights, x, crest, front - 0.26, radius * 0.79)
    geometry.box(x, y + 3.23, front - 0.44, 2.1, 0.2, 1.06, wood)
    geometry.box(x, y + 3.37, front - 0.44, 2.19, 0.15, 1.12, snow)
  }
}

type Obstacle = (x: number, z: number, width: number, depth: number, height: number) => void

export function square(geometry: Geo, halo: Geo, festive: Geo[], shine: Geo[], { obstacle, post }: Site) {
  const polar = (radius: number, angle: number, y = 0.113): VertexPosition => [
    sin(angle) * radius,
    y,
    43 + cos(angle) * radius,
  ]
  // Ice mosaic around the Grand Fir, flush with the square.
  for (let sector = 0; sector < 64; sector++) {
    const angle = (sector * PI) / 32,
      nextAngle = ((sector + 1) * PI) / 32
    for (const [inner, outer, color] of [
      [18.3, 19, 0x6985ac],
      [17.94, 18.16, snow],
      [14.8, 14.95, snow],
      [4, 4.5, 0x739ac1],
    ]) {
      geometry.quad(
        polar(inner, angle),
        polar(outer, angle),
        polar(outer, nextAngle),
        polar(inner, nextAngle),
        color,
      )
    }
    if (sector % 4 === 0) {
      const tip = polar(sector % 8 === 0 ? 14.1 : 10.4, angle)
      const base = polar(4.5, angle)
      geometry.tri(base, tip, polar(6.1, angle - 0.134), snow)
      geometry.tri(base, tip, polar(6.1, angle + 0.134), 0x94b5dc)
    }
    if (sector % 2 === 1) {
      geometry.quad(
        polar(15.55, angle),
        polar(16.42, angle + 0.037),
        polar(17.29, angle),
        polar(16.42, angle - 0.037),
        snow,
      )
    }
  }
  // Leave the approaches, relays and gift routes open.
  for (const side of [-1, 1])
    for (const end of [-1, 1]) {
      const x = side * 13,
        z = 43 + end * 14
      geometry.box(x, 0.08, z, 4.5, 0.018, 1.3, 0x91add1)
      for (const leg of [-1, 1]) {
        geometry.box(x + leg * 1.34, 0.38, z, 0.2, 0.64, 0.67, dark)
        geometry.box(x + leg * 1.34, 0.86, z + end * 0.34, 0.19, 1.1, 0.17, dark)
      }
      for (let index = 0; index < 3; index++)
        geometry.box(x, 0.69, z + (index - 1) * 0.26, 3.56, 0.15, 0.24, 0xab6242, 0.32)
      for (let index = 0; index < 2; index++)
        geometry.box(x, 1.04 + 0.25 * index, z + end * 0.36, 3.56, 0.22, 0.13, wood, 0.33)
      geometry.box(x, 1.43, z + end * 0.36, 3.63, 0.11, 0.22, snow)
      obstacle(x, z, 3.5, 0.78, 1.35)
      const planterX = x - side * 2.58
      geometry.cone(planterX, 0, z, 0.44, 0.75, spruce, 0.34, 8, 0.37)
      geometry.cone(planterX, 0.7, z, 0.48, 0.14, gold, 0.45, 8, 0.58)
      pine(geometry, planterX, 0.77, z, 3.4)
      obstacle(planterX, z, 0.73, 0.73, 2.6)
      for (let index = 0; index < 10; index++) {
        const lightX = planterX + 0.59 * sin((index * PI) / 5),
          lightZ = z + 0.59 * cos((index * PI) / 5)
        festive[index % 4].ball(lightX, 1.78, lightZ, 0.075, index % 2 ? gold : red, 1.6)
        shine[index % 4].glow(lightX, 1.78, lightZ, 0.48, gold)
      }
      // Glowing decorative ribbons frame the main approaches.
      const poleX = side * 8.7,
        poleZ = 43 + end * 23
      geometry.cone(poleX, 0, poleZ, 0.41, 0.65, dark, 0.29, 8)
      geometry.cone(poleX, 0.57, poleZ, 0.146, 5.3, red, 0.146, 8, 0.59)
      for (let index = 0; index < 9; index++)
        geometry.cone(poleX, 0.74 + index * 0.58, poleZ, 0.152, 0.24, snow, 0.152, 8)
      geometry.cone(poleX, 5.66, poleZ, 0.48, 0.22, dark, 0.35, 6)
      geometry.cone(poleX, 5.88, poleZ, 0.32, 0.76, dark, 0.47, 6)
      festive[0].cone(poleX, 5.88, poleZ, 0.34, 0.76, 0xffda79, 0.49, 6, 1)
      geometry.cone(poleX, 6.64, poleZ, 0.63, 0.49, dark, 0, 6)
      geometry.cone(poleX, 6.76, poleZ, 0.57, 0.49, snow, 0, 6)
      shine[0].glow(poleX, 6.24, poleZ, 3, gold)
      post(poleX, poleZ, 0.82, 7.25)
      geometry.box(poleX + side * 1.02, 5.48, poleZ, 2.12, 0.13, 0.11, gold, 0.6)
      geometry.box(poleX + side * 1.05, 4.02, poleZ, 1.47, 2.77, 0.09, red, 0.53)
      for (const face of [-1, 1]) {
        const flagX = poleX + side * 1.05,
          flagZ = poleZ + face * 0.063
        star(festive[1], flagX, 4.13, flagZ, 0.58)
        for (const edge of [-1, 1])
          geometry.box(flagX, 4.02 + edge * 1.18, flagZ, 1.46, 0.08, 0.019, gold, 0.78)
      }
    }
  for (const end of [-1, 1]) {
    const z = 43 + end * 23
    for (let index = -12; index < 12; index++) {
      const knot = (knotIndex: number): VertexPosition => [
        (8.7 * knotIndex) / 12,
        4.36 + 1.07 * (knotIndex / 12) ** 2,
        z,
      ]
      const [x, y] = knot(index)
      geometry.line(knot(index), knot(index + 1), 0.077, fir, 0.52)
      festive[(index + 12) % 4].ball(x, y - 0.116, z, 0.104, index % 2 ? gold : 0xffedbc, 1.6)
      shine[(index + 12) % 4].glow(x, y - 0.116, z, 0.84, gold)
    }
    star(festive[0], 0, 3.85, z, 0.56)
  }
  // Paired snow edges and foot crossings distinguish the pedestrian centre.
  for (const x of [-25, 26, 72, -67]) {
    for (const side of [-1, 1]) {
      for (const [start, end] of [
        [-32, -2],
        [10, 75],
        [87, 115],
        [127, 158],
      ]) {
        geometry.box(x + side * 5.22, 0.055, (start + end) / 2, 0.5, 0.105, end - start, snow)
        geometry.box(x + side * 6.62, 0.038, (start + end) / 2, 2.3, 0.048, end - start, 0xb3c6de)
      }
    }
    for (const z of [13, 70, 90, 112])
      for (let index = -3; index <= 3; index++)
        geometry.box(x + index * 1.36, 0.064, z, 0.71, 0.012, 2.43, 0xcbdded)
  }
}
