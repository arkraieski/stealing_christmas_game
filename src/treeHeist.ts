import { Mission, dist, pt, type Job, type Save } from './valley'
import type { Goal } from './objectives'

export const townHouseDepth = 13
export const cottage = { x: -94, z: 24 }
export const doorstep = { x: cottage.x, z: cottage.z - townHouseDepth / 2 }
export const livingRoomTree = { x: cottage.x + 2, z: cottage.z + 2 }
export const lodgeTree = { x: 5, z: -321 }
export const treeStage = { inside: 0, carryingOut: 1, loading: 2, driving: 3, delivered: 4 }
export const treeRules = {
  reach: 3,
  carrySpeed: 0.72,
  cargoWeightInGifts: 3,
  alarmTier: 3,
  backupTier: 4,
  loadingSeconds: 12,
  parkSpeed: 2,
  dropRadius: 8,
}

export function carryingTree(job: Job | null) {
  return (
    job?.id === Mission.HomeForTheHolidays &&
    (job.step === treeStage.carryingOut || (job.step === treeStage.loading && !job.looseTree))
  )
}

export function treeGoal(state: Save, job: Job): Goal & { instruction: string } {
  if (job.step === treeStage.inside) {
    const indoors = Math.max(Math.abs(state.x - cottage.x), Math.abs(state.z - cottage.z)) < townHouseDepth / 2
    return {
      ...(indoors ? livingRoomTree : doorstep),
      id: 'fir',
      label: indoors ? 'Fir' : 'House',
      instruction: 'Steal the tree in Holly Heights',
    }
  }
  if (job.step === treeStage.carryingOut)
    return {
      x: doorstep.x,
      z: doorstep.z - 2,
      id: 'doorstep',
      label: 'Exit',
      instruction: 'Carry the tree outside',
    }
  if (job.looseTree)
    return {
      ...job.looseTree,
      id: 'fallenFir',
      label: 'Tree',
      instruction: state.ride < 0 ? 'Recover the fallen tree' : 'Dismount to recover the tree',
    }
  if (job.step === treeStage.loading) {
    const nearest = state.cars.reduce((best, ride) =>
      dist(state, ride) < dist(state, best) ? ride : best,
    )
    return {
      x: nearest.x,
      z: nearest.z,
      id: 'rack',
      label: 'Ride',
      instruction: 'Strap the tree to a snowmobile',
    }
  }
  if (job.treeRide !== undefined && state.ride !== job.treeRide) {
    const { x, z } = state.cars[job.treeRide]
    return { x, z, id: 'loadedRide', label: 'Tree', instruction: 'Return to the loaded snowmobile' }
  }
  return { ...pt('garage'), id: 'treeDelivery', label: 'Lodge', instruction: 'Park at the lodge garage' }
}
