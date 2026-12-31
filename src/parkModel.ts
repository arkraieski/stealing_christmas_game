import { type Geo, type VertexPosition, dark, snow, gold, red } from './render'
import { ground, kicker, parkOrange, parkPoint } from './valley'
import { rail, railSurface } from './parkRail'

const steel = 0xacd5eb
const enamel = 0x12578e

function onSnow(along: number, across: number, height = 0): VertexPosition {
  const { x, z } = parkPoint(along, across)
  return [x, ground(x, z) + height, z]
}

function onDeck(along: number, across: number, height = 0): VertexPosition {
  const { x, z } = parkPoint(along, across)
  return [x, railSurface(along).y + height, z]
}

function buildKicker(geometry: Geo) {
  // Sample the lip and shoulders explicitly. The surrounding snow tiles are
  // coarser than the drop, and their grid runs diagonally across this jump.
  const { halfWidth, shoulder, approach, drop } = kicker
  const edge = halfWidth + shoulder
  const widths = [-edge, -halfWidth, -1, 0, 1, halfWidth, edge]
  const rows = [-approach, -approach * 0.75, -approach / 2, -approach / 4, -0.21, 0, drop]
  for (let row = 1; row < rows.length; row++) {
    const from = rows[row - 1]
    const to = rows[row]
    for (let column = 1; column < widths.length; column++) {
      const left = widths[column - 1]
      const right = widths[column]
      const onShoulder = left === -edge || right === edge
      const color = to === 0 ? parkOrange : onShoulder || to === drop ? 0x9fc3ec : snow
      geometry.quad(onSnow(from, left), onSnow(from, right), onSnow(to, right), onSnow(to, left), color)
    }
    if (to <= 0)
      for (const side of [-1, 1])
        geometry.line(onSnow(from, side * halfWidth), onSnow(to, side * halfWidth), 0.048, parkOrange, 0.45)
  }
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
  buildKicker(geometry)
  const { halfWidth, start, knuckle, end } = rail
  const depth = 0.34
  for (const [from, to] of [[start, knuckle], [knuckle, end]]) {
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
