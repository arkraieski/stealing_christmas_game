import { abs, clamp, cos, ground, hypot, jumps, max, min, run, sin, surface } from './valley'

export type SnowContact = 'Groomed' | 'Ice' | 'Powder' | 'Road'

// Average the tangent under the running length of a ski. A point sample near a
// triangle seam or at the edge of a ramp shouldn't flip the direction of gravity.
export function gradient(x: number, z: number) {
  const half = 0.95
  return {
    x: (ground(x + half, z) - ground(x - half, z)) / (2 * half),
    z: (ground(x, z + half) - ground(x, z - half)) / (2 * half),
  }
}
export function tangentSpeed(x: number, z: number, vx: number, vz: number) {
  const slope = gradient(x, z)
  return slope.x * vx + slope.z * vz
}

export function crossesLip(x: number, from: number, to: number) {
  return jumps.some((j) => from < j && to >= j && abs(x - run(1, j)) < 5.4)
}

type Input = {
  x: number
  z: number
  heading: number
  vx: number
  vz: number
  side: number
  turn: number
  push: number
  sled: boolean
  racing: boolean
  storm: boolean
  airborne: boolean
}

export function glide(p: Input, dt: number) {
  const { x, z, sled, racing, airborne } = p
  const snow: SnowContact = surface(x, z)
  const ice = snow === 'Ice',
    powder = snow === 'Powder' || (p.storm && !ice)
  const speed = hypot(p.vx, p.vz)
  const edge = p.side + (p.turn - p.side) * (1 - Math.exp(-dt * (sled ? 6 : 10)))
  const turnRate = (sled ? (racing ? 1.42 : 1.12) : racing ? 2.2 : 1.92) / (1 + speed * 0.023)
  const steering = edge * turnRate * dt * (airborne ? 0.44 : 1)
  const heading = p.heading + steering
  if (airborne) return { vx: p.vx, vz: p.vz, heading, steering, edge, scrape: 0 }
  const slope = gradient(x, z)
  const g = (sled ? 15.6 : 14.2) / (1 + slope.x ** 2 + slope.z ** 2)
  // Project gravity onto the plane of the snow, then resolve the velocity
  // along the ski and across its edge. The two components lose energy separately.
  const grip = ice ? 0.1 : sled ? 0.39 : powder ? 0.48 : racing ? 0.88 : 0.74
  const angle = steering * grip
  const vx = p.vx * cos(angle) + p.vz * sin(angle) - slope.x * g * dt
  const vz = p.vz * cos(angle) - p.vx * sin(angle) - slope.z * g * dt
  const sx = sin(heading),
    sz = cos(heading)
  let along = vx * sx + vz * sz,
    across = vx * sz - vz * sx
  const brake = p.push < 0
  const scrape = clamp((brake ? 0.91 : 0) + abs(edge) * 0.6 + abs(across) * 0.11)
  across *= Math.exp(-dt * ((ice ? 1.6 : sled ? 3.5 : powder ? 6 : racing ? 12 : 9) + (brake ? 4 : 0)))
  if (p.push > 0) along += dt * max(0, 5.6 - 0.63 * along)
  // Quadratic drag gives a terminal speed without abruptly cutting acceleration.
  // With brakes held the friction budget exceeds the pull of a steep slope.
  const drag =
    (sled ? (racing ? 0.0046 : 0.0077) : racing ? 0.0057 : 0.0074) * (powder ? 1.8 : ice ? 0.42 : 1)
  const resistance =
    (ice ? 0.13 : powder ? 1.48 : 0.62) + drag * speed * speed + abs(edge) * speed * 0.072
  const current = hypot(along, across)
  const loss = resistance + (brake ? (ice ? 12 : sled ? 14 : 19) : 0)
  const factor = current > 0 ? min(1, max(0, 1 - (dt * loss) / current)) : 0
  return {
    vx: (along * sx + across * sz) * factor,
    vz: (along * sz - across * sx) * factor,
    heading,
    steering,
    edge,
    scrape,
  }
}
