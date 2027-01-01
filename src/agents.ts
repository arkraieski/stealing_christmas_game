import {
  type Save,
  Mission,
  pt,
  sin,
  cos,
  abs,
  min,
  max,
  ground,
  clamp,
  toward,
  dist,
  run,
} from './valley'
import { litLayers } from './cheer'
import { type Agent, population } from './world'
import type { Patrol } from './patrol'

const staffing = { base: 5, cheerPerOfficer: 16, keepNearby: 65, squareDistrict: 2 }
const walking = {
  speed: 1.1,
  panicSpeed: 5,
  arrivalRadius: 0.37,
  bodyRadius: 0.3,
  searchAngles: [0, 1, -1, 1.7, -1.7],
  retargetSeconds: 16,
  retargetRadius: 1,
  marketHour: 17,
  width: 25,
  depth: 22,
  westOffset: 12,
  northOffset: 11,
}
const courier = { speed: 2.3, rate: 0.28, distance: 14, sight: 14, fleeSpeed: 7, fleeSeconds: 2.5 }
const descent = {
  startZ: -280,
  endZ: -40,
  speed: 10,
  speedGroups: 6,
  runs: 3,
  turnRate: 0.09,
  width: 3,
  yaw: 0.38,
}
const arms = {
  swing: 0.44,
  maxRate: 14,
  baseRate: 4,
  response: 14,
  reaching: -1.94,
  ready: -0.96,
  windup: -1.42,
  windupSeconds: 0.46,
  windupRate: 3,
}
type Order = ReturnType<Patrol['order']>

export function updatePopulation(people: Agent[], state: Save, tier: number, cheer: number, dt: number) {
  const activeCount = min(
    population.patrols,
    staffing.base + tier + Math.floor((100 - cheer) / staffing.cheerPerOfficer),
  )
  const marketLights = litLayers(state.cheer[staffing.squareDistrict])
  const activeRevelers = state.cheer[staffing.squareDistrict] * (population.revelers / 100)
  for (const agent of people) {
    const { kind, groupIndex, mesh } = agent
    if (agent.down > 0 && (agent.down -= dt) <= 0) {
      agent.hp = population.health
      agent.x = agent.origin.x
      agent.z = agent.origin.z
      agent.panic = 0
    }
    agent.panic -= dt
    const enabled =
      agent.down <= 0 &&
      (kind !== 'Patrol' ||
        groupIndex < activeCount ||
        state.job?.id === Mission.Snowball ||
        (mesh.isEnabled() && dist(state, agent) < staffing.keepNearby)) &&
      (kind !== 'Shopkeeper' || marketLights > Math.floor(groupIndex / 2) + 1) &&
      (kind !== 'Reveler' || groupIndex < activeRevelers)
    mesh.setEnabled(enabled)
  }
}

function rideSlope(agent: Agent, dt: number) {
  const { phase, mesh } = agent
  agent.z += dt * (descent.speed + (phase % descent.speedGroups))
  if (agent.z > descent.endZ) agent.z = descent.startZ
  const turn = agent.z * descent.turnRate + phase
  agent.x = run(phase % descent.runs, agent.z) + descent.width * sin(turn)
  mesh.rotation.y = descent.yaw * cos(turn)
}

function animateArms(agent: Agent, order: Order, moveSpeed: number, elapsed: number, dt: number) {
  if (!agent.arms) return
  const swing = moveSpeed
    ? arms.swing * sin(elapsed * min(arms.maxRate, arms.baseRate + moveSpeed) + agent.phase)
    : 0
  const blend = 1 - Math.exp(-arms.response * dt)
  const left = order?.reaching ? arms.reaching : order?.attack ? arms.ready : swing
  const right = order?.reaching
    ? arms.reaching
    : order?.attack
      ? arms.windup - clamp((arms.windupSeconds - agent.fire) * arms.windupRate)
      : -swing
  agent.arms[0].rotation.x += (left - agent.arms[0].rotation.x) * blend
  agent.arms[1].rotation.x += (right - agent.arms[1].rotation.x) * blend
}

