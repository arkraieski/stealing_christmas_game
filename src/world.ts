import { Geo, Mesh, wood, red, dark, snow, gold, lights, type VertexPosition } from './render'
import { pine, gift, star, person } from './models'
import { frontage, square, livingRoom } from './town'
import { cottage, townHouseDepth } from './treeHeist'
import { buildDistricts } from './districts'
import { lightLayers as decorationLayers } from './cheer'
import { gradient } from './ski'
import { buildParkRail } from './parkModel'
import {
  abs,
  clamp,
  cos,
  sin,
  PI,
  rng,
  hypot,
  ground,
  snowfield,
  parkOrange,
  parkPosition,
  kicker,
  run,
  lake,
  district,
  districts,
  chairlift,
  liftLength,
  road,
  mirrorLake,
  lodge,
  ops,
  positions,
  rows,
  cols,
  type Point,
  Weapon,
  guns,
} from './valley'
export type Thing = Point & { id: string; kind: string; name: string; y: number; mesh?: Mesh }
// Collision tests use distances from the centre and a world-space top.
// The map and roof checks use full building dimensions instead.
export type Wall = Point & { halfWidth: number; halfDepth: number; topY: number }
type Building = Point & { width: number; depth: number; height: number; open: boolean }
export type Agent = Point & {
  id: string
  kind: string
  mesh: Mesh
  origin: Point
  target: Point
  panic: number
  down: number
  hp: number
  arms?: Mesh[]
  fire: number
  phase: number
  groupIndex: number
}
const worldSeed = 557
const tileSize = 100
const peakCount = 58
// These IDs are saved in mission progress. Keep them when moving or reordering spawns.
const courierStarts = [
  ['courier-west', -66, 5],
  ['courier-south', 26, 77],
  ['courier-east', 73, 21],
] as const
const patrolStarts = [
  ['patrol-01', 16, 1],
  ['patrol-02', -22, 52],
  ['patrol-03', 76, 88],
  ['patrol-04', 108, 12],
  ['patrol-05', -66, 54],
  ['patrol-06', 26, -32],
  ['patrol-07', 118, 85],
  ['patrol-08', 72, 46],
  ['patrol-09', -117, -11],
  ['patrol-10', 3, 110],
  ['patrol-11', -23, 78],
] as const
export const population = {
  patrols: patrolStarts.length,
  riders: 7,
  revelers: 13,
  shopkeepers: 5,
  townsfolk: 24,
  health: 2,
}

function populate(random: () => number) {
  const people: Agent[] = []
  function spawn(kind: string, x: number, z: number, groupIndex: number, id = kind + '-' + groupIndex) {
    const phase = people.length
    people.push({
      id,
      kind,
      x,
      z,
      ...person(kind, phase),
      origin: { x, z },
      target: { x, z },
      down: 0,
      panic: 0,
      hp: population.health,
      fire: 1,
      phase,
      groupIndex,
    })
  }
  courierStarts.forEach(([id, x, z], index) => spawn('Courier', x, z, index, id))
  patrolStarts.forEach(([id, x, z], index) => spawn('Patrol', x, z, index, id))
  for (let index = 0; index < population.riders; index++) {
    const phase = people.length
    const z = -280 + random() * 200
    spawn(phase % 2 ? 'Skier' : 'Sledder', run(phase % 3, z), z, index)
  }
  const ringRadius = 14
  for (let index = 0; index < population.revelers; index++) {
    const phase = people.length
    spawn('Reveler', ringRadius * cos(phase), 43 + ringRadius * sin(phase), index)
  }
  for (let index = 0; index < population.shopkeepers; index++)
    spawn('Shopkeeper', people.length % 2 ? -37 : -57, 17 + Math.floor(index / 2) * 20, index)
  for (let index = 0; index < population.townsfolk; index++) {
    const phase = people.length
    spawn(
      phase % 2 ? 'Resident' : 'Shopper',
      cols[phase % cols.length],
      rows[phase % rows.length],
      index,
    )
  }
  return people
}

function createSite() {
  const random = rng(worldSeed),
    things: Thing[] = [],
    walls: Wall[] = [],
    buildings: Building[] = []
  const obstacle = (x: number, z: number, width: number, depth: number, height = 100) =>
    walls.push({ x, z, halfWidth: width / 2, halfDepth: depth / 2, topY: ground(x, z) + height })
  function add(id: string, kind: string, x: number, z: number, name: string, mesh?: Mesh, height = 0) {
    const y = ground(x, z) + height
    if (mesh) mesh.position.set(x, y, z)
    let thing = { id, kind, x, z, y, name, mesh }
    things.push(thing)
    return thing
  }
  function place(id: string, kind: string = id, mesh?: Mesh) {
    const [x, z, name] = positions[id]
    return add(id, kind, x, z, name, mesh)
  }
  const geometry = new Geo(),
    halo = new Geo()
  const festive = Array.from({ length: districts.length }, () =>
      Array.from({ length: decorationLayers }, () => new Geo()),
    ),
    shine = festive.map((prop) => prop.map(() => new Geo()))
  function stringLights(start: VertexPosition, end: VertexPosition, count: number, sag: number, id = district(start[0], start[2])) {
    const layer = Math.floor(random() * decorationLayers),
      cable = festive[id][layer],
      glow = shine[id][layer]
    let last = start
    for (let index = 1; index <= count; index++) {
      let fraction = index / count,
        x = start[0] + (end[0] - start[0]) * fraction,
        y = start[1] + (end[1] - start[1]) * fraction - 4 * fraction * (1 - fraction) * sag,
        z = start[2] + (end[2] - start[2]) * fraction
      let bulb: VertexPosition = [x, y, z]
      cable.line(last, bulb, 0.026, dark)
      last = bulb
      let color = lights[index % 6]
      cable.cone(x, y - 0.245, z, 0.105, 0.235, color, 0.06, 5, 2)
      glow.glow(x, y - 0.12, z, 0.97, color)
    }
  }

  return {
    random,
    things,
    walls,
    buildings,
    geometry,
    halo,
    festive,
    shine,
    obstacle,
    add,
    place,
    stringLights,
  }
}
export type Site = ReturnType<typeof createSite>

