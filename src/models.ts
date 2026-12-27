import { Geo, wood, red, dark, snow, gold, type P } from './render'
import { PI, cos, sin, guns } from './valley'
export function gift(g: Geo, x: number, y: number, z: number, r: number, c = red) {
  g.box(x, y + r * 0.48, z, r, r * 0.94, r, c)
  g.box(x, y + r * 0.86, z, r * 1.05, r * 0.2, r * 1.05, c)
  g.box(x, y + r * 0.5, z, r * 0.18, r, r * 1.06, gold, 0.38)
  g.box(x, y + r * 0.5, z, r * 1.06, r, r * 0.18, gold, 0.4)
  for (let s of [-1, 1])
    g.box(x + s * r * 0.13, y + r * 1.06, z, r * 0.29, r * 0.13, r * 0.14, gold, 0.45, s * 0.5)
}
export function star(g: Geo, x: number, y: number, z: number, r: number) {
  for (let j = 0; j < 10; j++) {
    const p = (i: number): P => [
      x + sin((PI * i) / 5) * r * (i % 2 ? 0.45 : 1),
      y + cos((PI * i) / 5) * r * (i % 2 ? 0.45 : 1),
      z,
    ]
    g.tri(p(j), [x, y, z - r * 0.3], p(j + 1), j % 2 ? 0xffce3e : 0xfff49c, 1)
  }
}
export function pine(g: Geo, x: number, y: number, z: number, h: number, lush = false) {
  g.cone(x, y - 0.45, z, h * 0.039, h * 0.45, wood, h * 0.024, 6)
  for (let i = 0; i < 3; i++) {
    let r = h * (0.245 - 0.045 * i),
      b = y + h * (0.14 + i * 0.205),
      height = h * (0.5 - 0.02 * i)
    g.cone(x, b, z, r, height, i ? 0x0b5549 : 0x0c403c, 0, 8)
    g.cone(x, b + height * 0.17, z, r * 0.91, height * 0.9, i === 2 ? snow : 0xc3e2ff, 0, 8)
    if (lush)
      for (let a = 0; a < 8; a++) {
        let t = (a * PI) / 4
        g.cone(
          x + cos(t) * r * 0.55,
          b + height * 0.12,
          z + sin(t) * r * 0.55,
          r * 0.375,
          height * 0.53,
          0xdfedff,
          0,
          5,
        )
      }
  }
}
export function person(kind: string, i: number) {
  let g = new Geo(),
    patrol = kind === 'Patrol',
    c = patrol
      ? 0x3355bf
      : kind === 'Courier'
        ? 0xff6131
        : [0xcc425d, 0x4e9992, 0xf19d38, 0x965dbc, 0x16a6be][i % 5],
    skin = [0xf5af7c, 0xffcb9f, 0xb97151][i % 3]
  g.cone(0, 0.023, 0, 0.44, 0.002, 0x657fac, 0, 10, 0, 0.72)
  for (let s of [-1, 1]) {
    g.box(0.137 * s, 0.29, 0, 0.208, 0.46, 0.225, dark)
    g.box(0.137 * s, 0.115, 0.05, 0.23, 0.18, 0.35, wood)
    if (kind === 'Skier') g.box(0.14 * s, 0.067, 0.1, 0.14, 0.065, 1.65, red)
  }
  g.cone(0, 0.43, 0, 0.342, 0.62, c, 0.255, 9, 0.28)
  g.cone(0, 0.48, 0, 0.34, 0.074, snow, 0.33)
  g.box(0, 1.04, 0, 0.53, 0.19, 0.58, patrol ? gold : red, 0.35)
  if (!patrol)
    for (let s of [-1, 1]) {
      g.box(s * 0.343, 0.8, 0, 0.17, 0.5, 0.22, c, 0.28, s * 0.3)
      g.ball(s * 0.42, 0.59, 0.035, 0.117, dark)
    }
  g.ball(0, 1.36, 0, 0.354, skin, 0.42)
  for (let s of [-1, 1]) g.ball(0.125 * s, 1.355, 0.312, 0.042, dark, 0.1, 1.49)
  g.ball(0, 1.285, 0.334, 0.082, 0xff795c, 0.5)
  g.cone(0, 1.54, 0, 0.361, 0.262, c, 0.179, 10, 0.37)
  g.cone(0, 1.49, 0, 0.38, 0.111, patrol ? dark : snow, 0.38, 10)
  if (patrol) star(g, 0, 1.628, 0.33, 0.097)
  else g.ball(0, 1.838, 0, 0.117, snow)
  if (kind === 'Courier') gift(g, 0, 0.66, -0.38, 0.48, 0x25ad89)
  if (kind === 'Sledder') g.box(0, 0.29, 0, 0.85, 0.19, 1.85, wood)
  const m = g.mesh(kind)
  const arms = patrol
    ? [-1, 1].map((s) => {
        const sleeve = new Geo()
        sleeve.box(s * 0.073, -0.24, 0, 0.17, 0.5, 0.22, c, 0.28, s * 0.3)
        sleeve.ball(s * 0.15, -0.45, 0.035, 0.117, dark)
        const arm = sleeve.mesh('Patrol sleeve')
        arm.parent = m
        arm.position.set(s * 0.27, 1.04, 0)
        return arm
      })
    : undefined
  return { m, arms }
}
export function snowmobileModel() {
  const g = new Geo(),
    w = 1.1,
    d = 2.6,
    c = red
  g.box(0, 0.63, 0, w, 0.64, d, c, 0.18)
  g.box(0, 0.4, d * 0.5, w, 0.21, 0.2, dark)
  for (let s of [-1, 1]) {
    g.box(s * 0.43, 0.125, 0.1, 0.14, 0.17, d + 0.4, gold)
    g.box(s * w * 0.31, 0.745, d * 0.51, 0.29, 0.209, 0.11, 0xffeeaf, 1)
    g.box(s * w * 0.31, 0.745, -d * 0.51, 0.29, 0.209, 0.11, red, 1)
  }
  g.box(0, 1, -0.58, 0.89, 0.61, 0.6, dark)
  g.box(0, 1.11, 0.73, 1, 0.58, 0.39, c)
  g.box(0, 0.27, -0.47, 0.52, 0.51, 1.64, dark)
  g.box(0, 1.26, 0.33, 0.12, 0.64, 0.14, dark)
  g.box(0, 1.54, 0.33, 1.15, 0.078, 0.08, dark)
  for (let s of [-1, 1]) {
    g.line([s * 0.43, 0.13, 1.45], [s * 0.43, 0.38, 1.73], 0.083, red)
    g.box(s * 0.456, 1.54, 0.33, 0.24, 0.103, 0.1, red)
    g.box(s * 0.51, 1.1, 0.73, 0.047, 0.083, 0.44, snow, 0.85)
  }
  return g.mesh('snowmobile')
}
export function snowGear(mode: string, comet: boolean) {
  const g = new Geo()
  if (mode === 'Skis')
    for (let s of [-1, 1]) {
      g.box(s * 0.27, -0.85, 1.26, 0.186, 0.07, 1.59, red, 0.72)
      g.box(s * 0.27, -0.81, 1.52, 0.08, 0.02, 0.94, snow)
      g.line([s * 0.27, -0.85, 2], [s * 0.27, -0.72, 2.28], 0.092, red, 0.7)
      g.box(s * 0.27, -0.68, 2.29, 0.184, 0.07, 0.04, dark, 0.5)
    }
  if (mode === 'Sled') {
    g.box(0, -0.55, 0.86, 0.88, 0.086, 1.45, comet ? dark : wood)
    for (let s of [-1, 1]) {
      g.box(s * 0.36, -0.51, 0.93, 0.095, 0.12, 1.59, red)
      g.line([s * 0.36, -0.51, 1.69], [s * 0.36, -0.27, 1.86], 0.05, red)
    }
    g.box(0, -0.29, 1.85, 0.86, 0.1, 0.12, comet ? gold : wood)
    if (comet) star(g, 0, -0.245, 1.76, 0.122)
  }
  const m = g.mesh('runners')
  m.renderingGroupId = 1
  m.alwaysSelectAsActiveMesh = true
  return m
}
export function viewModel(mode: string, weapon: number, carry: boolean, cuff: boolean) {
  let g = new Geo(),
    lime = 0x99d733
  const hand = (s: number, x: number, y: number, z: number) => {
    g.line([s * 0.325, -0.37, 0.061], [x, y - 0.024, z - 0.02], 0.061, 0x283552, 0.53)
    g.cone(x, y - 0.067, z - 0.04, 0.09, 0.07, cuff ? gold : red, 0.088, 10, 0.76)
    g.cone(x, y - 0.072, z - 0.04, 0.09, 0.018, snow, 0.09, 10, 0.76)
    g.ball(x, y, z + 0.046, 0.077, lime, 0.7, 0.88, 1.19)
    for (let j = 0; j < 4; j++)
      g.ball(x + (j - 1.5) * 0.032, y + 0.052, z + 0.093, 0.024, lime, 0.72, 1.44)
    g.ball(x - s * 0.064, y + 0.054, z + 0.042, 0.032, lime, 0.82, 1.37, 1.35)
  }
  if (mode === 'Drive') {
    g.box(0, -0.52, 1.05, 0.67, 0.3, 0.89, red, 0.6)
    g.box(0, -0.42, 1.31, 0.29, 0.15, 0.58, dark, 0.56)
    g.box(0, -0.34, 0.73, 0.41, 0.18, 0.28, dark, 0.55)
    g.box(0, -0.321, 0.58, 0.236, 0.078, 0.029, 0x0b5962, 0.95)
    for (let i = -4; i <= 4; i++)
      g.box(i * 0.023, -0.32, 0.558, 0.014, 0.039, 0.014, i > 2 ? gold : 0x76fff3, 1)
    g.line([0, -0.41, 0.55], [0, -0.243, 0.45], 0.027, 0x3b4253)
    // Continue under the rider so looking down or back reveals the chassis and saddle.
    g.box(0, -0.64, -0.12, 0.52, 0.32, 1.68, red, 0.54)
    g.box(0, -0.54, 0.48, 0.57, 0.29, 0.36, red, 0.57)
    g.box(0, -0.428, -0.26, 0.391, 0.137, 1.22, dark, 0.58)
    g.box(0, -0.418, -0.89, 0.54, 0.14, 0.1, dark, 0.56)
    for (let i = 0; i < 10; i++) g.box(0, -0.359, 0.285 - i * 0.118, 0.316, 0.012, 0.104, 0x26324a, 0.58)
    for (let s of [-1, 1]) {
      g.line([0, -0.25, 0.46], [s * 0.164, -0.176, 0.452], 0.014, 0xacb3c9)
      g.box(s * 0.231, -0.178, 0.45, 0.157, 0.046, 0.049, dark, 0.52)
      g.box(s * 0.162, -0.179, 0.45, 0.025, 0.064, 0.066, red, 0.5)
      g.box(s * 0.255, -0.423, 1.2, 0.113, 0.14, 0.72, 0xfb3437, 0.8, s * 0.31)
      g.box(s * 0.25, -0.34, 1.23, 0.035, 0.014, 0.48, snow, 0.85)
      g.line([s * 0.43, -0.89, 1.29], [s * 0.43, -0.89, 1.98], 0.055, dark, 0.5)
      g.line([s * 0.43, -0.89, 1.98], [s * 0.43, -0.76, 2.19], 0.056, red, 0.6)
      g.line([s * 0.25, -0.61, 1.23], [s * 0.43, -0.89, 1.45], 0.041, dark, 0.54)
      g.box(s * 0.343, -0.757, -0.09, 0.2, 0.065, 1.36, dark, 0.54)
      g.box(s * 0.439, -0.741, -0.09, 0.022, 0.081, 1.36, red, 0.67)
      for (let i = -4; i <= 4; i++)
        g.box(s * 0.345, -0.721, i * 0.13 - 0.09, 0.16, 0.014, 0.026, 0x65718c, 0.56)
      g.box(s * 0.174, -0.359, -0.26, 0.009, 0.009, 1.18, red, 0.66)
      g.line([s * 0.325, -0.37, 0.061], [s * 0.214, -0.179, -0.224], 0.072, 0x283552, 0.53)
      g.ball(s * 0.325, -0.37, 0.061, 0.088, 0x283552, 0.53)
      hand(s, s * 0.24, -0.209, 0.36)
    }
  } else if (weapon >= 0) {
    let c = guns[weapon].color,
      len = [0.41, 0.27, 0.59, 0.66, 0.48, 0.44, 0.55][weapon],
      a = weapon === 0 || weapon > 4 ? 0.082 : 0.038
    g.box(0.14, -0.134, 0.348, 0.117, 0.114, 0.255, dark, 0.47)
    g.box(0.14, -0.114, 0.399, 0.136, 0.064, 0.311, c, 0.75)
    g.box(0.14, -0.09, 0.46 + len / 2, a * 2, a * 2, len, dark, 0.6)
    for (let j = 0; j < 3; j++)
      g.box(0.14, -0.09, 0.415 + len - j * 0.064, a * 2.24, a * 2.24, 0.03, j === 1 ? snow : c, 0.8)
    if (weapon === 2) g.box(0.14, -0.016, 0.46 + len / 2, 0.072, 0.072, len, wood)
    if (weapon === 4)
      for (let s of [-1, 1]) g.line([0.14, -0.08, 0.87], [0.14 + s * 0.32, -0.08, 0.72], 0.025, red, 0.9)
    g.box(0.14, -0.06, 0.367, 0.03, 0.055, 0.068, dark)
    g.box(0.14, -0.037, 0.33, 0.016, 0.015, 0.02, 0x67ffce, 1)
    for (let s of [-1, 1]) {
      g.box(0.14 + s * 0.042, -0.129, 0.211, 0.014, 0.094, 0.023, c, 0.81)
      g.box(0.14 + s * 0.039, -0.155, 0.19, 0.011, 0.016, 0.009, 0xb4d9e9, 0.68)
    }
    for (let n = 0; n < 4; n++) g.box(0.14, -0.113, 0.21, 0.054 - n * 0.009, 0.006, 0.02, 0x99ffde, 0.98)
    if (weapon === 0) {
      g.ball(0.14, -0.021, 0.522, 0.07, snow, 0.94)
      g.box(0.14, -0.066, 0.52, 0.14, 0.023, 0.158, 0x4bdeff, 0.8)
    }
    hand(1, 0.153, -0.221, 0.233)
    hand(-1, 0.046, -0.172, 0.474)
  } else if (carry) {
    if (mode === 'Skis' || mode === 'Sled') {
      gift(g, -0.222, -0.43, 0.542, 0.199)
      hand(-1, -0.19, -0.289, 0.342)
      hand(1, 0.253, -0.238, 0.317)
    } else {
      gift(g, 0, -0.38, 0.545, 0.293)
      for (let s of [-1, 1]) hand(s, s * 0.169, -0.211, 0.392)
    }
  } else
    for (let s of [-1, 1]) {
      hand(s, s * 0.242, -0.246, 0.278)
      if (mode === 'Skis') {
        g.line([s * 0.238, -0.116, 0.36], [s * 0.57, -0.744, 0.27], 0.015, dark)
        g.line([s * 0.234, -0.114, 0.361], [s * 0.255, -0.15, 0.353], 0.019, red, 0.63)
        g.line([s * 0.252, -0.15, 0.353], [s * 0.262, -0.169, 0.351], 0.019, snow, 0.63)
      }
    }
  const m = g.mesh('hands')
  m.renderingGroupId = 1
  m.alwaysSelectAsActiveMesh = true
  return m
}