type MovementContext = {
  state: Save
  patrols: Patrol
  blocked: (x: number, z: number, radius: number, height: number) => boolean
  random: () => number
}

function walkAroundObstacles(
  agent: Agent,
  angle: number,
  speed: number,
  dt: number,
  blocked: MovementContext['blocked'],
) {
  const height = ground(agent.x, agent.z)
  for (const offset of walking.searchAngles) {
    const x = agent.x + sin(angle + offset) * speed * dt
    const z = agent.z + cos(angle + offset) * speed * dt
    if (blocked(x, z, walking.bodyRadius, height)) continue
    agent.x = x
    agent.z = z
    return
  }
}

function walk(
  agent: Agent,
  order: Order,
  { state, patrols, blocked, random }: MovementContext,
  dt: number,
) {
  const { kind, phase, mesh } = agent
  let moveSpeed = walking.speed,
    destination = agent.target
  if (order) {
    destination = order.target
    moveSpeed = order.speed
  } else if (agent.panic > 0) {
    destination = { x: 2 * agent.x - state.x, z: 2 * agent.z - state.z }
    moveSpeed = kind === 'Courier' ? courier.fleeSpeed : walking.panicSpeed
  } else if (kind === 'Courier') {
    moveSpeed = courier.speed
    destination = {
      x: agent.origin.x,
      z: agent.origin.z + sin(state.elapsed * courier.rate + phase) * courier.distance,
    }
  } else if (kind === 'Shopkeeper') {
    moveSpeed = 0
  } else if (
    dist(agent, destination) < walking.retargetRadius ||
    Math.floor(((state.elapsed + dt + phase) % walking.retargetSeconds) / dt) === 0
  ) {
    const center =
      kind === 'Shopper'
        ? state.hour < walking.marketHour
          ? pt('mall')
          : pt('market')
        : kind === 'Reveler'
          ? pt('tree')
          : agent.origin
    destination = agent.target = {
      x: center.x + random() * walking.width - walking.westOffset,
      z: center.z + random() * walking.depth - walking.northOffset,
    }
  }
  const angle = toward(agent, destination)
  if (dist(agent, destination) < walking.arrivalRadius) moveSpeed = 0
  if (moveSpeed > 0 && order) patrols.walk(agent, angle, moveSpeed * dt)
  else if (moveSpeed > 0) walkAroundObstacles(agent, angle, moveSpeed, dt, blocked)
  mesh.rotation.y = order && patrols.watching.has(agent) ? toward(agent, state) : angle
  animateArms(agent, order, moveSpeed, state.elapsed, dt)
  return moveSpeed
}

export function warnCouriers(
  people: Agent[],
  context: MovementContext,
  targetY: number,
  crouch: boolean,
) {
  const { state, patrols } = context
  const job = state.job
  if (job?.id !== Mission.ExpressDelivery) return
  for (const agent of people) {
    if (agent.kind !== 'Courier' || !agent.mesh.isEnabled() || job.done.includes(agent.id))
      continue
    if (patrols.inView(agent, courier.sight, targetY, crouch))
      agent.panic = max(agent.panic, courier.fleeSeconds)
  }
}

export function moveAgent(agent: Agent, order: Order, context: MovementContext, dt: number) {
  const { state } = context
  const { kind, phase, mesh } = agent
  let moveSpeed = walking.speed
  if (kind === 'Skier' || kind === 'Sledder') rideSlope(agent, dt)
  else moveSpeed = walk(agent, order, context, dt)
  mesh.position.set(
    agent.x,
    ground(agent.x, agent.z) + (moveSpeed ? abs(sin(state.elapsed * moveSpeed * 4 + phase)) * 0.061 : 0),
    agent.z,
  )
  mesh.rotation.z = kind === 'Reveler' ? sin(phase + state.elapsed * 4) * 0.11 : 0
}
