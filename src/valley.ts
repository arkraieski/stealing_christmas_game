export const { sin, cos, abs, hypot, min, max, PI, sqrt, atan2, round, floor } = Math
export const clamp = (value: number, lower = 0, upper = 1) => min(upper, max(lower, value))
export type Point = { x: number; z: number }
export const dist = (start: Point, end: Point) => hypot(start.x - end.x, start.z - end.z)
export const toward = (start: Point, end: Point) => atan2(end.x - start.x, end.z - start.z)
export const wrap = (value: number) => atan2(sin(value), cos(value))
export function rng(seed: number) {
  return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
}
export const districts = [
  'Frostpeak',
  'Holly Heights',
  'Starfall Square',
  'Tinsel Row',
  'Parcel Point',
  'Mirror Lake',
]
// Coordinates are metres. Uphill is negative Z.
export const chairlift = {
  centerX: -18,
  topZ: -312,
  baseZ: -38,
  laneOffset: 2,
  height: 8,
  spans: 10,
  chairs: 13,
  spacing: 42,
  cableSpeed: 5,
  riderSpeed: 22,
  exitOffset: 2,
}
export const liftLength = chairlift.baseZ - chairlift.topZ
// Give the diagonal approach to the park kicker room to pass the first tower.
export const liftTowerZ = (index: number) =>
  chairlift.topZ + index * liftLength / chairlift.spans + (index === 1 ? 5 : 0)
export const mirrorLake = { x: -151, z: 136, radiusX: 68, radiusZ: 47 }
export const lodge = { halfWidth: 10, backZ: -332, floorEdgeZ: -317.8, roofEdgeZ: -318 }
export const districtBorders = { summit: -54, west: -75, east: 90, lake: 80, south: 82 }
export const valleyLimits = { halfWidth: 214, north: -345, south: 190 }
export const mountain = { baseZ: -45, length: 260, rise: 118, summitZ: -300, transition: 12 }
const slopeFraction = (z: number) => clamp((mountain.baseZ - z) / mountain.length)
export const road = { startZ: -38, endZ: 169, halfLength: 180, width: 10, lakeClearance: 1.08 }
export const ramp = { approach: 8, drop: 2, height: 2.4, halfWidth: 7, edge: 2 }
const valleyRim = { halfWidth: 197, south: 173, north: -348, exponent: 1.28, scale: 0.103 }
export const home = { x: 0, z: -316 }
export function district(x: number, z: number) {
  const { summit, west, east, lake, south } = districtBorders
  if (z < summit) return 0
  if (x < west) return z > lake ? 5 : 1
  if (x > east) return 4
  return z > south ? 3 : 2
}
export const lake = (x: number, z: number) =>
  hypot((x - mirrorLake.x) / mirrorLake.radiusX, (z - mirrorLake.z) / mirrorLake.radiusZ)
export const run = (runIndex: number, z: number) => {
  const progress = slopeFraction(z)
  return (
    [0, -46 - 12 * sin(z * 0.04), 56 + 12 * sin(0.051 * z), -100 + 18 * sin(0.06 * z)][runIndex] *
    clamp(4 * (1 - progress))
  )
}
export const parkOrange = 0xffa51a
export const jumps = [-225, -151, -92]
// The upper park follows a diagonal across the run. Distances along
// the rail are horizontal metres measured downhill from the kicker lip.
export const kicker = {
  x: -29.4, z: -274, yaw: -0.68, approach: 5, drop: 1,
  height: 1.2, halfWidth: 2.1, shoulder: 0.65,
}
export const railAxis = { x: sin(kicker.yaw), z: cos(kicker.yaw) }
export function parkPoint(along: number, across = 0) {
  return {
    x: kicker.x + along * railAxis.x + across * railAxis.z,
    z: kicker.z + along * railAxis.z - across * railAxis.x,
  }
}
export function parkPosition(x: number, z: number) {
  const dx = x - kicker.x
  const dz = z - kicker.z
  return {
    along: dx * railAxis.x + dz * railAxis.z,
    across: dx * railAxis.z - dz * railAxis.x,
  }
}
function rimHeight(x: number, z: number) {
  const { halfWidth, south, north, exponent, scale } = valleyRim
  const distance = hypot(max(0, abs(x) - halfWidth), max(0, z - south), max(0, north - z))
  return (
    distance ** exponent *
    scale *
    (1 +
      0.34 * sin(x * 0.05 + z * 0.016) +
      0.19 * cos(x * 0.084 - z * 0.075) +
      0.13 * sin(x * 0.22 + z * 0.08))
  )
}