function buildTerrain(site: Site) {
  const { random } = site
  // Terrain tiles double as the collision heightfield.
  for (let tileX = -300; tileX < 300; tileX += tileSize)
    for (let tileZ = -400; tileZ < 300; tileZ += tileSize) {
      const tile = new Geo(),
        spacing = tileZ < 0 ? 2 : 4
      for (let x = tileX; x < tileX + tileSize; x += spacing)
        for (let z = tileZ; z < tileZ + tileSize; z += spacing) {
          let nearLeft: VertexPosition = [x, snowfield(x, z), z],
            nearRight: VertexPosition = [x + spacing, snowfield(x + spacing, z), z],
            farRight: VertexPosition = [x + spacing, snowfield(x + spacing, z + spacing), z + spacing],
            farLeft: VertexPosition = [x, snowfield(x, z + spacing), z + spacing]
          let shade = clamp(
            0.97 +
              (nearRight[1] - nearLeft[1]) * 0.091 +
              (farLeft[1] - nearLeft[1]) * 0.039 +
              random() * 0.027,
            0.46,
            1.05,
          )
          let color =
            z < -44 && [0, 1, 2, 3].some((index) => abs(run(index, z) - x) < 9) ? 0xf2fbff : 0xd4e9ff
          tile.tri(nearLeft, nearRight, farRight, color, 0, shade)
          tile.tri(nearLeft, farRight, farLeft, color, 0, shade * 0.986)
        }
      tile.mesh('snowfield').freezeWorldMatrix()
    }
}

function buildSkyline(site: Site) {
  const { random, geometry } = site
  for (let index = 0; index < peakCount; index++) {
    let angle = (index * 2 * PI) / peakCount,
      height = 125 + random() * 213 + sin(5 * angle) * 35,
      x = sin(angle) * 472,
      z = cos(angle) * 520 - 69
    let last: VertexPosition = [0, 0, 0],
      peak: VertexPosition = [x + random() * 45, height, z],
      mid: VertexPosition = [0, 0, 0]
    for (let segment = 0; segment <= 13; segment++) {
      let azimuth = (segment * 2 * PI) / 13,
        foot: VertexPosition = [x + cos(azimuth) * 178, -32, z + sin(azimuth) * 178],
        fraction = 0.35 + random() * 0.42,
        ridge: VertexPosition = [
          foot[0] + (peak[0] - foot[0]) * fraction,
          height * fraction - 16,
          foot[2] + (peak[2] - foot[2]) * fraction,
        ]
      if (segment) {
        let shade = 0.69 + 0.32 * cos(azimuth + 1)
        geometry.quad(last, foot, ridge, mid, 0x536493, 0, shade)
        geometry.tri(mid, ridge, peak, 0xd1ddff, 0, shade)
      }
      last = foot
      mid = ridge
    }
  }
}

function buildRoadsAndLake(site: Site) {
  const { random, geometry } = site
  for (let x of cols)
    for (let z = road.startZ; z < road.endZ; z += 3)
      if (lake(x, z) > 1) geometry.box(x, 0.015, z, road.width, 0.04, 3.02, 0x596887)
  for (let z of rows)
    for (let x = -177; x < road.halfLength; x += 3)
      if (lake(x, z) > 1) geometry.box(x, 0.028, z, 3.02, 0.04, road.width, 0x5c6984)
  const { x, z, radiusX, radiusZ } = mirrorLake
  geometry.cone(x, 0.065, z, radiusX, 0.001, 0x79bfe6, 0, 48, 0, radiusZ / radiusX)
  for (let row = 0; row < 75; row++) {
    let x = -201 + random() * 100,
      z = 104 + random() * 64
    if (lake(x, z) < 0.86)
      geometry.tri([x, 0.08, z], [x + 6, 0.08, z + 0.8], [x + 3, 0.08, z + 0.7], 0xb4edff)
  }
}

function buildForest(site: Site) {
  const { random, obstacle } = site
  // An irregular band of foothills keeps the far treeline continuous.
  for (let row = 0; row < 8; row++) {
    const pines = new Geo()
    for (let sample = 0; sample < 124; sample++) {
      let x = -260 + row * 65 + random() * 65,
        z = 184 + random() * 111
      pine(pines, x, ground(x, z) - 1.3, z, 5 + random() * 15)
    }
    pines.mesh('foothills').freezeWorldMatrix()
  }
  const trunks: Point[] = []
  for (let area = 0; area < 20; area++) {
    const grove = new Geo()
    for (let sample = 0; sample < 142; sample++) {
      let x = ((area % 5) - 2.5 + random()) * 108,
        z = (Math.floor(area / 5) - 3 + random()) * 147 + 65
      if (abs(x - run(3, -251)) < 9 && abs(z + 251) < 6) continue
      if (
        (z > -55 && z < 181 && abs(x) < 205) ||
        (z < -298 && abs(x) < 145) ||
        abs(x + 18) < 5 ||
        hypot(x + 134, z + 185) < 11
      )
        continue
      if (z < -40 && [0, 1, 2, 3].some((index) => abs(x - run(index, z)) < 11)) continue
      let height = 4 + random() * 10
      pine(grove, x, ground(x, z) - 0.6, z, height)
      if (abs(x) < 205 && z > -340) {
        obstacle(x, z, 0.75, 0.75, height)
        trunks.push({ x, z })
      }
    }
    if (grove.vertexCount) grove.mesh('forest').freezeWorldMatrix()
  }
  return trunks
}

function plantVillageTrees(site: Site) {
  const { random, geometry, festive, shine, obstacle } = site
  function tree(x: number, z: number, height: number, lit = false) {
    let y = ground(x, z)
    pine(geometry, x, y, z, height, true)
    obstacle(x, z, 1.1, 1.1, height)
    geometry.cone(x, y + 0.082, z, height * 0.237, 0.01, 0x94b6dc, 0, 11, 0, 0.76)
    if (lit)
      for (let index = 0; index < 24; index++) {
        let angle = (index * PI) / 4,
          radius = height * (0.22 - index * 0.0069),
          color = lights[index % 6],
          lightX = x + cos(angle) * radius,
          lightZ = z + sin(angle) * radius,
          lightY = y + height * (0.21 + index * 0.03)
        let layer = festive[district(x, z)][index % 4]
        layer.cone(lightX, lightY, lightZ, 0.155, 0.28, color, 0.1, 6, 2)
        shine[district(x, z)][index % 4].glow(lightX, lightY, lightZ, 1, color)
      }
  }
  // Leave room under the branches for the summit snowmobile at x = 14.
  for (let edge of [-11, 9]) {
    for (let index = 0; index < 7; index++)
      tree(edge + Math.sign(edge) * random() * 2, -306 + index * 8, 7 + random() * 5, index < 3)
  }
  for (let x of [-64, -31, 33, 79, 126, 166])
    for (let z of [-28, 12, 72, 113, 150]) tree(x, z, 5 + random() * 4, true)
  for (let treeIndex = 0; treeIndex < 22; treeIndex++) {
    let angle = (PI * treeIndex) / 11
    tree(-151 + 72 * cos(angle), 135 + 52 * sin(angle), 6 + random() * 6)
  }
}

