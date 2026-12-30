import { Geo, wood, red, dark, snow, gold, type VertexPosition } from './render'
import { PI, cos, sin, guns, Weapon } from './valley'
import { patrolSeatHeight } from './patrolSled'
export function gift(geometry: Geo, x: number, y: number, z: number, radius: number, color = red) {
  geometry.box(x, y + radius * 0.48, z, radius, radius * 0.94, radius, color)
  geometry.box(x, y + radius * 0.86, z, radius * 1.05, radius * 0.2, radius * 1.05, color)
  geometry.box(x, y + radius * 0.5, z, radius * 0.18, radius, radius * 1.06, gold, 0.38)
  geometry.box(x, y + radius * 0.5, z, radius * 1.06, radius, radius * 0.18, gold, 0.4)
  for (let side of [-1, 1])
    geometry.box(
      x + side * radius * 0.13,
      y + radius * 1.06,
      z,
      radius * 0.29,
      radius * 0.13,
      radius * 0.14,
      gold,
      0.45,
      side * 0.5,
    )
}
export function star(geometry: Geo, x: number, y: number, z: number, radius: number) {
  for (let segment = 0; segment < 10; segment++) {
    const vertex = (index: number): VertexPosition => [
      x + sin((PI * index) / 5) * radius * (index % 2 ? 0.45 : 1),
      y + cos((PI * index) / 5) * radius * (index % 2 ? 0.45 : 1),
      z,
    ]
    geometry.tri(
      vertex(segment),
      [x, y, z - radius * 0.3],
      vertex(segment + 1),
      segment % 2 ? 0xffce3e : 0xfff49c,
      1,
    )
  }
}
export function pine(geometry: Geo, x: number, y: number, z: number, treeHeight: number, lush = false) {
  geometry.cone(x, y - 0.45, z, treeHeight * 0.039, treeHeight * 0.45, wood, treeHeight * 0.024, 6)
  for (let index = 0; index < 3; index++) {
    let radius = treeHeight * (0.245 - 0.045 * index),
      base = y + treeHeight * (0.14 + index * 0.205),
      tierHeight = treeHeight * (0.5 - 0.02 * index)
    geometry.cone(x, base, z, radius, tierHeight, index ? 0x0b5549 : 0x0c403c, 0, 8)
    geometry.cone(
      x,
      base + tierHeight * 0.17,
      z,
      radius * 0.91,
      tierHeight * 0.9,
      index === 2 ? snow : 0xc3e2ff,
      0,
      8,
    )
    if (lush)
      for (let branch = 0; branch < 8; branch++) {
        let angle = (branch * PI) / 4
        geometry.cone(
          x + cos(angle) * radius * 0.55,
          base + tierHeight * 0.12,
          z + sin(angle) * radius * 0.55,
          radius * 0.375,
          tierHeight * 0.53,
          0xdfedff,
          0,
          5,
        )
      }
  }
}
export function person(kind: string, index: number, seated = false) {
  let geometry = new Geo(),
    patrol = kind === 'Patrol',
    color = patrol
      ? 0x3355bf
      : kind === 'Courier'
        ? 0xff6131
        : [0xcc425d, 0x4e9992, 0xf19d38, 0x965dbc, 0x16a6be][index % 5],
    skin = [0xf5af7c, 0xffcb9f, 0xb97151][index % 3]
  for (let side of [-1, 1]) {
    if (seated) {
      geometry.line([side * 0.16, 0.54, 0], [side * 0.48, 0.47, 0.29], 0.115, dark)
      geometry.line([side * 0.48, 0.47, 0.29], [side * 0.58, 0.1, 0.12], 0.1, dark)
      geometry.box(side * 0.58, 0.065, 0.2, 0.22, 0.17, 0.35, wood)
      continue
    }
    geometry.box(0.137 * side, 0.29, 0, 0.208, 0.46, 0.225, dark)
    geometry.box(0.137 * side, 0.115, 0.05, 0.23, 0.18, 0.35, wood)
    if (kind === 'Skier') geometry.box(0.14 * side, 0.067, 0.1, 0.14, 0.065, 1.65, red)
  }
  geometry.cone(0, 0.43, 0, 0.342, 0.62, color, 0.255, 9, 0.28)
  geometry.cone(0, 0.48, 0, 0.34, 0.074, snow, 0.33)
  geometry.box(0, 1.04, 0, 0.53, 0.19, 0.58, patrol ? gold : red, 0.35)
  if (!patrol)
    for (let side of [-1, 1]) {
      geometry.box(side * 0.343, 0.8, 0, 0.17, 0.5, 0.22, color, 0.28, side * 0.3)
      geometry.ball(side * 0.42, 0.59, 0.035, 0.117, dark)
    }
  geometry.ball(0, 1.36, 0, 0.354, skin, 0.42)
  for (let side of [-1, 1]) geometry.ball(0.125 * side, 1.355, 0.312, 0.042, dark, 0.1, 1.49)
  geometry.ball(0, 1.285, 0.334, 0.082, 0xff795c, 0.5)
  geometry.cone(0, 1.54, 0, 0.361, 0.262, color, 0.179, 10, 0.37)
  geometry.cone(0, 1.49, 0, 0.38, 0.111, patrol ? dark : snow, 0.38, 10)
  if (patrol) star(geometry, 0, 1.628, 0.33, 0.097)
  else geometry.ball(0, 1.838, 0, 0.117, snow)
  if (kind === 'Courier') gift(geometry, 0, 0.66, -0.38, 0.48, 0x25ad89)
  if (kind === 'Sledder') geometry.box(0, 0.29, 0, 0.85, 0.19, 1.85, wood)
  const mesh = geometry.mesh(kind)
  const arms = patrol
    ? [-1, 1].map((side) => {
        const sleeve = new Geo()
        sleeve.box(side * 0.073, -0.24, 0, 0.17, 0.5, 0.22, color, 0.28, side * 0.3)
        sleeve.ball(side * 0.15, -0.45, 0.035, 0.117, dark)
        const arm = sleeve.mesh('Patrol sleeve')
        arm.parent = mesh
        arm.position.set(side * 0.27, 1.04, 0)
        return arm
      })
    : undefined
  return { mesh, arms }
}
export function snowmobileModel(patrol = false) {
  const geometry = new Geo(),
    width = 1.1,
    depth = 2.6,
    color = patrol ? 0x1647ab : red
  geometry.box(0, 0.63, 0, width, 0.64, depth, color, 0.18)
  geometry.box(0, 0.4, depth * 0.5, width, 0.21, 0.2, dark)
  for (let side of [-1, 1]) {
    geometry.box(side * 0.43, 0.125, 0.1, 0.14, 0.17, depth + 0.4, gold)
    geometry.box(side * width * 0.31, 0.745, depth * 0.51, 0.29, 0.209, 0.11, 0xffeeaf, 1)
    geometry.box(side * width * 0.31, 0.745, -depth * 0.51, 0.29, 0.209, 0.11, red, 1)
  }
  geometry.box(0, 1, -0.58, 0.89, 0.61, 0.6, dark)
  geometry.box(0, 1.11, 0.73, 1, 0.58, 0.39, color)
  geometry.box(0, 0.27, -0.47, 0.52, 0.51, 1.64, dark)
  geometry.box(0, 1.26, 0.33, 0.12, 0.64, 0.14, dark)
  geometry.box(0, 1.54, 0.33, 1.15, 0.078, 0.08, dark)
  for (let side of [-1, 1]) {
    geometry.line([side * 0.43, 0.13, 1.45], [side * 0.43, 0.38, 1.73], 0.083, color)
    geometry.box(side * 0.456, 1.54, 0.33, 0.24, 0.103, 0.1, color)
    geometry.box(side * 0.51, 1.1, 0.73, 0.047, 0.083, 0.44, snow, 0.85)
    if (patrol) {
      geometry.box(side * 0.55, 0.69, 0, 0.04, 0.18, depth, snow, 0.5)
      geometry.box(side * 0.58, 0.45, -0.14, 0.24, 0.08, 1.2, dark)
    }
  }
  if (patrol) {
    geometry.box(0, 1.4, 0.73, 0.89, 0.08, 0.27, dark)
    geometry.box(0, 1.17, 0.93, 0.37, 0.36, 0.04, dark)
    star(geometry, 0, 1.17, 1, 0.17)
  }
  return geometry.mesh(patrol ? 'Patrol snowmobile' : 'snowmobile')
}