function rampHeight(x: number, z: number, lip: number) {
  const rise = clamp((z - lip + ramp.approach) / ramp.approach)
  const fall = clamp((lip + ramp.drop - z) / ramp.drop)
  const edge = clamp((ramp.halfWidth - abs(x - run(1, z))) / ramp.edge)
  return rise * fall * ramp.height * edge
}

export function snowfield(x: number, z: number) {
  const slopeProgress = slopeFraction(z),
    summitBlend = clamp((mountain.summitZ - z) / mountain.transition)
  let height =
    mountain.rise * slopeProgress +
    clamp(1 - abs(x - 53) / 47) * sin(PI * slopeProgress) * 18 -
    clamp(1 - abs(x + 55) / 45) * sin(PI * slopeProgress) * 12
  height +=
    max(0, 1 - summitBlend) *
    sin(x * 0.126) *
    sin(z * 0.09) *
    min(2, slopeProgress * 12) *
    clamp((abs(x) - 12) / 24)
  height += rimHeight(x, z)
  height += max(0, 1 - hypot((x + 191) / 43, (z - 61) / 40)) ** 1.4 * 23
  for (const lip of jumps) height += rampHeight(x, z, lip)
  return height
}
export function ground(x: number, z: number) {
  const base = snowfield(x, z)
  if (abs(z - kicker.z) > kicker.approach + kicker.halfWidth) return base
  const { along, across } = parkPosition(x, z)
  const rise = clamp(1 + along / kicker.approach)
  const fall = clamp(1 - along / kicker.drop)
  const edge = clamp((kicker.halfWidth + kicker.shoulder - abs(across)) / kicker.shoulder)
  return base + kicker.height * rise * fall * edge
}
export const rows = [road.startZ, 4, 81, 121, 164],
  cols = [-172, -117, -67, -25, 26, 72, 118, 174]