function lightBracket(geometry: Geo, anchor: VertexPosition, wallZ: number) {
  const [x, y, z] = anchor
  geometry.box(x, y, (wallZ + z) / 2, 0.11, 0.11, abs(wallZ - z) + 0.08, dark)
  return anchor
}

function house(
  site: Site,
  x: number,
  z: number,
  width: number,
  depth: number,
  height: number,
  label = '',
  color = 0xb75145,
) {
  const { geometry, halo, obstacle, buildings, add, random, stringLights } = site
  const y = ground(x, z),
    front = z - depth / 2,
    residential = x === cottage.x && z === cottage.z,
    open = residential || !!label,
    roof = width * 0.23
  buildings.push({ x, z, width, depth, height, open })
  const area = district(x, z)
  const circuit = (offset: number) => (Math.abs(x + z * 3) + offset) % decorationLayers
  const lamps = site.festive[area], glows = site.shine[area]
  const porch = circuit(0)
  frontage(geometry, lamps[porch], glows[porch], x, y, z, width, depth, height, label)
  const wall = (wallX: number, wallZ: number, wallWidth: number, wallDepth: number, color: number) => {
    geometry.box(wallX, y + height * 0.5, wallZ, wallWidth, height, wallDepth, color, open ? 0.31 : 0)
    if (open) obstacle(wallX, wallZ, wallWidth, wallDepth, height)
  }
  function buildInterior() {
    geometry.box(x, y + 0.097, z, width, 0.09, depth, 0x9b5c36, 0.58)
    geometry.box(x, y + height - 0.17, z, width, 0.3, depth, 0xa66346)
    wall(x, z + depth / 2, width, 0.35, color)
    geometry.box(x, y + (height + 3.76) / 2, front, 3.6, height - 3.76, 0.35, color, 0.31)
    geometry.box(x, y + 3.75, front - 0.22, 4.21, 0.32, 0.62, wood, 0.42)
    geometry.box(x, y + 3.98, front - 0.27, 4.35, 0.15, 0.73, snow)
    for (let level = 0; level < Math.floor(height / 3) - 1; level++) {
      const mid = y + 4.92 + level * 3
      geometry.box(x, mid, front - 0.21, 2.26, 1.54, 0.14, wood)
      lamps[circuit(level)].box(x, mid, front - 0.3, 2.01, 1.32, 0.08, 0xffcc74, 0.88)
      for (let divider = -1; divider <= 1; divider++)
        geometry.box(x + divider * 0.52, mid, front - 0.38, 0.076, 1.44, 0.09, wood)
      geometry.box(x, mid - 0.76, front - 0.29, 2.47, 0.13, 0.47, snow)
    }
    for (let side of [-1, 1]) {
      wall(x + (side * width) / 2, z, 0.35, depth, color)
      wall(x + (side * (width + 3.6)) / 4, front, (width - 3.6) / 2, 0.35, color)
      geometry.box(x + side * 1.9, y + 1.93, front - 0.22, 0.29, 3.9, 0.5, wood)
      geometry.box(x + side * width * 0.316, y + 1.77, front + 0.212, 1.95, 1.8, 0.15, 0xffc75c, 1)
      halo.glow(x + side * width * 0.316, y + 1.8, front + 0.4, 3.9, 0xffaa35)
      if (residential) continue

      const shelfX = x + side * (width / 2 - 1)
      const baseHeight = 0.94
      const baseTop = y + 0.02 + baseHeight
      const shelfThickness = 0.093
      // The larger bottom parcels need more headroom for their bows.
      const bottomClearance = 1
      const upperClearance = 0.78
      geometry.box(shelfX, baseTop - baseHeight / 2, z, 1, baseHeight, depth - 3, wood)
      for (let row = -1; row <= 1; row++)
        gift(geometry, shelfX, baseTop, z + row * 1.36, 0.75, lights[row + 2])

      let shelfTop = baseTop
      for (let index = 0; index < 3; index++) {
        shelfTop += (index === 0 ? bottomClearance : upperClearance) + shelfThickness
        geometry.box(
          shelfX,
          shelfTop - shelfThickness / 2,
          z,
          1.3,
          shelfThickness,
          depth - 3,
          0xefab6a,
          0.36,
        )
        for (let row = 0; row < 4; row++)
          gift(geometry, shelfX, shelfTop, z + row * 1.6 - 2.4, 0.58, lights[(row + index) % 6])
      }
    }
    geometry.box(x, y + height - 0.71, z, 2, 0.38, 1, 0xffbd57, 1)
    halo.glow(x, y + height - 1, z, 4, gold)
    if (residential) livingRoom(geometry, halo, x, y, z, obstacle)
    else add(label, 'door', x, front - 0.48, positions[label]?.[2] || label, undefined, 3.65)
  }
  if (open) buildInterior()
  else {
    wall(x, z, width, depth, color)
    obstacle(x, z, width, depth, height)
    geometry.box(x, y + 1.55, front - 0.07, 1.72, 3.1, 0.18, wood)
    lamps[porch].box(x, y + 2, front - 0.18, 0.99, 0.96, 0.12, 0xffce6b, 1)
  }
  function addWindows(side: number) {
    for (let row = 0; row < Math.floor(height / 3); row++) {
      const windowY = y + row * 3 + 1.79
      for (const frontFacing of [true, false]) {
        let windowX = frontFacing ? x + side * width * 0.315 : x + side * (width / 2 + 0.21),
          windowZ = frontFacing ? front - 0.22 : z
        const pane = (width: number, height: number, depth: number, color: number, emission = 0, target = geometry) =>
          target.box(
            windowX,
            windowY,
            windowZ,
            frontFacing ? width : depth,
            height,
            frontFacing ? depth : width,
            color,
            emission,
          )
        pane(2.24, 2.03, 0.136, 0x304262)
        const layer = circuit(row + (side > 0 ? 2 : 0) + (frontFacing ? 0 : 1))
        pane(1.91, 1.72, 0.17, random() < 0.5 ? 0xffb249 : 0xffdc76, 1, lamps[layer])
        pane(0.102, 1.8, 0.21, wood)
        pane(2, 0.1, 0.21, wood)
        glows[layer].glow(windowX, windowY, windowZ, 2.6, 0xff9339)
        geometry.box(
          windowX,
          windowY - 1,
          windowZ,
          frontFacing ? 2.38 : 0.5,
          0.157,
          frontFacing ? 0.52 : 2.38,
          snow,
        )
      }
    }
  }
  const roofOverhang = 0.97
  const roofEdgeZ = front - roofOverhang
  const cableZ = roofEdgeZ - 0.07
  const peakAnchor = lightBracket(geometry, [x, y + height + roof + 0.04, cableZ], roofEdgeZ)
  for (let side of [-1, 1]) {
    const end = z + (side * depth) / 2
    geometry.tri(
      [x - width / 2, y + height, end],
      [x, y + height + roof, end],
      [x + width / 2, y + height, end],
      wood,
    )
    geometry.box(x, y + height - 0.32, end + side * 0.21, width + 0.4, 0.42, 0.32, wood)
    geometry.box(x + side * (width / 2 - 0.16), y + height / 2, front - 0.19, 0.36, height, 0.37, wood)
    const angle = -side * Math.atan(0.46)
    for (let layer of [0, 1])
      geometry.box(
        x + side * width * 0.25,
        y + height + roof * 0.5 + layer * 0.39,
        z,
        width * 0.56 + 1.82,
        0.49,
        depth + 2 * roofOverhang,
        layer ? snow : wood,
        0,
        angle,
      )
    addWindows(side)
    const eaveX = x + side * (width / 2 + 0.55)
    const eaveAnchor = lightBracket(geometry, [eaveX, y + height - 0.18, cableZ], roofEdgeZ)
    stringLights(peakAnchor, eaveAnchor, Math.ceil(width / 1.45), 0.14, area)
  }
  geometry.box(x + width * 0.26, y + height + roof, z + 1, 1, 2.95, 1, wood)
  geometry.box(x + width * 0.26, y + height + roof + 1.5, z + 1, 1.29, 0.22, 1.29, snow)
  geometry.box(x, y + 0.062, z, width + 1, 0.035, depth + 1, 0x8198c2)
}

