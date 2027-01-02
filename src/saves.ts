import { defaults, fresh, Mission, skiCourses, type Options, type Save } from './valley'

// Change this prefix only for incompatible progress formats. Preferences are independent.
const progressPrefix = 'frostfall-v2:'
export const saveSlots = { auto: progressPrefix + 'auto', manual: progressPrefix + 'manual' }
export type SaveSlot = keyof typeof saveSlots
export const settingsKey = 'frost-options'

function progressOnly({ settings: _settings, ...progress }: Save) {
  return progress
}

export function writeProgress(state: Save, slot: SaveSlot = 'auto') {
  localStorage.setItem(saveSlots[slot], JSON.stringify(progressOnly(state)))
}

export function read(slot: SaveSlot = 'auto') {
  try {
    const raw = localStorage.getItem(saveSlots[slot])
    if (!raw) return null
    const progress = JSON.parse(raw)
    if (typeof progress?.elapsed !== 'number') return null
    // The original rings and the later arches used different lines and deadlines.
    if (!progress.archRaceTimes) {
      const archive = progress.originalRaceTimes ? 'archRaceTimes' : 'originalRaceTimes'
      progress[archive] = {}
      for (const id of Object.keys(skiCourses)) {
        if (progress.best?.[id] !== undefined) {
          progress[archive][id] = progress.best[id]
          delete progress.best[id]
        }
        if (progress.job?.id === Number(id)) progress.job = null
      }
    }
    // The nine-gate Dash used different timing lines. Only retire that race.
    if (progress.nineGateDashTime === undefined) {
      const id = Mission.DownhillDash
      progress.nineGateDashTime = progress.best?.[id] ?? null
      if (progress.best) delete progress.best[id]
      if (progress.job?.id === id) progress.job = null
    }
    return progressOnly({ ...fresh(), ...progress })
  } catch {
    return null
  }
}

export function readSettings(): Options {
  const options = structuredClone(defaults)
  try {
    const saved = JSON.parse(localStorage.getItem(settingsKey) ?? 'null')
    if (!saved) return options
    for (const action of Object.keys(options.keys)) {
      if (typeof saved.keys?.[action] === 'string') options.keys[action] = saved.keys[action]
    }
    return { ...options, ...saved, keys: options.keys }
  } catch {
    return options
  }
}