export function onRoad(x: number, z: number) {
  return (
    z >= road.startZ &&
    ((z <= road.endZ && cols.some((column) => abs(x - column) < road.width / 2)) ||
      (abs(x) < road.halfLength &&
        rows.some((row) => abs(z - row) < road.width / 2) &&
        lake(x, z) > road.lakeClearance))
  )
}
export function surface(x: number, z: number) {
  return lake(x, z) < 1
    ? 'Ice'
    : onRoad(x, z)
      ? 'Road'
      : z < -44 && [0, 1, 2, 3].every((runIndex) => abs(run(runIndex, z) - x) > 10)
        ? 'Powder'
        : 'Groomed'
}
export const facilityRange = 3.6
export type TrackedFacility = 'locker' | 'sleighbucks'
export const playerHealth = { max: 100, drinkCost: 1 }
// Keep slot numbers stable across saves.
export const Weapon = {
  SnowballLauncher: 0,
  PeppermintPistol: 1,
  ChimneyShotgun: 2,
  RibbonRifle: 3,
  CandyCaneCrossbow: 4,
  OrnamentLauncher: 5,
  CoalCannon: 6,
  NorthStar: 7,
} as const
export const Upgrade = {
  RacingEdges: 0,
  CometSled: 1,
  BottomlessSack: 2,
  CargoRack: 3,
  VaultAnnex: 5,
  Radar: 6,
  GhostRun: 7,
  GoldCuffs: 8,
  TwinTips: 9,
} as const
export const scopeMagnification = 4
export const reserveMagazines = 5
export const holstered = -1
export const guns = [
  { name: 'Snowball launcher', clip: 8, cool: 0.36, damage: 1, velocity: 39, color: 0x4bdeff },
  { name: 'Peppermint pistol', clip: 12, cool: 0.21, damage: 1, velocity: 0, color: 0xff4540 },
  { name: 'Chimney shotgun', clip: 4, cool: 0.75, damage: 4, velocity: 0, color: 0xf9a03e },
  { name: 'Ribbon rifle', clip: 24, cool: 0.095, damage: 2, velocity: 0, color: 0xa6fb47 },
  { name: 'Candy-cane crossbow', clip: 3, cool: 0.72, damage: 4, velocity: 72, color: 0xff3445 },
  { name: 'Ornament launcher', clip: 5, cool: 0.55, damage: 3, velocity: 29, color: 0xff569a },
  { name: 'Coal cannon', clip: 2, cool: 0.9, damage: 6, velocity: 33, color: 0x817da4 },
  { name: 'North Star sniper', clip: 3, cool: 1.35, damage: 5, velocity: 0, color: 0xbb8aff },
]
type WorkshopItem = readonly [name: string, description: string, cost: number]
export const upgrades: Readonly<Record<number, WorkshopItem>> = {
  [Upgrade.RacingEdges]: ['Racing edges', 'Faster carving and grip', 2],
  [Upgrade.CometSled]: ['Comet sled', 'Speed and agility · 5 cargo', 3],
  [Upgrade.BottomlessSack]: ['Bottomless sack', 'Carry 12 on foot', 3],
  [Upgrade.CargoRack]: ['Cargo rack', 'Double snowmobile cargo space', 4],
  [Upgrade.VaultAnnex]: ['Vault annex', 'Storage grows to 200', 4],
  [Upgrade.Radar]: ['Radar', 'Show patrols and secrets', 3],
  [Upgrade.GhostRun]: ['Ghost run', 'Open the west forest chute', 2],
  [Upgrade.GoldCuffs]: ['Gold cuffs', 'Deluxe jacket trim', 1],
  [Upgrade.TwinTips]: ['Twin-tip skis', 'Spin faster off jumps and land switch. Swap skis in Inventory.', 10],
}
export const bindings: Record<string, string> = {
  Forward: 'KeyW',
  Back: 'KeyS',
  Left: 'KeyA',
  Right: 'KeyD',
  Sprint: 'ShiftLeft',
  Crouch: 'KeyC',
  Jump: 'Space',
  Interact: 'KeyE',
  Skis: 'KeyQ',
  Sled: 'KeyF',
  Reload: 'KeyR',
  Holster: 'KeyH',
  Jax: 'KeyJ',
  Map: 'KeyM',
  Operations: 'Tab',
  Inventory: 'KeyI',
  Recall: 'KeyT',
  Deposit: 'KeyG',
  Pause: 'KeyP',
}
export const defaults = {
  quality: 1,
  aimMode: 'hold' as 'hold' | 'toggle',
  units: 'metric' as 'metric' | 'imperial',
  fov: 77,
  sensitivity: 1,
  volume: 78,
  bob: true,
  roll: true,
  shake: true,
  speedFov: true,
  reduced: false,
  keys: { ...bindings },
}
export type Options = typeof defaults
export const Weather = { LightSnow: 0, Clear: 1, HeavySnow: 2, Fog: 3, Blizzard: 4 } as const
export const weatherNames = ['Light snow', 'Clear', 'Heavy snow', 'Fog', 'Blizzard']
export const positions: Record<string, [number, number, string]> = {
  hq: [0, -329, 'Operations console'],
  stash: [-6, -328, 'Gift vault'],
  bench: [6, -328, 'Workshop'],
  locker: [-7, -321, 'Armory'],
  garage: [14, -315, 'Garage'],
  lift: [chairlift.centerX + chairlift.laneOffset, chairlift.baseZ, 'Summit lift'],
  liftTop: [chairlift.centerX + chairlift.laneOffset, chairlift.topZ, 'Valley lift'],
  town: [0, 20, 'Starfall Square'],
  tree: [0, 43, 'Grand fir'],
  market: [-47, 45, 'Mistletoe Market'],
  mall: [51, 98, 'Wrap Mall'],
  toys: [146, 40, 'Toy depot'],
  station: [95, -19, 'Patrol HQ'],
  sleighbucks: [50, 24, 'Sleighbucks'],
  auto: [94, 62, 'Garage'],
  ice: [-141, 126, 'Mirror Lake'],
  sled: [-191, 61, 'Sled hill'],
  homes: [-96, 20, 'Holly Heights'],
  plaza: [-4, 101, 'Tinsel Row'],
  gate: [-45, -258, 'Ghost run'],
  cache: [-134, -185, 'Ice cave'],
}
export const pt = (id: string) => ({ x: positions[id][0], z: positions[id][1] })
// Numeric IDs are persisted in job, history and best. Append new missions
// without reordering existing entries.
export const Mission = {
  SilentNight: 0,
  YuletideRedistribution: 1,
  Evergreen: 2,
  ExpressDelivery: 3,
  Snowball: 4,
  NorthPoleLogistics: 5,
  GrumpyNeighbor: 6,
  DownhillDash: 7,
  SleighRide: 8,
  Whiteout: 9,
  StockingStuffer: 10,
  ChristmasEve: 11,
  SlalomSpecial: 12,
  LostAndFound: 13,
  IceBreaker: 14,
  HomeForTheHolidays: 15,
  ParkSession: 16,
} as const

