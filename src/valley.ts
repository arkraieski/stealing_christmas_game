export const { sin, cos, abs, hypot, min, max, PI, sqrt, atan2, round, floor } = Math
export const clamp = (n: number, l = 0, h = 1) => min(h, max(l, n))
export type Point = { x: number; z: number }
export const dist = (a: Point, b: Point) => hypot(a.x - b.x, a.z - b.z)
export const toward = (a: Point, b: Point) => atan2(b.x - a.x, b.z - a.z)
export const wrap = (n: number) => atan2(sin(n), cos(n))
export function rng(s: number) {
  return () => (s = (Math.imul(1664525, s) + 1013904223) >>> 0) / 4294967296
}
export const districts = [
  'Frostpeak',
  'Holly Heights',
  'Starfall Square',
  'Tinsel Row',
  'Parcel Point',
  'Mirror Lake',
]
export const home = { x: 0, z: -316 }
export function district(x: number, z: number) {
  return z < -54 ? 0 : x < -75 ? (z > 80 ? 5 : 1) : x > 90 ? 4 : z > 82 ? 3 : 2
}
export const lake = (x: number, z: number) => hypot((x + 151) / 68, (z - 136) / 47)
export const run = (i: number, z: number) => {
  const t = clamp((-z - 45) / 260)
  return (
    [0, -46 - 12 * sin(z * 0.04), 56 + 12 * sin(0.051 * z), -100 + 18 * sin(0.06 * z)][i] *
    clamp(4 * (1 - t))
  )
}
export const jumps = [-225, -151, -92]
export function ground(x: number, z: number) {
  let t = clamp((-z - 45) / 260),
    r = clamp((-300 - z) / 12)
  let h =
    118 * t +
    clamp(1 - abs(x - 53) / 47) * sin(PI * t) * 18 -
    clamp(1 - abs(x + 55) / 45) * sin(PI * t) * 12
  h += max(0, 1 - r) * sin(x * 0.126) * sin(z * 0.09) * min(2, t * 12) * clamp((abs(x) - 12) / 24)
  h +=
    max(0, hypot(max(0, abs(x) - 197), max(0, z - 173), max(0, -z - 348))) ** 1.28 *
    0.103 *
    (1 +
      0.34 * sin(x * 0.05 + z * 0.016) +
      0.19 * cos(x * 0.084 - z * 0.075) +
      0.13 * sin(x * 0.22 + z * 0.08))
  h += max(0, 1 - hypot((x + 191) / 43, (z - 61) / 40)) ** 1.4 * 23
  for (let j of jumps)
    h += clamp((z - j + 8) / 8) * clamp((j + 2 - z) / 2) * 2.4 * clamp((7 - abs(x - run(1, z))) / 2)
  return h
}
export const rows = [-38, 4, 81, 121, 164],
  cols = [-172, -117, -67, -25, 26, 72, 118, 174]
