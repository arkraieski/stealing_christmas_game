import { type Save, type Point, awaitingEscape, ops, Mission, pt, sin, cos, PI, run } from './valley'
import type { World } from './world'
import { treeGoal } from './treeHeist'
import { parkChecklist, parkTargets } from './parkSession'

export type Goal = Point & { label: string; id: string; auto?: boolean }

const targets = (prefix: string, count: number) =>
  Array.from({ length: count }, (_, index) => prefix + index)
export function activeGoals(state: Save, { things, people }: World): Goal[] {
  const job = state.job
  if (!job) return state.waypoint ? [{ ...state.waypoint, id: 'pin', label: 'Waypoint' }] : []
  if (awaitingEscape(job)) return []
  const { id, step, done } = job
  function target(name: string, label: string, auto = false) {
    const location = things.find((thing) => thing.id === name) || pt(name)
    return { x: location.x, z: location.z, label, id: name, auto }
  }
  function group(names: string[], label: string) {
    return names.filter((name) => !done.includes(name)).map((name) => target(name, label))
  }
  const stash = [target('stash', 'Deposit at the gift vault')]
  switch (id) {
    case Mission.HomeForTheHolidays:
      return [treeGoal(state, job)]
    case Mission.SilentNight:
      return group(targets('bulb', 3), 'Disable relay')
    case Mission.YuletideRedistribution:
      return step < 3 ? group(targets('gift', 3), 'Steal parcel') : stash
    case Mission.Evergreen:
      return step < 2
        ? group(['bulb4', 'bulb5'], 'Cut tree power')
        : [{ x: 0, z: 39, id: 'star', label: 'Swap the star' }]
    case Mission.ExpressDelivery:
    case Mission.Snowball:
      return people
        .filter((agent) => agent.kind === (id === Mission.ExpressDelivery ? 'Courier' : 'Patrol'))
        .filter(
          (agent) => agent.down <= 0 && !done.includes('npc' + agent.phase) && agent.mesh.isEnabled(),
        )
        .map((agent) => ({
          x: agent.x,
          z: agent.z,
          label: id === Mission.ExpressDelivery ? 'Intercept courier' : 'Snowball the patrol',
          id: 'npc' + agent.phase,
        }))
    case Mission.NorthPoleLogistics:
      return step < 3
        ? group(targets('switch', 3), 'Depot switch')
        : [target('gift3', 'Recover freight')]
    case Mission.GrumpyNeighbor:
      return group(targets('man', 3), 'Flatten snowman')
    case Mission.ParkSession:
      return parkTargets(job, state.z)
    case Mission.DownhillDash:
    case Mission.SlalomSpecial:
    case Mission.ChristmasEve:
      if (step < (id === Mission.ChristmasEve ? 4 : 8)) {
        const z = -282 + step * (id === Mission.ChristmasEve ? 72 : 32),
          x =
            id === Mission.SlalomSpecial
              ? run(2, z)
              : id === Mission.DownhillDash
                ? sin(step * 1.42) * 5
                : 0
        return [{ x, z, id: 'gate', label: 'Gate ' + (step + 1), auto: true }]
      }
      if (step === 4) return [target('gift3', 'Snowmobile · Load freight', true)]
      if (step === 5) return [target('bulb3', 'Cut Heights lights')]
      if (step === 6) return [{ x: 0, z: 39, id: 'star', label: 'Black out the tree' }]
      return stash
    case Mission.SleighRide:
      return step === 3
        ? [target('auto', 'Reach garage', true)]
        : group(['gift22', 'gift9', 'gift24'], 'Drive through cargo').map((goal) => ({
            ...goal,
            auto: true,
          }))
    case Mission.Whiteout:
      return group(['bulb6', 'bulb7', 'bulb8'], 'Jam beacon')
    case Mission.StockingStuffer:
      return group(targets('sock', 5), 'Find stocking')
    case Mission.LostAndFound:
      return step ? [target('market', 'Return mittens')] : [target('sock5', 'Find mittens')]
    case Mission.IceBreaker: {
      const angle = (step * PI) / (ops[Mission.IceBreaker].steps / 2)
      return [
        {
          x: -151 + 46 * cos(angle),
          z: 136 + 32 * sin(angle),
          label: 'Ice gate ' + (step + 1),
          id: 'ice',
          auto: true,
        },
      ]
    }
    default:
      return []
  }
}
export function objectiveText(state: Save) {
  const job = state.job
  if (!job) return state.waypoint ? 'Follow your waypoint' : 'Open operations to pick a job'
  if (awaitingEscape(job)) return 'Lose the patrol to get paid'
  const mission = ops[job.id]
  if (job.id === Mission.HomeForTheHolidays) return treeGoal(state, job).instruction
  if (job.id === Mission.ParkSession) return parkChecklist(job)
  if (job.id === Mission.NorthPoleLogistics && job.step < 3) return mission.objective
  return mission.objective + '  ' + job.step + ' / ' + mission.steps
}