// Gate centres and clear widths are shared by the course markers and scoring.
export type SkiCourse = {
  start: Point
  gates: Point[]
  halfWidth: number
  limit: number
  penalty: number
}
const dash: SkiCourse = {
  start: { x: -3.1, z: -305.5 },
  halfWidth: 2.9, limit: 21, penalty: 4,
  // Start in line with the first left gate. Every red gate is on the left,
  // every blue on the right. Increase spacing with speed down the pitch.
  gates: [
    { x: -3.1, z: -288 }, { x: 3.25, z: -273 },
    { x: -3.4, z: -256 }, { x: 3.55, z: -237 },
    { x: -3.7, z: -218 }, { x: 3.7, z: -198 },
    { x: -3.7, z: -178 }, { x: 3.7, z: -157 },
    { x: -3.7, z: -136 }, { x: 3.7, z: -114 },
    { x: -3.7, z: -92 }, { x: 3.7, z: -70 },
    { x: -3.7, z: -48 },
  ],
}
const slalom: SkiCourse = {
  // Start below the traverse so the first turns are on a continuous descent.
  start: { x: 61, z: -238 },
  halfWidth: 2.7, limit: 19, penalty: 0,
  gates: [
    { x: 68, z: -218 }, { x: 59, z: -202 }, { x: 61.5, z: -186 },
    { x: 48.5, z: -169 }, { x: 49.5, z: -151 }, { x: 45, z: -135 },
    { x: 57, z: -117 }, { x: 61.7, z: -100 }, { x: 69.2, z: -83 },
    { x: 57, z: -65 }, { x: 53, z: -49 },
  ],
}
export const skiCourses: Partial<Record<number, SkiCourse>> = {
  [Mission.DownhillDash]: dash,
  [Mission.SlalomSpecial]: slalom,
}
export const parkChallenge = { jumps: 2, spinDegrees: 35, railSeconds: 0.35 }
export const collectibleReward = 2