function buildLodge(site: Site) {
  const { geometry, halo, obstacle, stringLights } = site
  // The lodge faces uphill on its inside. Its exit is the full downhill side.
  for (let side of [-1, 1]) {
    geometry.box(side * 10, 121, -325, 0.55, 6, 15, wood)
    obstacle(side * 10, -325, 0.6, 15)
    geometry.box(side * 6.6, 121, lodge.floorEdgeZ, 6.8, 6, 0.5, wood)
    obstacle(side * 6.6, lodge.floorEdgeZ, 6.8, 0.5)
    geometry.box(side * 5, 125, -325, 12, 0.7, 17, snow, 0, -side * 0.21)
    geometry.box(side * 6, 120.4, -317.49, 3.78, 2.32, 0.19, 0xffb444, 1)
    halo.glow(side * 6, 120.4, -317.2, 4, gold)
  }
  for (let sign of [-1, 1]) {
    geometry.box(sign * 5.8, 121, lodge.backZ, 8.4, 6, 0.5, wood)
    obstacle(sign * 5.8, lodge.backZ, 8.4, 0.5)
    for (let index = 0; index < 6; index++) {
      geometry.box(sign * 9.6, 121, -331 + index * 2.5, 0.77, 6, 0.3, 0x542c2c)
      geometry.box(sign * 5.8, 118.48 + index * 0.98, -331.7, 8.28, 0.042, 0.11, 0x472431)
    }
    geometry.box(sign * 9.55, 121, -325, 0.1, 3, 5, 0xffb950, 1)
    halo.glow(sign * 9.49, 121, -325, 5, gold)
    for (let index = 0; index < 4; index++)
      geometry.box(sign * 9.43, 121, -327.5 + index * 1.66, 0.21, 3, 0.087, wood)
  }
  geometry.box(0, 123, lodge.backZ, 3.3, 2, 0.56, wood)
  const hatch = new Geo()
  hatch.box(0, 120, lodge.backZ, 3.2, 4, 0.5, dark)
  const vaultDoor = hatch.mesh()
  for (let row = 0; row < 3; row++) {
    let z = -331 + row * 6
    geometry.box(0, 123.79, z, 20, 0.58, 0.46, 0x512834)
    stringLights([-9, 123.63, z], [9, 123.63, z], 26, 0.64)
  }
  geometry.box(0, 124.02, -325, 20.5, 0.44, 15, wood)
  geometry.box(0, 121.68, -329.19, 4.8, 2.95, 0.45, dark)
  geometry.box(0, 121.69, -328.92, 4.46, 2.64, 0.15, 0x053f42, 1)
  for (let index = 0; index < 7; index++)
    geometry.box(0, 120.53 + index * 0.389, -328.827, 4.42, 0.027, 0.03, 0x248578, 1)
  for (let index = 0; index < 11; index++)
    geometry.box(-2 + index * 0.4, 121.69, -328.826, 0.024, 2.47, 0.03, 0x248578, 1)
  for (let index = 0; index < 18; index++) {
    let x = sin(index * 1.34) * 1.86,
      y = 121.41 + cos(index * 1.64) * 0.74
    geometry.box(x, y, -328.79, 0.19, 0.12, 0.02, 0x8affb7, 1)
    halo.glow(x, y, -328.77, 0.34, 0x89fff3)
  }
  for (let index = 0; index < 3; index++) {
    geometry.box(7 + index * 0.52, 119.68, -330.34, 0.31, 3.2, 0.2, index === 1 ? gold : red, 0, 0.1)
    geometry.box(7 + index * 0.52, 120.92, -330.21, 0.3, 0.23, 0.08, snow)
  }
  for (let index = 0; index < 3; index++) {
    geometry.box(-9.32, 119.5 + index * 0.62, -321, 0.22, 0.3, 2.5, dark)
    geometry.box(-9.19, 119.46 + index * 0.62, -321, 0.23, 0.21, 1.25, lights[index])
  }
  geometry.box(0, 118, -325, 20, 0.19, 15, 0xa06745, 0.54)
  geometry.box(0, 124, -325, 20, 0.3, 15, wood)
  geometry.box(0, 118.14, -324, 5, 0.03, 10, 0xad3545)
  const entranceAnchor = (side: number) =>
    lightBracket(geometry, [side * lodge.halfWidth, 123.5, -317], lodge.floorEdgeZ)
  stringLights(entranceAnchor(-1), entranceAnchor(1), 20, 1.1)
  return vaultDoor
}

