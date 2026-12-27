import type { Wall } from './world'
import { abs, ground, run, Upgrade, valleyLimits, lodge } from './valley'

const collisionGrid = { cellSize: 12, rowStride: 128, padding: 1.1 }

const ghostGate = { run: 3, z: -251, halfWidth: 6, halfDepth: 0.21 }
const vault = {
  doorHalfWidth: 2,
  doorHalfDepth: 0.25,
  centerZ: -337,
  halfDepth: 5,
  outerWidth: 8,
  innerWidth: 6.5,
  backZ: -340,
}

export function createCollisionMap(walls: Wall[], hasUpgrade: (upgrade: number) => boolean) {
  // Static obstacles overlap a small set of 12 m cells. Pad each cell by
  // the maximum vehicle radius to keep collision queries local at ski speeds.
  const cells = new Map<number, typeof walls>()
  const cell = (coordinate: number) => Math.floor(coordinate / collisionGrid.cellSize)
  const cellId = (x: number, z: number) => x + z * collisionGrid.rowStride
  for (const wall of walls) {
    for (
      let x = cell(wall.x - wall.halfWidth - collisionGrid.padding);
      x <= cell(wall.x + wall.halfWidth + collisionGrid.padding);
      x++
    )
      for (
        let z = cell(wall.z - wall.halfDepth - collisionGrid.padding);
        z <= cell(wall.z + wall.halfDepth + collisionGrid.padding);
        z++
      ) {
        const key = cellId(x, z)
        if (!cells.has(key)) cells.set(key, [])
        cells.get(key)!.push(wall)
      }
  }

  function hitsWall(x: number, z: number, radius: number, height: number) {
    const nearby = cells.get(cellId(cell(x), cell(z)))
    if (!nearby) return false
    for (const wall of nearby)
      if (
        abs(x - wall.x) < wall.halfWidth + radius &&
        abs(z - wall.z) < wall.halfDepth + radius &&
        height < wall.topY
      )
        return true
    return false
  }

  function blocked(x: number, z: number, radius: number, height: number) {
    if (abs(x) > valleyLimits.halfWidth || z > valleyLimits.south || z < valleyLimits.north) return true
    if (
      !hasUpgrade(Upgrade.GhostRun) &&
      abs(x - run(ghostGate.run, ghostGate.z)) < ghostGate.halfWidth &&
      abs(z - ghostGate.z) < radius + ghostGate.halfDepth
    )
      return true
    if (!hasUpgrade(Upgrade.VaultAnnex)) {
      if (abs(x) < vault.doorHalfWidth && abs(z - lodge.backZ) < radius + vault.doorHalfDepth)
        return true
    } else if (
      abs(z - vault.centerZ) < vault.halfDepth &&
      abs(x) < vault.outerWidth &&
      (abs(x) > vault.innerWidth || z < vault.backZ)
    )
      return true
    return hitsWall(x, z, radius, height)
  }
  // Shots test static scenery and terrain. Upgrade barriers only block travel.
  function intersects(point: { x: number; y: number; z: number }) {
    return point.y < ground(point.x, point.z) || hitsWall(point.x, point.z, 0, point.y)
  }
  return { blocked, intersects }
}
