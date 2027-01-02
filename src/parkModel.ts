import { type Geo, type VertexPosition, dark, snow, gold, red } from './render'
import { abs, clamp, ground, jumps, kicker, parkPoint, parkPosition, ramp, run, sin } from './valley'
import { rail, railPoint, railSurface } from './parkRail'

const steel = 0xacd5eb
const enamel = 0x12578e

function onSnow(along: number, across: number, height = 0): VertexPosition {
  const { x, z } = railPoint(along, across)
  return [x, ground(x, z) + height, z]
}

function onDeck(along: number, across: number, height = 0): VertexPosition {
  const { x, z } = railPoint(along, across)
  return [x, railSurface(along).y + height, z]
}

// Only refine the snow around takeoffs. The regular two-metre grid misses
// some lips entirely, and the rail kicker cuts diagonally across its cells.
const jumpPatches = [
  {
    ...parkPoint(-kicker.approach / 2),
    radius: kicker.approach + kicker.shoulder,
    approach: kicker.approach,
    halfWidth: kicker.halfWidth,
    local: parkPosition,
  },
  ...jumps.map((lip) => ({
    x: run(1, lip - ramp.approach / 2),
    z: lip - ramp.approach / 2,
    radius: ramp.halfWidth + ramp.approach / 2,
    approach: ramp.approach,
    halfWidth: ramp.halfWidth - ramp.edge,
    local: (x: number, z: number) => ({ along: z - lip, across: x - run(1, z) }),
  })),
]

function dye(color: number, amount: number) {
  const mix = (from: number, to: number) => Math.round(from + (to - from) * amount)
  return (mix(color >> 16, 0) << 16) | (mix((color >> 8) & 255, 95) << 8) | mix(color & 255, 245)
}

export function buildJumpSnow(
  tile: Geo, x: number, z: number, spacing: number, snowColor: number, shade: number,
) {
  const cx = x + spacing / 2, cz = z + spacing / 2
  const patch = jumpPatches.find(p => abs(cz - p.z) <= p.radius && abs(cx - p.x) <= p.radius)
  if (!patch) return false

  const { local, approach, halfWidth, radius } = patch
  tile.grid(10, shade, (u, v) => {
    const px = x + spacing * u, pz = z + spacing * v
    let y = ground(px, pz)
    // Match the straight edges of adjoining coarse terrain cells.
    if (abs(cx + (2 * u - 1) * spacing - patch.x) > radius && (u === 0 || u === 1))
      y = ground(px, z) * (1 - v) + ground(px, z + spacing) * v
    if (abs(cz + (2 * v - 1) * spacing - patch.z) > radius && (v === 0 || v === 1))
      y = ground(x, pz) * (1 - u) + ground(x + spacing, pz) * u

    const { along, across } = local(px, pz)
    const side = abs(across) - halfWidth
    const lip = Math.max(abs(along + 0.2) - 0.23, side - 0.1)
    const edge = Math.max(abs(side + 0.06) - 0.15, -approach - along, along)
    // Feather the spray and break up its edges without consuming world RNG.
    const distance = Math.min(lip, edge) + 0.035 * sin(px * 39 + pz * 89)
    const strength = clamp(0.54 - distance / 0.24)
    return { position: [px, y, pz], color: strength ? dye(snowColor, strength) : snowColor }
  })
  return true
}

function buildKickerFlags(geometry: Geo) {
  const { halfWidth } = kicker
  for (const side of [-1, 1]) {
    const post = side * (halfWidth + 0.2)
    geometry.line(onSnow(0, post, -0.2), onSnow(0, post, 1.83), 0.047, dark)
    geometry.line(onSnow(0, post), onSnow(0, post, 0.86), 0.098, red, 0.48)
    for (const height of [0.25, 0.56])
      geometry.line(onSnow(0, post, height), onSnow(0, post, height + 0.14), 0.102, snow)
    const tip = onSnow(0, post + side)
    tip[1] = onSnow(0, post, 1.52)[1]
    geometry.tri(onSnow(0, post, 1.8), onSnow(0, post, 1.1), tip, red, 0.8)
    geometry.tri(onSnow(0, post, 1.8), onSnow(0, post, 1.58), tip, gold, 0.9)
  }
}

export function buildParkRail(geometry: Geo) {
  buildKickerFlags(geometry)
  const { halfWidth, start, knuckle, end } = rail
  const depth = 0.34
  const spans = [start, knuckle]
  for (let i = 1; i <= 16; i++) spans.push(knuckle + (end - knuckle) * i / 16)
  for (let i = 1; i < spans.length; i++) {
    const from = spans[i - 1], to = spans[i]
    geometry.quad(
      onDeck(from, -halfWidth), onDeck(from, halfWidth),
      onDeck(to, halfWidth), onDeck(to, -halfWidth), 0x364967, 0.26,
    )
    for (const side of [-1, 1]) {
      const edge = side * halfWidth
      geometry.quad(
        onDeck(from, edge), onDeck(to, edge),
        onDeck(to, edge, -depth), onDeck(from, edge, -depth), enamel, 0.54,
      )
      geometry.line(onDeck(from, edge, -0.04), onDeck(to, edge, -0.04), 0.055, steel, 0.65)
      geometry.line(onDeck(from, edge, -0.29), onDeck(to, edge, -0.29), 0.035, gold, 0.85)
    }
  }
  for (const along of [start, end]) {
    geometry.quad(
      onDeck(along, -halfWidth), onDeck(along, halfWidth),
      onDeck(along, halfWidth, -depth), onDeck(along, -halfWidth, -depth), gold, 0.9,
    )
  }
  for (const along of [start, (start + knuckle) / 2, knuckle, (knuckle + end) / 2, end]) {
    geometry.line(onSnow(along, 0, -0.2), onDeck(along, 0, -0.2), 0.13, red, 0.6)
    geometry.line(onDeck(along, -halfWidth, -depth), onDeck(along, halfWidth, -depth), 0.08, dark)
  }
}