function placeFacilities(site: Site) {
  const { random, geometry, halo, obstacle, place } = site
  for (let id of ['hq', 'bench', 'locker', 'stash', 'garage', 'auto']) {
    let thing = place(id, 'facility'),
      { x, y, z } = thing
    geometry.box(x, y + 0.56, z, 3, 1.12, 1.3, dark)
    geometry.box(x, y + 1.18, z, 3.2, 0.13, 1.5, wood)
    obstacle(x, z, 3, 1.3, 1.18)
    if (id === 'stash') {
      gift(geometry, x, y + 1.27, z, 0.82)
      continue
    }
    if (id === 'hq') continue
    geometry.box(x, y + 2, z, 2.46, 1.44, 0.23, dark)
    geometry.box(x, y + 2, z + 0.125, 2.25, 1.25, 0.03, 0x056665, 1)
    halo.glow(x, y + 2, z + 0.2, 2.5, 0x48ffbf)
    for (let row = 0; row < 5; row++)
      geometry.box(
        x - 0.46,
        y + 1.6 + row * 0.188,
        z + 0.15,
        0.53 + random() * 0.65,
        0.077,
        0.04,
        0x7bffc1,
        1,
      )
    star(geometry, x + 0.56, y + 2, z + 0.17, 0.38)
  }
}

function buildSleighbucksCounter({ place, geometry, obstacle }: Site) {
  const { x, y, z } = place('sleighbucks', 'facility')
  const pineGreen = 0x076049
  const cream = 0xffebc4
  const counterWidth = 4.6
  const counterDepth = 1.25
  const counterTop = y + 1.3
  geometry.box(x, y + 0.65, z, counterWidth, 1.2, counterDepth, pineGreen, 0.35)
  geometry.box(x, counterTop - 0.07, z, counterWidth + 0.2, 0.14, counterDepth + 0.15, wood, 0.5)
  obstacle(x, z, counterWidth, counterDepth, counterTop - y)
  for (const trim of [0.31, 1.1])
    geometry.box(x, y + trim, z - counterDepth / 2, counterWidth, 0.04, 0.05, gold, 0.65)
  // Match the health marker on the map.
  for (const [width, height] of [
    [0.55, 0.16],
    [0.16, 0.55],
  ])
    geometry.box(x, y + 0.7, z - counterDepth / 2 - 0.02, width, height, 0.04, cream, 1)

  // Paper cups with green sleeves, cream lids and a striped straw.
  for (const offset of [-0.72, 0, 0.72]) {
    const cupX = x + offset
    geometry.cone(cupX, counterTop, z, 0.155, 0.48, cream, 0.21, 12, 0.65)
    geometry.cone(cupX, counterTop + 0.1, z, 0.175, 0.23, pineGreen, 0.2, 12, 0.5)
    geometry.cone(cupX, counterTop + 0.48, z, 0.235, 0.07, cream, 0.215, 12, 0.8)
    for (let stripe = 0; stripe < 5; stripe++)
      geometry.cone(
        cupX,
        counterTop + 0.55 + stripe * 0.05,
        z,
        0.025,
        0.05,
        stripe % 2 ? cream : red,
        0.025,
        6,
        0.8,
      )
  }
  for (const side of [-1, 1]) {
    geometry.box(x + side * 2.1, y + 2.17, z, 0.12, 1.8, 0.12, wood)
    geometry.box(x + side * 2.1, y + 2.9, z - 0.18, 0.31, 0.32, 0.32, 0xffc75c, 1)
  }
  const stripes = 11
  const stripeWidth = (counterWidth + 0.4) / stripes
  for (let index = 0; index < stripes; index++) {
    const stripeX = x + (index - (stripes - 1) / 2) * stripeWidth
    const color = index % 2 ? cream : pineGreen
    geometry.box(stripeX, y + 3.21, z, stripeWidth, 0.16, 1.7, color, 0.52)
    geometry.box(stripeX, y + 3.04, z - 0.8, stripeWidth, 0.28, 0.1, color, 0.52)
  }
}

function buildVillage(site: Site) {
  const { random, geometry, obstacle } = site
  const palettes = [
    [], [0xb35537, 0x803939, 0xdfa75b, 0x327065, 0xa65440],
    [0xad4d43, 0x3b7796, 0xe29852, 0x7b5683, 0x368476],
    [0x99435e, 0x75428c, 0x9a356e, 0x4163a2, 0x227e83],
    [0x385473, 0x346979, 0x366584, 0x51647b, 0xa9593a],
  ]
  for (let x of [-145, -94, -47, 0, 50, 95, 146]) {
    for (let z of [-18, 24, 60, 101, 143]) {
      if (
        (x === -145 && z >= 60) ||
        (x === -94 && z > 80) ||
        (x === -47 && z > 0 && z < 80) ||
        (x === 0 && z < 80) ||
        (x === 146 && z > 0 && z < 80) ||
        (x === 95 && z < 80) ||
        (x === 50 && z === 101)
      )
        continue
      const sign =
        z === 101
          ? x === 0
            ? 'Yule Regret It'
            : x === 95
              ? 'Elf Storage'
              : 'Snow Business'
          : x === positions.sleighbucks[0] && z === positions.sleighbucks[1]
            ? positions.sleighbucks[2]
            : ''
      house(
        site,
        x,
        z,
        13 + random() * 6,
        townHouseDepth,
        5 + Math.floor(random() * 3) * 3,
        sign,
        palettes[district(x, z)][Math.floor(random() * 5)],
      )
    }
  }
  house(site, 146, 40, 39, 32, 10, 'toys', 0x438198)
  house(site, 51, 98, 26, 17, 7, 'mall', 0xad3553)
  house(site, 95, -19, 26, 18, 7, 'station', 0x3e567d)
  for (let x of [134, 158])
    for (let z of [32, 40, 48]) {
      geometry.box(x, 1.7, z, 4, 3.4, 4, wood)
      obstacle(x, z, 4, 4, 3.4)
      gift(geometry, x, 3.4, z, 2)
    }
}