type Operation = {
  name: string
  description: string
  reward: number
  objective: string
  steps: number
  requiresEscape?: boolean
  timeLimit?: number
  showTargetAt?: number
}
export const ops: readonly Operation[] = [
  {
    name: 'Silent Night',
    requiresEscape: true,
    description: 'Pull the plugs on three oversized holiday displays.',
    reward: 3,
    objective: 'Unplug displays',
    steps: 3,
  },
  {
    name: 'Yuletide Redistribution',
    requiresEscape: true,
    description: 'Swipe three tagged parcels. Bank them at the summit vault.',
    reward: 4,
    objective: 'Collect marked presents',
    steps: 4,
    showTargetAt: 3,
  },
  {
    name: 'Evergreen',
    requiresEscape: true,
    description: 'Trip both tree relays, then swap the ceremonial star for a lump of coal.',
    reward: 5,
    objective: 'Disable tree relays',
    steps: 3,
    showTargetAt: 2,
  },
  {
    name: 'Express Delivery',
    requiresEscape: true,
    description: 'Sprint after three couriers or sneak up behind them. Each robbery alerts the patrol.',
    reward: 4,
    objective: 'Intercept couriers',
    steps: 3,
    timeLimit: 150,
  },
  {
    name: 'Snowball',
    requiresEscape: true,
    description: 'Hit three different patrol officers with the snowball launcher.',
    reward: 4,
    objective: 'Tag patrols with snowballs',
    steps: 3,
  },
  {
    name: 'North Pole Logistics',
    requiresEscape: true,
    description: 'Follow the wrapping line code and grab the freight. A wrong switch brings two canes.',
    reward: 5,
    objective: 'Code · Blue → Gold → Red',
    steps: 4,
    showTargetAt: 3,
  },
  {
    name: 'Grumpy Neighbor',
    requiresEscape: true,
    description: 'Unbuild the snowmen on Holly Heights. Repeat as needed.',
    reward: 2,
    objective: 'Flatten snowmen',
    steps: 3,
  },
  {
    name: 'Downhill Dash',
    description: `Super-G on skis or sled. Link turns from red on the left to blue on the right. One miss adds ${dash.penalty}s. A second ends the run.`,
    reward: 4,
    objective: 'Super-G gates',
    steps: dash.gates.length,
    timeLimit: dash.limit,
  },
  {
    name: 'Sleigh Ride',
    requiresEscape: true,
    description: 'Collect three freight parcels by snowmobile and return to the garage.',
    reward: 5,
    objective: 'Collect cargo by snowmobile',
    steps: 4,
    timeLimit: 135,
    showTargetAt: 3,
  },
  {
    name: 'Whiteout',
    requiresEscape: true,
    description: 'Jam the lake beacons in a blizzard.',
    reward: 4,
    objective: 'Disable lake beacons',
    steps: 3,
    timeLimit: 175,
  },
  {
    name: 'Stocking Stuffer',
    description: `Track down five golden stockings. Each pickup pays ${collectibleReward} extra bolts.`,
    reward: 6,
    objective: 'Find gold stockings',
    steps: 5,
  },
  {
    name: 'Christmas Eve',
    requiresEscape: true,
    description:
      'Hijack freight, cut the lights and steal the star. The patrol response builds to four canes.',
    reward: 10,
    objective: 'Ski or sled through gates',
    steps: 8,
    timeLimit: 300,
    showTargetAt: 4,
  },
  {
    name: 'Slalom Special',
    description: 'Skis only. Weave between matching poles on the black run. Set up each turn early. One miss ends the run.',
    reward: 3,
    objective: 'Slalom gates',
    steps: slalom.gates.length,
    timeLimit: slalom.limit,
  },
  {
    name: 'Lost and Found',
    description: `Pick up the mittens for ${collectibleReward} extra bolts. Return them to the market to restore cheer.`,
    reward: 2,
    objective: 'Find the mittens',
    steps: 2,
    showTargetAt: 1,
  },
  {
    name: 'Ice Breaker',
    description: 'Take a snowmobile around the frozen lake circuit.',
    reward: 3,
    objective: 'Drive through ice gates',
    steps: 6,
    timeLimit: 95,
  },
  {
    name: 'Home for the Holidays',
    description: 'The lodge is missing something. Pay a visit to Holly Heights.',
    reward: 8,
    objective: 'Find the Christmas tree',
    steps: 4,
    requiresEscape: true,
  },
  {
    name: 'Park Session',
    description: `Slide the rail, pull off a spin and land ${parkChallenge.jumps} jumps in the terrain park. Take as many laps as you like. Stay on your feet for a bonus bolt.`,
    reward: 4,
    objective: 'Land tricks in the terrain park',
    steps: parkChallenge.jumps + 2,
  },
]
export type Job = {
  id: number
  step: number
  done: string[]
  time: number
  // Only replays use a personal best in place of the course's original limit.
  timeToBeat?: number
  pristine: boolean
  finish?: Point
  vaultPayout?: number
  treeRide?: number
  looseTree?: Point
  backupAt?: number
}
export const awaitingEscape = (job: Job) => job.step >= ops[job.id].steps
export const snowmobileHomes = [
  { x: 14, z: -310 },
  { x: 98, z: 54 },
  { x: -78, z: 66 },
  { x: 28, z: -31 },
]

export function fresh() {
  return {
    x: 0,
    z: -305.5,
    heading: undefined as number | undefined,
    yaw: 0,
    pitch: 0.225,
    hp: playerHealth.max,
    comet: false,
    twinTips: false,
    jaxFollowing: true,
    mode: 'Boots',
    ride: -1,
    heat: 0,
    search: null as null | (Point & { time: number; reason: string; severity?: number }),
    bag: 0,
    stored: 0,
    credits: 0,
    cheer: districts.map(() => 100),
    christmasStolen: false,
    hour: 18.3,
    weather: 0,
    elapsed: 0,
      lastRide: -1,
    cars: snowmobileHomes.map((home) => ({
      ...home,
      yaw: 0,
      hp: 100,
      load: 0,
      returnAt: null as number | null,
    })),
    recentThefts: [] as number[],
    up: [] as number[],
    found: [] as string[],
    giftRespawns: {} as Record<string, number>,
    snowmanRespawns: {} as Record<string, number>,
    snowmanCheerReadyAt: 0,
    history: [] as number[],
    best: {} as Record<number, number>,
    originalRaceTimes: {} as Record<number, number>,
    archRaceTimes: {} as Record<number, number>,
    nineGateDashTime: null as number | null,
    job: null as Job | null,
    weapon: holstered,
    lastWeapon: Weapon.SnowballLauncher as number,
    owned: [Weapon.SnowballLauncher, Weapon.PeppermintPistol] as number[],
    ammo: guns.map((gun) => gun.clip),
    reserve: guns.map((gun) => gun.clip * reserveMagazines),
    waypoint: null as Point | null,
    settings: structuredClone(defaults),
  }
}
export type Save = ReturnType<typeof fresh>
