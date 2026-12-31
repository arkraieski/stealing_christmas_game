import type { Game } from './game'
import {
  Upgrade,
  pt,
  sin,
  positions,
  parkOrange,
  run,
  rows,
  cols,
  chairlift,
  mirrorLake,
  districtBorders,
  clamp,
  valleyLimits,
} from './valley'

const parkColor = '#' + parkOrange.toString(16)
const atlas = {
  centerZ: -76,
  width: 500,
  height: 600,
  minZoom: 1,
  maxZoom: 4,
  zoomRate: 0.003,
  radarWidth: 150,
}
const initialView = () => ({ x: 0, z: atlas.centerZ, zoom: atlas.minZoom })

export function map(canvas: HTMLCanvasElement, game: Game, mini = false, view = initialView()) {
  const player = game.state,
    context = canvas.getContext('2d')!,
    width = canvas.width,
    height = canvas.height,
    scale = mini ? width / atlas.radarWidth : (width / atlas.width) * view.zoom
  context.save()
  context.clearRect(0, 0, width, height)
  context.fillStyle = '#102438'
  context.fillRect(0, 0, width, height)
  context.translate(width / 2, height / 2)
  context.scale(scale, -scale)
  if (mini) context.rotate(player.yaw)
  context.translate(mini ? -player.x : -view.x, mini ? -player.z : -view.z)
  function line(points: number[][], color: string, size: number) {
    context.beginPath()
    for (let [x, z] of points) context.lineTo(x, z)
    context.strokeStyle = color
    context.lineWidth = size
    context.stroke()
  }
  function dot(x: number, z: number, radius: number, color: string) {
    context.beginPath()
    context.arc(x, z, radius, 0, 7)
    context.fillStyle = color
    context.fill()
  }
  function text(x: number, z: number, str: string, color = '#edfaff', size = 8) {
    context.save()
    context.translate(x, z)
    context.scale(1, -1)
    context.font = 'bold ' + (size * 1.32) / Math.sqrt(view.zoom) + 'px Barlow'
    context.textAlign = 'center'
    context.strokeStyle = '#081826'
    context.lineWidth = 2.8
    context.strokeText(str, 0, 0)
    context.fillStyle = color
    context.fillText(str, 0, 0)
    context.restore()
  }

  drawLandscape()
  drawDistricts()
  drawMarkers()
  drawPatrols()
  if (!mini) drawLandmarks()
  drawNavigation()
  context.restore()

  function drawLandscape() {
    context.fillStyle = '#1f3e53'
    context.fillRect(-225, -350, 450, 296)
    for (let contour = -350; contour < -56; contour += 14)
      line(
        Array.from({ length: 51 }, (_, sample) => [
          sample * 10 - 250,
          contour + 8 * sin(sample * 0.49 + contour * 0.02),
        ]),
        '#33546d',
        0.68,
      )
    for (let trunk of game.world.trunks) dot(trunk.x, trunk.z, 2.7, '#1b3644')
    for (let z of rows)
      line(
        [
          [-177, z],
          [178, z],
        ],
        '#5b7185',
        9,
      )
    for (let x of cols)
      line(
        [
          [x, rows[0]],
          [x, rows[rows.length - 1]],
        ],
        '#5b7185',
        9,
      )
    for (let runIndex = 0; runIndex < 4; runIndex++)
      line(
        Array.from({ length: 128 }, (_, sample) => [run(runIndex, -46 - 2 * sample), -46 - 2 * sample]),
        ['#6beaa9', parkColor, '#aeb6c9', '#bf91ef'][runIndex],
        3,
      )
    line(
      [
        [chairlift.centerX, chairlift.topZ],
        [chairlift.centerX, chairlift.baseZ],
      ],
      '#ffe9b2',
      1.8,
    )
    context.beginPath()
    context.ellipse(mirrorLake.x, mirrorLake.z, mirrorLake.radiusX, mirrorLake.radiusZ, 0, 0, 7)
    context.fillStyle = '#378bbb'
    context.fill()
    for (let building of game.world.buildings) {
      context.fillStyle = '#91a8ac'
      context.fillRect(
        building.x - building.width / 2,
        building.z - building.depth / 2,
        building.width,
        building.depth,
      )
    }
  }

  function drawDistricts() {
    context.setLineDash([4, 3])
    for (let path of [
      [
        [-220, districtBorders.summit],
        [220, districtBorders.summit],
      ],
      [
        [districtBorders.west, districtBorders.summit],
        [districtBorders.west, 190],
      ],
      [
        [districtBorders.east, districtBorders.summit],
        [districtBorders.east, 190],
      ],
      [
        [-220, 81],
        [districtBorders.east, 81],
      ],
    ])
      line(path, '#bdd7d68c', 0.75)
    context.setLineDash([])
  }

  function drawMarkers() {
    for (let item of game.world.things)
      if (item.mesh?.isEnabled() && (item.kind === 'gift' || game.hasUpgrade(Upgrade.Radar)))
        dot(item.x, item.z, mini ? 1.7 : 2.3, item.kind === 'gift' ? '#ef5473' : '#f6b465')
    const locker = pt('locker')
    if (!mini || game.status.trackedFacility === 'locker') {
      dot(locker.x, locker.z, mini ? 3.7 : 4.4, '#0c2430')
      dot(locker.x, locker.z, mini ? 2.5 : 3, '#66ffe0')
      if (!mini) text(locker.x - 52, locker.z, 'Armory', '#66ffe0', 8)
    }
    const cafe = pt('sleighbucks')
    const plus = mini ? 2.5 : 3
    dot(cafe.x, cafe.z, plus + 1.5, '#075541')
    line(
      [
        [cafe.x - plus, cafe.z],
        [cafe.x + plus, cafe.z],
      ],
      '#fff4d0',
      2,
    )
    line(
      [
        [cafe.x, cafe.z - plus],
        [cafe.x, cafe.z + plus],
      ],
      '#fff4d0',
      2,
    )
    if (!mini) text(cafe.x, cafe.z - 9, 'Sleighbucks', '#89ffe1', 8)
    const dog = game.jax.pos
    dot(dog.x, dog.z, mini ? 2.25 : 3.8, '#0e2733')
    dot(dog.x, dog.z, mini ? 1.55 : 2.7, '#65fed2')
    if (!mini) text(dog.x, dog.z + 5, 'Jax', '#65fed2', 6)
    for (let vehicle of player.cars) dot(vehicle.x, vehicle.z, mini ? 2 : 3, '#64e4ff')
  }

  function drawPatrols() {
    const wanted = game.status.wanted
    if (player.search && !wanted.spotted && wanted.tier >= 1) {
      const { x, z } = player.search
      dot(x, z, wanted.radius, '#ffb94b38')
      context.strokeStyle = '#ffca69'
      context.lineWidth = mini ? 1.25 : 0.85
      context.setLineDash([3, 2])
      context.stroke()
      context.setLineDash([])
      line(
        [
          [x - 2, z - 2],
          [x + 2, z + 2],
        ],
        '#ffd481',
        1.5,
      )
      line(
        [
          [x - 2, z + 2],
          [x + 2, z - 2],
        ],
        '#ffd481',
        1.5,
      )
    }
    if (game.hasUpgrade(Upgrade.Radar) || wanted.tier >= 1)
      for (const officer of game.world.people) {
        if (officer.kind !== 'Patrol' || !officer.mesh.isEnabled()) continue
        const sees = game.patrols.watching.has(officer)
        const color = sees ? '#ff3c56' : wanted.tier ? '#ffc356' : '#ec7892'
        const direction = Math.PI / 2 - officer.mesh.rotation.y
        if (mini && wanted.tier) {
          context.beginPath()
          context.moveTo(officer.x, officer.z)
          context.arc(officer.x, officer.z, 14, direction - 0.78, direction + 0.78)
          context.closePath()
          context.fillStyle = color + '55'
          context.fill()
        }
        if (game.patrols.mountOf(officer)) dot(officer.x, officer.z, mini ? 4 : 5, '#79ddff')
        dot(officer.x, officer.z, mini ? 3.05 : 3.7, '#0c172b')
        dot(officer.x, officer.z, mini ? 2.1 : 2.65, color)
      }
  }

  function drawLandmarks() {
    for (let id of [
      'hq',
      'lift',
      'market',
      'mall',
      'tree',
      'station',
      'ice',
      'toys',
      'homes',
      'auto',
      'sled',
      'cache',
    ]) {
      let [x, z, name] = positions[id]
      text(
        x,
        z + (id === 'market' ? -23 : id === 'tree' ? 4 : id === 'ice' ? 12 : id === 'homes' ? 16 : 0),
        name,
        id === 'hq' ? '#bfff50' : '#fff',
        9,
      )
    }
    for (let [x, str] of [
      [0, 'Easy'],
      [56, 'Expert'],
      [-111, 'Ghost'],
    ] as const)
      text(x, -152, str, '#ccdeff')

    const size = 1 / Math.sqrt(view.zoom)
    context.save()
    context.translate(run(1, -175), -175)
    context.scale(size, -size)
    context.beginPath()
    context.ellipse(0, 0, 18, 9, 0, 0, 2 * Math.PI)
    context.fillStyle = parkColor
    context.fill()
    context.strokeStyle = '#081826'
    context.lineWidth = 1.5
    context.stroke()
    context.font = 'bold 10px Barlow'
    context.textAlign = 'center'
    context.fillStyle = '#081826'
    context.fillText('Park', 0, 3.5)
    context.restore()
  }

  function drawNavigation() {
    for (let goal of game.goals()) {
      dot(goal.x, goal.z, mini ? 3.4 : 5.5, '#ffd047')
      dot(goal.x, goal.z, 1.6, '#011725')
    }
    context.translate(player.x, player.z)
    context.rotate(
      player.mode === 'Skis' || player.mode === 'Sled' || player.mode === 'Drive'
        ? -game.status.heading
        : -player.yaw,
    )
    context.beginPath()
    let arrowSize = mini ? 4 : 7
    context.moveTo(0, arrowSize * 1.5)
    context.lineTo(-arrowSize, -arrowSize)
    context.lineTo(0, -arrowSize * 0.6)
    context.lineTo(arrowSize, -arrowSize)
    context.closePath()
    context.lineWidth = 1.5
    context.strokeStyle = '#000'
    context.stroke()
    context.fillStyle = '#c2ff46'
    context.fill()
  }
}