function buildMarketAndLamps(site: Site) {
  const { geometry, obstacle, stringLights } = site
  const shutters = Array.from({ length: 3 }, () => new Geo())
  for (let index = 0; index < 6; index++) {
    const row = Math.floor(index / 2)
    let x = -47 + (index % 2 ? 10 : -10),
      z = 21 + Math.floor(index / 2) * 20
    geometry.box(x, 1, z, 9, 2, 4, wood)
    obstacle(x, z, 9, 4, 2)
    const stripe = [red, 0x177561, 0x2e6c9f][Math.floor(index / 2)]
    for (const side of [-1, 1]) {
      geometry.box(x, 1, z + side * 2.025, 8.78, 1.45, 0.08, stripe, 0.46)
      for (let layer = -3; layer <= 3; layer++)
        geometry.box(x + layer * 1.26, 1, z + side * 2.086, 0.1, 1.55, 0.08, wood)
      geometry.box(x, 1.85, z + side * 2.06, 9.25, 0.17, 0.34, 0xc68753, 0.42)
      for (let layer = -1; layer <= 1; layer++)
        star(site.festive[2][row + 1], x + layer * 2.52 + 0.63, 1, z + side * 2.16, 0.34)
    }
    for (let layer = -4; layer <= 4; layer++) {
      geometry.box(x + layer, 3.8, z, 1, 0.45, 5, layer % 2 ? snow : stripe)
      gift(site.festive[2][row + 1], x + layer, 2, z, 0.67, lights[(layer + 6) % 6])
    }
    for (const side of [-1, 1]) {
      const screen = shutters[row], front = z + side * 2
      for (let slat = 0; slat < 6; slat++)
        screen.box(x, 2.15 + slat * 0.29, front, 8, 0.28, 0.17, 0x53637a)
      screen.box(x, 2.17, front + side * 0.11, 8, 0.14, 0.1, dark)
    }
    for (let side of [-1, 1]) geometry.box(x + side * 4, 2, z, 0.25, 4, 0.25, wood)
    stringLights([x - 4, 3.62, z - 2.5], [x + 4, 3.62, z - 2.5], 10, 0.2)
  }
  function streetLamp(x: number, z: number): VertexPosition {
    const area = district(x, z)
    const layer = Math.abs(x + z) % decorationLayers
    const lanternY = 5
    geometry.cone(x, 0, z, 0.19, lanternY, dark, 0.103)
    geometry.box(x, lanternY, z, 0.58, 0.96, 0.58, dark)
    site.festive[area][layer].box(x, lanternY, z, 0.61, 1, 0.61, 0xffc85c, 1)
    geometry.cone(x, lanternY + 0.5, z, 0.77, 0.61, dark)
    site.shine[area][layer].glow(x, lanternY, z, 3.2, gold)
    return [x, lanternY + 0.34, z]
  }

  // Each block spans its own pair of lamps. Leave the row by the Grand Fir open.
  const litRows = [-38, 4, 80, 121, 163]
  for (const z of litRows) streetLamp(-30, z)
  for (const x of [-30, -18, 19, 31]) streetLamp(x, 41)
  for (const [west, east] of [[-18, 19], [31, 66]])
    for (const z of litRows) stringLights(streetLamp(west, z), streetLamp(east, z), 30, 1.6)
  return shutters.map((shutter) => shutter.mesh('market shutters'))
}

function buildSquare(site: Site) {
  const { geometry, halo, festive, shine, obstacle } = site
  square(geometry, halo, festive[2], shine[2], obstacle)
  geometry.cone(0, 0.091, 43, 19, 0.011, 0xb5caee, 0, 50)
  geometry.cone(0, 0, 43, 1.58, 9, wood, 1.2)
  obstacle(0, 43, 3, 3)
  for (let layer = 0; layer < 6; layer++) {
    let radius = 10 - layer * 1.24,
      y = 3.6 + layer * 4.2
    geometry.cone(0, y, 43, radius, 10, 0x05634d, 0, 16)
    geometry.cone(0, y + 1.31, 43, radius * 0.878, 8.81, 0x249377, 0, 16)
    for (let row = 0; row < 38; row++) {
      let angle = (row * PI) / 19,
        dy = 1.46 + cos(angle * 6) * 0.8,
        ringRadius = radius * (1 - dy / 10) + 0.26
      let x = cos(angle) * ringRadius,
        z = 43 + sin(angle) * ringRadius,
        color = lights[(layer + row) % 6]
      festive[2][layer % 4].ball(x, y + dy, z, row % 3 ? 0.24 : 0.45, color, 2, 1, 1, 6)
      shine[2][layer % 4].glow(x, y + dy, z, 2, color)
    }
  }
  const crown = new Geo()
  star(crown, 0, 0, 0, 3.64)
  const topper = crown.mesh()
  topper.position.set(0, 35.6, 43)
  let lump = new Geo()
  lump.ball(0, 35.35, 43, 2.52, dark, 0.24, 0.85, 1, 7)
  for (let side of [-1, 1])
    lump.box(0.74 * side, 35.66, 40.78, 0.76, 0.33, 0.29, 0xff4422, 1, 0.3 * side)
  const coal = lump.mesh()
  let aura = new Geo()
  aura.glow(0, 35.6, 43, 10, gold)
  const starGlow = aura.mesh('star', true)
  return { topper, coal, starGlow }
}

