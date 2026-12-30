import { abs, clamp, cos, ground, hypot, jumps, max, min, PI, run, sin, surface } from './valley'

export type SnowContact = 'Groomed' | 'Ice' | 'Powder' | 'Road'

// Storms soften all surfaces except ice. Roads handle like packed snow.
export function snowConditions(x: number, z: number, storm: boolean) {
  const terrain: SnowContact = surface(x, z)
  if (terrain === 'Ice') return 'ice'
  return storm || terrain === 'Powder' ? 'powder' : 'packed'
}
const halfSkiLength = 0.95
const jumpHalfWidth = 5.4
const skis = { edgeResponse: 10, gravity: 14.2, braking: 19, turnRate: 1.92, drag: 0.0074 }
const sled = { edgeResponse: 6, gravity: 15.6, braking: 14, turnRate: 1.12, drag: 0.0077 }
const raceSkis = { ...skis, turnRate: 2.2, drag: 0.0057 }
const raceSled = { ...sled, turnRate: 1.42, drag: 0.0046 }
const surfaces = {
  ice: { friction: 0.13, drag: 0.42, grip: 0.1, damping: 1.6 },
  powder: { friction: 1.48, drag: 1.8, grip: 0.48, damping: 6 },
  packed: { friction: 0.62, drag: 1, grip: 0.74, damping: 9 },
}
const sledGrip = { grip: 0.39, damping: 3.5 }
const raceGrip = { grip: 0.88, damping: 12 }
const carving = {
  speedPenalty: 0.023,
  airControl: 0.44,
  brakeDamping: 4,
  edgeDrag: 0.072,
  iceBraking: 12,
}
const scrapeMix = { braking: 0.91, edge: 0.6, sliding: 0.11 }
const pushAcceleration = 5.6,
  pushFalloff = 0.63

const radians = PI / 180
const freestyle = {
  minSpeed: 4,
  minEdge: 0.12,
  baseSpinFraction: 0.75,
  spinRate: 86 * radians,
  twinRate: 310 * radians,
  releaseDamping: 10,
  counterDamping: 22,
  forwardTolerance: 68 * radians,
  switchTolerance: 50 * radians,
}

// Set angular momentum at takeoff. Holding the carve keeps the skier tucked.
// Opening up or countersteering slows the spin without bending the flight path.
export class SkiSpin {
  angle = 0
  private rate = 0

  launch(edge: number, input: number, speed: number, twinTips: boolean) {
    this.reset()
    if (speed < freestyle.minSpeed || edge * input < freestyle.minEdge) return
    const rate = twinTips ? freestyle.twinRate : freestyle.spinRate
    const { baseSpinFraction } = freestyle
    this.rate = input * rate * (baseSpinFraction + (1 - baseSpinFraction) * abs(edge))
  }

  steer(input: number, dt: number) {
    if (!this.rate) return
    if (input * this.rate <= 0) {
      const damping = input ? freestyle.counterDamping : freestyle.releaseDamping
      this.rate *= Math.exp(-damping * dt)
    }
    const rotation = this.rate * dt
    this.angle += rotation
    return rotation
  }

  land(heading: number, vx: number, vz: number, twinTips: boolean) {
    const speed = hypot(vx, vz)
    const alignment = (vx * sin(heading) + vz * cos(heading)) / max(speed, Number.EPSILON)
    const backwards = alignment < 0
    const tolerance = backwards ? freestyle.switchTolerance : freestyle.forwardTolerance
    const caughtEdge =
      speed >= freestyle.minSpeed &&
      this.angle !== 0 &&
      (abs(alignment) < cos(tolerance) || (backwards && !twinTips))
    this.reset()
    return { caughtEdge, ridingSwitch: twinTips && backwards && !caughtEdge }
  }

  reset() {
    this.angle = this.rate = 0
  }
}

// Average the tangent under the running length of a ski. A point sample near a
// triangle seam or at the edge of a ramp shouldn't flip the direction of gravity.
export function gradient(x: number, z: number) {
  const half = halfSkiLength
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
  return jumps.some((lip) => from < lip && to >= lip && abs(x - run(1, lip)) < jumpHalfWidth)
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
  spin?: SkiSpin
  ridingSwitch?: boolean
}

export function glide(input: Input, dt: number) {
  const { x, z, racing, airborne } = input
  const equipment = input.sled ? (racing ? raceSled : sled) : racing ? raceSkis : skis
  const terrain = surfaces[snowConditions(x, z, input.storm)]
  // Ice overrides all equipment. Sled runners ignore ski edges in powder.
  const edges =
    terrain === surfaces.ice
      ? terrain
      : input.sled
        ? sledGrip
        : terrain === surfaces.powder
          ? terrain
          : racing
            ? raceGrip
            : terrain
  const speed = hypot(input.vx, input.vz)
  const edge = input.side + (input.turn - input.side) * (1 - Math.exp(-dt * equipment.edgeResponse))
  const turnRate = equipment.turnRate / (1 + speed * carving.speedPenalty)
  const steering = airborne
    ? (input.spin?.steer(input.turn, dt) ?? edge * turnRate * dt * carving.airControl)
    : edge * turnRate * dt
  const heading = input.heading + steering
  if (airborne) return { vx: input.vx, vz: input.vz, heading, steering, edge, scrape: 0 }
  const slope = gradient(x, z)
  const slopeGravity = equipment.gravity / (1 + slope.x ** 2 + slope.z ** 2)
  // Gravity pulls along the slope. Only part of a turn redirects momentum.
  const angle = steering * edges.grip
  const vx = input.vx * cos(angle) + input.vz * sin(angle) - slope.x * slopeGravity * dt
  const vz = input.vz * cos(angle) - input.vx * sin(angle) - slope.z * slopeGravity * dt
  const forwardX = sin(heading),
    forwardZ = cos(heading)
  let along = vx * forwardX + vz * forwardZ,
    across = vx * forwardZ - vz * forwardX
  const brake = input.push < 0
  const scrape = clamp(
    (brake ? scrapeMix.braking : 0) + abs(edge) * scrapeMix.edge + abs(across) * scrapeMix.sliding,
  )
  across *= Math.exp(-dt * (edges.damping + (brake ? carving.brakeDamping : 0)))
  if (input.push > 0) {
    const direction = input.ridingSwitch ? -1 : 1
    along += direction * dt * max(0, pushAcceleration - pushFalloff * along * direction)
  }
  const drag = equipment.drag * terrain.drag
  const resistance = terrain.friction + drag * speed * speed + abs(edge) * speed * carving.edgeDrag
  const current = hypot(along, across)
  const braking = terrain === surfaces.ice ? carving.iceBraking : equipment.braking
  const loss = resistance + (brake ? braking : 0)
  const factor = current > 0 ? min(1, max(0, 1 - (dt * loss) / current)) : 0
  return {
    vx: (along * forwardX + across * forwardZ) * factor,
    vz: (along * forwardZ - across * forwardX) * factor,
    heading,
    steering,
    edge,
    scrape,
  }
}