export function patrolSnowmobile(index: number) {
  const vehicle = snowmobileModel(true)
  const rider = person('Patrol', index, true)
  rider.mesh.parent = vehicle
  rider.mesh.position.set(0, patrolSeatHeight, -0.2)
  rider.mesh.rotation.x = 0.09
  for (const arm of rider.arms ?? []) arm.rotation.x = -PI / 2
  const lamps = [-1, 1].map((side) => {
    const light = new Geo()
    const color = side < 0 ? 0xff2746 : 0x249dff
    light.box(0, 0, 0, 0.36, 0.15, 0.23, color, 1)
    const lamp = light.mesh('Patrol light')
    lamp.parent = vehicle
    lamp.position.set(side * 0.22, 1.51, 0.73)
    return lamp
  })
  vehicle.setEnabled(false)
  return { vehicle, rider: rider.mesh, lamps }
}
export function snowGear(mode: string, comet: boolean, twinTips: boolean) {
  const geometry = new Geo()
  if (mode === 'Skis')
    for (let side of [-1, 1]) {
      const x = side * 0.27
      if (twinTips) {
        const blue = 0x1167af
        geometry.box(x, -0.85, 0, 0.21, 0.07, 3.86, blue, 0.72)
        for (const end of [-1, 1]) {
          geometry.box(x, -0.81, end * 1.19, 0.07, 0.02, 1.4, 0x58edff, 0.9)
          for (const offset of [1.49, 1.65])
            geometry.box(x, -0.795, end * offset, 0.21, 0.018, 0.06, gold, 0.88)
          geometry.line([x, -0.85, end * 1.89], [x, -0.7, end * 2.21], 0.103, blue, 0.72)
          geometry.box(x, -0.67, end * 2.21, 0.206, 0.08, 0.05, gold, 0.88)
        }
        continue
      }
      geometry.box(side * 0.27, -0.85, 1.26, 0.186, 0.07, 1.59, red, 0.72)
      geometry.box(side * 0.27, -0.81, 1.52, 0.08, 0.02, 0.94, snow)
      geometry.line([side * 0.27, -0.85, 2], [side * 0.27, -0.72, 2.28], 0.092, red, 0.7)
      geometry.box(side * 0.27, -0.68, 2.29, 0.184, 0.07, 0.04, dark, 0.5)
    }
  if (mode === 'Sled') {
    geometry.box(0, -0.55, 0.86, 0.88, 0.086, 1.45, comet ? dark : wood)
    for (let side of [-1, 1]) {
      geometry.box(side * 0.36, -0.51, 0.93, 0.095, 0.12, 1.59, red)
      geometry.line([side * 0.36, -0.51, 1.69], [side * 0.36, -0.27, 1.86], 0.05, red)
    }
    geometry.box(0, -0.29, 1.85, 0.86, 0.1, 0.12, comet ? gold : wood)
    if (comet) star(geometry, 0, -0.245, 1.76, 0.122)
  }
  const mesh = geometry.mesh('runners')
  mesh.renderingGroupId = 1
  mesh.alwaysSelectAsActiveMesh = true
  return mesh
}
export function christmasFir(strapped = false) {
  const geometry = new Geo()
  geometry.cone(0, 0, 0, 0.11, 2.65, wood, 0.055, 9)
  for (let tier = 0; tier < 4; tier++) {
    const base = 0.42 + tier * 0.54
    const radius = 0.83 - tier * 0.14
    geometry.cone(0, base, 0, radius, 1.08, tier % 2 ? 0x16805b : 0x08604a, 0, 12, 0.38)
    const count = 16 - tier * 2
    for (let index = 0; index < count; index++) {
      const angle = index * 2 * PI / count
      const rise = 0.12 + 0.07 * sin(angle * 3)
      const ring = radius * (1 - rise / 1.08)
      const color = [red, gold, 0x78eeff, 0xfff6cc][index % 4]
      geometry.ball(cos(angle) * ring, base + rise, sin(angle) * ring, 0.063, color, 1, 1, 1, 6)
    }
  }
  star(geometry, 0, 3.14, 0, 0.32)
  if (strapped) {
    for (const [height, radius] of [[1.12, 0.67], [2.19, 0.41]]) {
      geometry.cone(0, height, 0, radius, 0.13, 0xb33638, radius - 0.09, 12, 0.7)
    }
  }
  return geometry.mesh('Christmas fir')
}