function buildChairlift(site: Site) {
  const { geometry, place } = site
  const { topZ, baseZ, centerX, height, laneOffset, spans } = chairlift
  const span = liftLength / spans
  for (let z = topZ; z <= baseZ; z += span) {
    let y = ground(centerX, z)
    geometry.cone(centerX, y, z, 0.29, height, dark, 0.23)
    geometry.box(centerX, y + height, z, 5, 0.31, 0.38, red)
    if (z < baseZ - 1)
      for (let side of [-1, 1])
        geometry.line(
          [centerX + side * laneOffset, y + height, z],
          [centerX + side * laneOffset, ground(centerX, z + span) + height, z + span],
          0.059,
          dark,
        )
  }
  place('lift', 'lift')
  place('liftTop', 'lift')
  let chairs = Array.from({ length: chairlift.chairs }, () => {
    let prop = new Geo()
    prop.box(0, -1.69, 0, 2.31, 1.98, 1.8, red)
    prop.box(0, -1.37, 0, 2.33, 0.81, 1.82, dark)
    prop.box(0, -0.66, 0, 2.51, 0.18, 1.98, snow)
    prop.box(0, -0.3, 0, 0.18, 0.61, 0.18, dark)
    return prop.mesh()
  })
  return chairs
}

function buildTrails(site: Site) {
  const { random, geometry, halo, obstacle } = site
  buildParkRail(geometry)
  for (let index = 0; index < 4; index++)
    for (let z = -280; z < -42; z += 23)
      for (let side of [-1, 1]) {
        const x = run(index, z) + 8 * side
        // The forest and park markers overlap where the two trails split.
        const { along, across } = parkPosition(x, z)
        if (along < 0 && along > -2 * kicker.approach && abs(across) < kicker.halfWidth) continue
        const y = ground(x, z)
        const postHeight = index === 1 ? 1.38 : 2
        geometry.box(x, y + postHeight / 2, z, 0.11, postHeight, 0.11, dark)
        if (index === 1) {
          // Freestyle terrain uses an orange oval on both faces of the sign.
          geometry.box(x, y + 1.65, z, 0.92, 0.63, 0.09, dark)
          for (const face of [z - 0.05, z + 0.05]) {
            const rim = (angle: number): VertexPosition =>
              [x + 0.41 * cos(angle), y + 1.65 + 0.25 * sin(angle), face]
            for (let i = 0; i < 16; i++)
              geometry.tri([x, y + 1.65, face], rim(i * PI / 8), rim((i + 1) * PI / 8), parkOrange, 0.85)
          }
          continue
        }
        geometry.box(
          x,
          y + 1.65,
          z,
          0.62,
          0.63,
          0.09,
          index === 0 ? 0x37da69 : index === 2 ? 0x141831 : 0xbc5ad9,
          0.67,
        )
      }
  for (let [id, x, z] of [
    ['gate', run(3, -251), -251],
    ['cache', -134, -185],
  ] as const) {
    const y = ground(x, z)
    for (let side of [-1, 1]) {
      geometry.box(x + 6 * side, y + 2, z, 2, 7, 9, 0x607998)
      obstacle(x + 6 * side, z, 2, 9)
    }
    geometry.box(x, y + 5, z, 14, 1.45, 9, snow)
    if (id === 'cache') {
      for (let layer = -4; layer <= 4; layer++) {
        geometry.cone(x + layer, y + 4.4, z + 4, 0.55, -1 - random() * 2, 0x7fddff, 0, 5, 0.51)
        geometry.cone(x + layer, y + 4.4, z - 4, 0.43, -1 - random() * 2, 0x7fddff, 0, 5, 0.51)
      }
      for (let index of [-1, 1]) {
        halo.glow(x + 4 * index, y + 2, z, 3, 0x44eaff)
        geometry.cone(x + 4 * index, y - 1, z, 1, 4.13, 0x2abcdc, 0, 6, 0.65)
      }
    }
  }
  const barrier = new Geo()
  barrier.box(run(3, -251), ground(run(3, -251), -251) + 1, -251, 11, 1.9, 0.42, red)
  const gate = barrier.mesh()
  return gate
}

function placeMissionProps(site: Site) {
  const { add } = site
  // Interactive props retain stable identifiers across saves.
  for (let [index, [x, z]] of [
    [-72, -5],
    [18, 18],
    [64, 75],
    [-106, 57],
    [19, 43],
    [-19, 43],
    [-124, 93],
    [-183, 112],
    [-138, 173],
  ].entries()) {
    const prop = new Geo()
    prop.box(0, 1, 0, 0.34, 2, 0.34, dark)
    prop.box(0, 1.33, 0, 1.13, 1.37, 0.61, red)
    star(prop, 0, 2.75, 0, 1)
    prop.box(0, 1.41, -0.35, 0.53, 0.35, 0.2, 0xbaff59, 1)
    add('bulb' + index, 'bulb', x, z, 'Light relay', prop.mesh())
  }
  for (let [index, [x, z]] of [
    [-132, 8],
    [-106, 37],
    [-77, 64],
  ].entries()) {
    let prop = new Geo()
    prop.ball(0, 0.69, 0, 0.75, snow)
    prop.ball(0, 1.72, 0, 0.55, snow)
    prop.box(0, 2.245, 0, 1, 0.12, 1, dark)
    for (let side of [-1, 1]) prop.ball(side * 0.19, 1.76, -0.49, 0.061, dark)
    prop.box(0, 1.65, -0.63, 0.108, 0.108, 0.5, 0xff9232)
    add('man' + index, 'man', x, z, 'Snowman', prop.mesh())
  }
  for (let index = 0; index < 3; index++) {
    let prop = new Geo()
    prop.box(0, 1, 0, 1.3, 2, 0.8, dark)
    prop.box(0, 1.37, -0.41, 0.91, 0.91, 0.1, [0xff3344, 0x41aaff, gold][index], 1)
    add(
      'switch' + index,
      'switch',
      139 + index * 7,
      50,
      ['Red', 'Blue', 'Gold'][index] + ' switch',
      prop.mesh(),
    )
  }
}

