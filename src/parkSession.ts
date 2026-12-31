import { abs, jumps, kicker, parkChallenge, PI, run, type Job, type Point } from './valley'

const parkHalfWidth = 10
const runout = 25
const jumpCount = (job: Job) => job.done.filter((trick) => trick === 'jump').length

export function inPark({ x, z }: Point) {
  return z >= kicker.z - kicker.approach && z <= jumps[jumps.length - 1] + runout &&
    abs(x - run(1, z)) <= parkHalfWidth
}

export function parkChecklist(job: Job) {
  const rail = job.done.includes('rail') ? 'Rail ✓' : 'Rail'
  const spin = job.done.includes('spin') ? 'Spin ✓' : 'Spin'
  return `${rail} · ${spin} · Jumps ${jumpCount(job)}/${parkChallenge.jumps}`
}

export function parkTargets(job: Job, z: number) {
  if (!job.done.includes('rail') && z < kicker.z)
    return [{ x: kicker.x, z: kicker.z, id: 'parkRail', label: 'Rail' }]
  const next = jumps.find((lip) => z < lip)
  if (next === undefined || (jumpCount(job) >= parkChallenge.jumps && job.done.includes('spin')))
    return []
  return [{ x: run(1, next), z: next, id: 'parkJump', label: 'Park jump' }]
}

// Keep unfinished tricks out of checkpoints. A rail pop continues the same attempt.
export class ParkTrick {
  railSeconds = 0
  constructor(private readonly fromRamp: boolean) {}

  land(job: Job, angle: number) {
    const earned: string[] = []
    if (this.railSeconds >= parkChallenge.railSeconds && !job.done.includes('rail'))
      earned.push('rail')
    if (abs(angle) * 180 / PI >= parkChallenge.spinDegrees && !job.done.includes('spin'))
      earned.push('spin')
    if (this.fromRamp && jumpCount(job) < parkChallenge.jumps) earned.push('jump')
    return earned
  }
}