export function viewModel(mode: string, weapon: number, carry: boolean, cuff: boolean, tree = false) {
  let geometry = new Geo(),
    lime = 0x99d733
  const hand = (side: number, x: number, y: number, z: number) => {
    geometry.line([side * 0.325, -0.37, 0.061], [x, y - 0.024, z - 0.02], 0.061, 0x283552, 0.53)
    geometry.cone(x, y - 0.067, z - 0.04, 0.09, 0.07, cuff ? gold : red, 0.088, 10, 0.76)
    geometry.cone(x, y - 0.072, z - 0.04, 0.09, 0.018, snow, 0.09, 10, 0.76)
    geometry.ball(x, y, z + 0.046, 0.077, lime, 0.7, 0.88, 1.19)
    for (let segment = 0; segment < 4; segment++)
      geometry.ball(x + (segment - 1.5) * 0.032, y + 0.052, z + 0.093, 0.024, lime, 0.72, 1.44)
    geometry.ball(x - side * 0.064, y + 0.054, z + 0.042, 0.032, lime, 0.82, 1.37, 1.35)
  }
  if (mode === 'Drive') {
    geometry.box(0, -0.52, 1.05, 0.67, 0.3, 0.89, red, 0.6)
    geometry.box(0, -0.42, 1.31, 0.29, 0.15, 0.58, dark, 0.56)
    geometry.box(0, -0.34, 0.73, 0.41, 0.18, 0.28, dark, 0.55)
    geometry.box(0, -0.321, 0.58, 0.236, 0.078, 0.029, 0x0b5962, 0.95)
    for (let index = -4; index <= 4; index++)
      geometry.box(index * 0.023, -0.32, 0.558, 0.014, 0.039, 0.014, index > 2 ? gold : 0x76fff3, 1)
    geometry.line([0, -0.41, 0.55], [0, -0.243, 0.45], 0.027, 0x3b4253)
    // Continue under the rider so looking down or back reveals the chassis and saddle.
    geometry.box(0, -0.64, -0.12, 0.52, 0.32, 1.68, red, 0.54)
    geometry.box(0, -0.54, 0.48, 0.57, 0.29, 0.36, red, 0.57)
    geometry.box(0, -0.428, -0.26, 0.391, 0.137, 1.22, dark, 0.58)
    geometry.box(0, -0.418, -0.89, 0.54, 0.14, 0.1, dark, 0.56)
    for (let index = 0; index < 10; index++)
      geometry.box(0, -0.359, 0.285 - index * 0.118, 0.316, 0.012, 0.104, 0x26324a, 0.58)
    for (let side of [-1, 1]) {
      geometry.line([0, -0.25, 0.46], [side * 0.164, -0.176, 0.452], 0.014, 0xacb3c9)
      geometry.box(side * 0.231, -0.178, 0.45, 0.157, 0.046, 0.049, dark, 0.52)
      geometry.box(side * 0.162, -0.179, 0.45, 0.025, 0.064, 0.066, red, 0.5)
      geometry.box(side * 0.255, -0.423, 1.2, 0.113, 0.14, 0.72, 0xfb3437, 0.8, side * 0.31)
      geometry.box(side * 0.25, -0.34, 1.23, 0.035, 0.014, 0.48, snow, 0.85)
      geometry.line([side * 0.43, -0.89, 1.29], [side * 0.43, -0.89, 1.98], 0.055, dark, 0.5)
      geometry.line([side * 0.43, -0.89, 1.98], [side * 0.43, -0.76, 2.19], 0.056, red, 0.6)
      geometry.line([side * 0.25, -0.61, 1.23], [side * 0.43, -0.89, 1.45], 0.041, dark, 0.54)
      geometry.box(side * 0.343, -0.757, -0.09, 0.2, 0.065, 1.36, dark, 0.54)
      geometry.box(side * 0.439, -0.741, -0.09, 0.022, 0.081, 1.36, red, 0.67)
      for (let index = -4; index <= 4; index++)
        geometry.box(side * 0.345, -0.721, index * 0.13 - 0.09, 0.16, 0.014, 0.026, 0x65718c, 0.56)
      geometry.box(side * 0.174, -0.359, -0.26, 0.009, 0.009, 1.18, red, 0.66)
      geometry.line([side * 0.325, -0.37, 0.061], [side * 0.214, -0.179, -0.224], 0.072, 0x283552, 0.53)
      geometry.ball(side * 0.325, -0.37, 0.061, 0.088, 0x283552, 0.53)
      hand(side, side * 0.24, -0.209, 0.36)
    }
  } else if (weapon >= 0) {
    let color = guns[weapon].color,
      barrelLength = [0.41, 0.27, 0.59, 0.66, 0.48, 0.44, 0.55, 0.92][weapon],
      barrelRadius =
        weapon === Weapon.SnowballLauncher ||
        weapon === Weapon.OrnamentLauncher ||
        weapon === Weapon.CoalCannon
          ? 0.082
          : 0.038
    geometry.box(0.14, -0.134, 0.348, 0.117, 0.114, 0.255, dark, 0.47)
    geometry.box(0.14, -0.114, 0.399, 0.136, 0.064, 0.311, color, 0.75)
    geometry.box(
      0.14,
      -0.09,
      0.46 + barrelLength / 2,
      barrelRadius * 2,
      barrelRadius * 2,
      barrelLength,
      dark,
      0.6,
    )
    for (let segment = 0; segment < 3; segment++)
      geometry.box(
        0.14,
        -0.09,
        0.415 + barrelLength - segment * 0.064,
        barrelRadius * 2.24,
        barrelRadius * 2.24,
        0.03,
        segment === 1 ? snow : color,
        0.8,
      )
    if (weapon === Weapon.ChimneyShotgun)
      geometry.box(0.14, -0.016, 0.46 + barrelLength / 2, 0.072, 0.072, barrelLength, wood)
    if (weapon === Weapon.CandyCaneCrossbow)
      for (let side of [-1, 1])
        geometry.line([0.14, -0.08, 0.87], [0.14 + side * 0.32, -0.08, 0.72], 0.025, red, 0.9)
    if (weapon === Weapon.NorthStar) {
      // A gilded stargazer's telescope with an aurora crystal.
      geometry.box(0.14, -0.058, 0.53, 0.076, 0.097, 0.32, color, 0.6)
      geometry.box(0.14, 0, 0.57, 0.09, 0.09, 0.48, dark, 0.55)
      for (const z of [0.345, 0.44, 0.71, 0.81])
        geometry.ball(0.14, 0, z, 0.069, gold, 0.85, 1, 0.34, 12)
      geometry.ball(0.14, 0, 0.33, 0.073, dark, 0.5, 1, 0.54, 12)
      geometry.ball(0.14, 0, 0.305, 0.061, gold, 0.85, 1, 0.39, 12)
      geometry.ball(0.14, 0, 0.29, 0.052, 0x374cb7, 0.94, 1, 0.34, 12)
      geometry.ball(0.121, 0.02, 0.273, 0.01, 0x92faff, 1, 1, 0.25)
      star(geometry, 0.14, -0.005, 0.27, 0.023)
    } else {
      geometry.box(0.14, -0.06, 0.367, 0.03, 0.055, 0.068, dark)
      geometry.box(0.14, -0.037, 0.33, 0.016, 0.015, 0.02, 0x67ffce, 1)
    }
    for (let side of [-1, 1]) {
      geometry.box(0.14 + side * 0.042, -0.129, 0.211, 0.014, 0.094, 0.023, color, 0.81)
      geometry.box(0.14 + side * 0.039, -0.155, 0.19, 0.011, 0.016, 0.009, 0xb4d9e9, 0.68)
    }
    for (let stripe = 0; stripe < 4; stripe++)
      geometry.box(0.14, -0.113, 0.21, 0.054 - stripe * 0.009, 0.006, 0.02, 0x99ffde, 0.98)
    if (weapon === Weapon.SnowballLauncher) {
      geometry.ball(0.14, -0.021, 0.522, 0.07, snow, 0.94)
      geometry.box(0.14, -0.066, 0.52, 0.14, 0.023, 0.158, 0x4bdeff, 0.8)
    }
    hand(1, 0.153, -0.221, 0.233)
    hand(-1, 0.046, -0.172, 0.474)
  } else if (tree) {
    for (const side of [-1, 1]) hand(side, side * 0.22, -0.2, 0.39)
  } else if (carry) {
    if (mode === 'Skis' || mode === 'Sled') {
      gift(geometry, -0.222, -0.43, 0.542, 0.199)
      hand(-1, -0.19, -0.289, 0.342)
      hand(1, 0.253, -0.238, 0.317)
    } else {
      gift(geometry, 0, -0.38, 0.545, 0.293)
      for (let side of [-1, 1]) hand(side, side * 0.169, -0.211, 0.392)
    }
  } else
    for (let side of [-1, 1]) {
      hand(side, side * 0.242, -0.246, 0.278)
      if (mode === 'Skis') {
        geometry.line([side * 0.238, -0.116, 0.36], [side * 0.57, -0.744, 0.27], 0.015, dark)
        geometry.line([side * 0.234, -0.114, 0.361], [side * 0.255, -0.15, 0.353], 0.019, red, 0.63)
        geometry.line([side * 0.252, -0.15, 0.353], [side * 0.262, -0.169, 0.351], 0.019, snow, 0.63)
      }
    }
  const mesh = geometry.mesh('hands')
  if (tree) {
    const fir = christmasFir()
    fir.parent = mesh
    fir.position.set(-0.63, -0.35, 0.73)
    fir.rotation.z = -PI / 2
    fir.scaling.setAll(0.39)
    fir.renderingGroupId = 1
  }
  mesh.renderingGroupId = 1
  mesh.alwaysSelectAsActiveMesh = true
  return mesh
}