// Keep the point under the pointer fixed as the atlas zooms.
export function attachAtlas(canvas: HTMLCanvasElement, game: Game, toast: (message: string) => void) {
  const view = initialView()
  const state = game.state
  const draw = () => map(canvas, game, false, view)
  const cursor = (event: MouseEvent) => {
    let bounds = canvas.getBoundingClientRect()
    return {
      x: view.x + (((event.clientX - bounds.left) / bounds.width - 0.5) * atlas.width) / view.zoom,
      z: view.z + ((0.5 - (event.clientY - bounds.top) / bounds.height) * atlas.height) / view.zoom,
    }
  }
  draw()
  canvas.onwheel = (event) => {
    event.preventDefault()
    let beforeZoom = cursor(event)
    view.zoom = clamp(view.zoom * Math.exp(-event.deltaY * atlas.zoomRate), atlas.minZoom, atlas.maxZoom)
    let afterZoom = cursor(event)
    const limit = 1 - 1 / view.zoom
    view.x = clamp(
      view.x + beforeZoom.x - afterZoom.x,
      (-atlas.width / 2) * limit,
      (atlas.width / 2) * limit,
    )
    view.z = clamp(
      view.z + beforeZoom.z - afterZoom.z,
      atlas.centerZ - (atlas.height / 2) * limit,
      atlas.centerZ + (atlas.height / 2) * limit,
    )
    draw()
  }
  canvas.onclick = (event) => {
    let point = cursor(event)
    state.waypoint = {
      x: clamp(point.x, -212, 212),
      z: clamp(point.z, valleyLimits.north, valleyLimits.south - 1),
    }
    draw()
    toast(state.job ? 'Pin saved · Visible after job completion' : 'Waypoint set')
  }
}