export function onRoad(x: number, z: number) {
  return (
    z >= -38 &&
    ((z <= 169 && cols.some((a) => abs(x - a) < 5)) ||
      (abs(x) < 180 && rows.some((a) => abs(z - a) < 5) && lake(x, z) > 1.08))
  )
}
export function surface(x: number, z: number) {
  return lake(x, z) < 1
    ? 'Ice'
    : onRoad(x, z)
      ? 'Road'
      : z < -44 && [0, 1, 2, 3].every((i) => abs(run(i, z) - x) > 10)
        ? 'Powder'
        : 'Groomed'
}
export const guns = [
  { name: 'Snowball launcher', clip: 8, cool: 0.36, damage: 1, velocity: 39, color: 0x4bdeff },
  { name: 'Peppermint pistol', clip: 12, cool: 0.21, damage: 1, velocity: 0, color: 0xff4540 },
  { name: 'Chimney shotgun', clip: 4, cool: 0.75, damage: 4, velocity: 0, color: 0xf9a03e },
  { name: 'Ribbon rifle', clip: 24, cool: 0.095, damage: 2, velocity: 0, color: 0xa6fb47 },
  { name: 'Candy-cane crossbow', clip: 3, cool: 0.72, damage: 4, velocity: 72, color: 0xff3445 },
  { name: 'Ornament launcher', clip: 5, cool: 0.55, damage: 3, velocity: 29, color: 0xff569a },
  { name: 'Coal cannon', clip: 2, cool: 0.9, damage: 6, velocity: 33, color: 0x817da4 },
]
export const upgrades = [
  ['Racing edges', 'Faster carving and grip', 2],
  ['Comet sled', 'Speed and agility · 5 cargo', 3],
  ['Bottomless sack', 'Carry 12 on foot', 3],
  ['Cargo rack', 'Double snowmobile cargo space', 4],
  ['Arsenal upgrade', 'All weapons and double damage', 5],
  ['Vault annex', 'Storage grows to 200', 4],
  ['Radar', 'Show patrols and secrets', 3],
  ['Ghost run', 'Open the west forest chute', 2],
  ['Gold cuffs', 'Deluxe jacket trim', 1],
]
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
  Drop: 'KeyX',
  Pause: 'KeyP',
}
export const defaults = {
  quality: 1,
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
export const weatherNames = ['Light snow', 'Clear', 'Heavy snow', 'Fog', 'Blizzard']
export const positions: Record<string, [number, number, string]> = {
  hq: [0, -329, 'Operations console'],
  stash: [-6, -328, 'Gift vault'],
  bench: [6, -328, 'Workshop'],
  locker: [-7, -321, 'Armory'],
  garage: [14, -315, 'Garage'],
  lift: [-18, -38, 'Summit lift'],
  liftTop: [-18, -312, 'Valley lift'],
  town: [0, 20, 'Starfall Square'],
  tree: [0, 43, 'Grand fir'],
  market: [-47, 45, 'Mistletoe Market'],
  mall: [51, 98, 'Wrap Mall'],
  toys: [146, 40, 'Toy depot'],
  station: [95, -19, 'Patrol HQ'],
  auto: [94, 62, 'Garage'],
  ice: [-141, 126, 'Mirror Lake'],
  sled: [-191, 61, 'Sled hill'],
  homes: [-96, 20, 'Holly Heights'],
  plaza: [-4, 101, 'Tinsel Row'],
  gate: [-45, -258, 'Ghost run'],
  cache: [-134, -185, 'Ice cave'],
}
export const pt = (id: string) => ({ x: positions[id][0], z: positions[id][1] })
export const ops = [
  ['Silent Night', 'Pull the plugs on three oversized holiday displays.', 3],
  ['Yuletide Redistribution', 'Swipe three tagged parcels. Return them to the summit vault.', 4],
  ['Evergreen', 'Trip both tree relays, then swap the ceremonial star for a lump of coal.', 5],
  ['Express Delivery', 'Catch the three wandering couriers before their tea break.', 4, 150],
  ['Snowball', 'Hit three different patrol officers with the snowball launcher.', 4],
  ['North Pole Logistics', 'Enter the depot. Follow the wrapping line code, then grab the freight.', 5],
  ['Grumpy Neighbor', 'Unbuild the snowmen on Holly Heights. Repeat as needed.', 2],
  ['Downhill Dash', 'Ski or sled through all the gold gates with the race parcel.', 4, 65],
  ['Sleigh Ride', 'Collect three freight parcels by snowmobile and return to the garage.', 5, 135],
  ['Whiteout', 'Jam the lake beacons in a blizzard.', 4, 175],
  ['Stocking Stuffer', 'Track down five golden stockings around the valley.', 6],
  [
    'Christmas Eve',
    'Race down Frostpeak, hijack freight, cut the square lights and escape with the loot.',
    10,
    300,
  ],
  ['Slalom Special', 'Beat the park clock on skis. Clear every blue gate.', 3, 55],
  ['Lost and Found', 'Find the missing mittens and return them to the market. Restores cheer.', 2],
  ['Ice Breaker', 'Take a snowmobile around the frozen lake circuit.', 3, 95],
] as const
export type Job = { id: number; step: number; done: string[]; time: number; pristine: boolean }
export function fresh() {
  return {
    x: 0,
    z: -305.5,
    heading: undefined as number | undefined,
    yaw: 0,
    pitch: 0.225,
    hp: 100,
    comet: false,
    jaxFollowing: true,
    mode: 'Boots',
    ride: -1,
    heat: 0,
    search: null as null | (Point & { peak: number; time: number; reason: string; severity?: number }),
    bag: 0,
    stored: 0,
    credits: 0,
    cheer: districts.map(() => 100),
    hour: 18.3,
    weather: 0,
    elapsed: 0,
    // Preserve the save key and mission mount index from the mixed fleet.
    cars: [
      [14, -310],
      [98, 54],
      [-78, 66],
      [28, -31],
    ].map(([x, z]) => ({ x, z, yaw: 0, hp: 100, load: 0 })),
    up: [] as number[],
    found: [] as string[],
    history: [] as number[],
    best: {} as Record<number, number>,
    job: null as Job | null,
    weapon: -1,
    lastWeapon: 0,
    owned: [0, 1],
    ammo: guns.map((g) => g.clip),
    reserve: guns.map((g) => g.clip * 5),
    waypoint: null as Point | null,
    settings: structuredClone(defaults),
  }
}
export type Save = ReturnType<typeof fresh>