function placeCollectibles(site: Site) {
  const { add } = site
  for (let [index, [x, z]] of [
    [-56, 15],
    [-85, 46],
    [41, 85],
    [147, 43],
    [10, 34],
    [-12, 38],
    [9, 51],
    [-9, 49],
    [-51, 57],
    [61, 16],
    [-155, -22],
    [90, 42],
    [39, 134],
    [138, -29],
    [182, 92],
    [2, -302],
    [-22, -42],
    [30, 58],
    [-105, 123],
    [120, 87],
    [6, -323],
    [-3, 19],
    [31, -37],
    [-77, 75],
    [147, 18],
    // Append only. Mission targets and save slots refer to the original indices.
    [-44, 91],
    [7, 90],
    [57, 132],
    [-163, 130],
    [-141, 124],
    [-143, 145],
    [-149, 13],
    [-98, -29],
    [-26, -313],
  ].entries()) {
    const prop = new Geo()
    gift(prop, 0, 0, 0, 1.18, [red, 0x318dd4, 0xaa40b2, 0x22b46a][index % 4])
    add('gift' + index, 'gift', x, z, index === 3 ? 'Priority freight' : 'Present', prop.mesh())
  }
  for (let [index, [x, z]] of [
    [-134, -185],
    [-188, 66],
    [51, 102],
    [158, 37],
    [-46, 35],
    [-110, 109],
  ].entries()) {
    let prop = new Geo()
    prop.box(0, 1, 0, 0.55, 1, 0.49, gold, 1)
    prop.box(0.19, 0.56, 0, 0.85, 0.43, 0.51, gold, 1)
    prop.box(0, 1.55, 0, 0.62, 0.24, 0.57, snow, 1)
    add('sock' + index, 'sock', x, z, index === 5 ? 'Lost mittens' : 'Gold stocking', prop.mesh())
  }
  const cases = [
    [Weapon.ChimneyShotgun, -134, -181],
    [Weapon.RibbonRifle, 93, -16],
    [Weapon.CandyCaneCrossbow, 47, 100],
    [Weapon.OrnamentLauncher, 151, 36],
    [Weapon.CoalCannon, -175, 138],
    [Weapon.NorthStar, 84, -192],
  ]
  for (const [slot, x, z] of cases) {
    const prop = new Geo()
    const northStar = slot === Weapon.NorthStar
    prop.box(0, 0.28, 0, 1.36, 0.56, 0.8, 0x254656)
    prop.box(0, 0.56, 0, 1.38, 0.14, 0.82, northStar ? guns[slot].color : 0x70ffac, 1)
    if (northStar) {
      star(prop, 0, 0.96, 0, 0.31)
      for (const side of [-1, 1]) prop.box(side * 0.46, 0.32, 0, 0.09, 0.65, 0.84, gold, 0.7)
    }
    const mesh = prop.mesh()
    // Rest the hidden case on the slope instead of burying the uphill edge.
    if (northStar) {
      const slope = gradient(x, z)
      mesh.rotation.x = -Math.atan(slope.z)
      mesh.rotation.z = Math.atan(slope.x * cos(mesh.rotation.x))
    }
    add('gun' + slot, 'gun', x, z, northStar ? guns[slot].name : 'Weapon case', mesh)
  }
}

function finishVillage(site: Site) {
  const { geometry, halo, festive, shine } = site
  const decor: Mesh[][] = [],
    bulbs: Mesh[][] = []
  for (let index = 0; index < festive.length; index++)
    for (let row = 0; row < decorationLayers; row++)
      if (!festive[index][row].vertexCount) {
        festive[index][row].box(0, -10, 0, 1, 1, 1, 0)
        shine[index][row].glow(0, -10, 0, 0.01, 0)
      }
  for (let layers of festive) decor.push(layers.map((layer) => layer.mesh()))
  for (let layers of shine) bulbs.push(layers.map((layer) => layer.mesh('bloom', true)))
  geometry.mesh('village').freezeWorldMatrix()
  halo.mesh('light', true)
  return { decor, bulbs }
}

function buildVault() {
  const vault = Array.from({ length: 30 }, (_, index) => {
    const prop = new Geo()
    gift(prop, -9 + (index % 6) * 1.03, 118.12 + Math.floor(index / 6), -330.6, 0.97, lights[index % 6])
    return prop.mesh()
  })
  const trophies = Array.from({ length: ops.length }, (_, index) => {
    let prop = new Geo()
    star(prop, -7 + index, 122.55, -331.5, 0.44)
    return prop.mesh()
  })
  let extension = new Geo()
  extension.box(0, 120, -341, 14, 4, 0.5, 0x905049)
  for (let side of [-1, 1]) extension.box(side * 7, 120, -337, 0.4, 4, 9, wood)
  extension.box(0, 118, -337, 14, 0.2, 9, wood)
  extension.box(0, 122, -337, 15, 0.48, 10, snow)
  for (let index = -5; index <= 5; index++) gift(extension, index, 118, -340, 1)
  const annex = extension.mesh()
  return { vault, trophies, annex }
}

// Builders share one seeded stream. Their order fixes both the scenery and NPC positions.
export function build() {
  const site = createSite()
  const { things, walls, buildings } = site
  buildTerrain(site)
  buildSkyline(site)
  buildRoadsAndLake(site)
  const trunks = buildForest(site)
  plantVillageTrees(site)
  const vaultDoor = buildLodge(site)
  placeFacilities(site)
  buildVillage(site)
  buildSleighbucksCounter(site)
  const shutters = buildMarketAndLamps(site)
  const { topper, coal, starGlow } = buildSquare(site)
  const chairs = buildChairlift(site)
  const gate = buildTrails(site)
  placeMissionProps(site)
  placeCollectibles(site)
  const originalWallCount = walls.length
  const clock = buildDistricts(site)
  const districtWalls = walls.slice(originalWallCount)
  const { decor, bulbs } = finishVillage(site)
  const people = populate(site.random)
  const { vault, trophies, annex } = buildVault()
  return {
    things,
    walls,
    buildings,
    people,
    decor,
    bulbs,
    clock,
    districtWalls,
    shutters,
    chairs,
    topper,
    coal,
    starGlow,
    gate,
    trophies,
    vault,
    vaultDoor,
    annex,
    trunks,
  }
}
export type World = ReturnType<typeof build>

export function underRoof(world: World, point: Point) {
  if (abs(point.x) < lodge.halfWidth && point.z < lodge.roofEdgeZ && point.z > lodge.backZ) return true
  return world.buildings.some(
    (building) =>
      abs(point.x - building.x) < building.width / 2 && abs(point.z - building.z) < building.depth / 2,
  )
}
