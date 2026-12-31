import { clamp, type Save, surface } from './valley'

type LoopName = 'glide' | 'edge' | 'motor-idle' | 'motor-power'
type Clip = LoopName | 'boot' | 'land'
export type Cue = 'land' | 'jump' | 'fire' | 'impact' | 'step' | 'crash'
export type SoundCue = (event: Cue, force?: number) => void
type Loop = { source: AudioBufferSourceNode; gain: GainNode }

const cueMix: Record<Cue, { clip: Clip; rate: number; gain: number }> = {
  step: { clip: 'boot', rate: 0.76, gain: 0.49 },
  jump: { clip: 'boot', rate: 1.07, gain: 0.42 },
  fire: { clip: 'land', rate: 1.67, gain: 0.72 },
  impact: { clip: 'boot', rate: 1.18, gain: 0.4 },
  crash: { clip: 'land', rate: 0.69, gain: 1 },
  land: { clip: 'land', rate: 0.94, gain: 0.82 },
}
type EngineSound = { rev: number; load: number }
type Motion = {
  speed: number
  air: number
  grinding: boolean
  scrape: number
  fallen: number
  engine: EngineSound | null
  coastingEngine: (EngineSound & { gain: number }) | null
}
const pitchVariation = { minimum: 0.94, span: 0.12 }
const engineMix = {
  powerStart: 0.08,
  crossfadeWidth: 0.61,
  idle: { gain: 0.78, fade: 0.94, pitch: 0.93, pitchPerRev: 1.39 },
  power: { gain: 0.23, loadGain: 0.43, pitch: 0.48, pitchPerRev: 0.68 },
}
const snowMix = {
  fullSpeed: 27,
  motorGain: 0.63,
  sledPitch: 0.81,
  terrainPitch: { Ice: 1.21, Powder: 0.85, Road: 1, Groomed: 1 },
  glide: { gain: 0.85, scrapeLoss: 0.29, pitch: 0.66, pitchRange: 0.61 },
  edge: { scrapeGain: 0.95, iceGain: 0.26, gain: 0.04, pitch: 0.77, pitchRange: 0.42 },
}
const gainRampSeconds = 0.052
const pitchRampSeconds = 0.09

// Every channel plays a local recording. The contact and scrape loops have
// different lengths and crossfaded seams so they don't pulse in unison.
export function snowAudio() {
  let audioContext: AudioContext | undefined,
    master: GainNode,
    active = false
  const clips: Partial<Record<Clip, AudioBuffer>> = {}
  const loops: Partial<Record<LoopName, Loop>> = {}
  function loadClip(context: AudioContext, name: Clip) {
    fetch(import.meta.env.BASE_URL + 'audio/' + name + '.wav')
      .then((response) => response.arrayBuffer())
      .then((buffer) => context.decodeAudioData(buffer))
      .then((buffer) => {
        clips[name] = buffer
        if (name === 'boot' || name === 'land') return
        const source = context.createBufferSource(),
          gain = context.createGain()
        source.buffer = buffer
        source.loop = true
        gain.gain.value = 0
        source.connect(gain).connect(master)
        source.start()
        loops[name] = { source, gain }
      })
      .catch((error) => console.warn('Could not load sound', name, error))
  }
  function start(volume: number) {
    active = true
    if (!window.AudioContext) return
    if (!audioContext) {
      const context = (audioContext = new AudioContext())
      master = context.createGain()
      master.connect(context.destination)
      for (const name of ['glide', 'edge', 'boot', 'land', 'motor-idle', 'motor-power'] as const)
        loadClip(context, name)
    }
    master.gain.value = volume / 100
    if (audioContext.state !== 'running') void audioContext.resume()
  }
  const cue: SoundCue = (event, strength = 1) => {
    if (!audioContext || !active) return
    const { clip, rate, gain: level } = cueMix[event]
    const buffer = clips[clip]
    if (!buffer) return
    const source = audioContext.createBufferSource(),
      gain = audioContext.createGain()
    source.buffer = buffer
    source.playbackRate.value = rate * (pitchVariation.minimum + Math.random() * pitchVariation.span)
    gain.gain.value = level * clamp(strength)
    source.connect(gain).connect(master)
    source.start()
  }
  function set(name: LoopName, level: number, rate: number) {
    const channel = loops[name]
    if (!audioContext || !channel) return
    channel.gain.gain.setTargetAtTime(level, audioContext.currentTime, gainRampSeconds)
    channel.source.playbackRate.setTargetAtTime(rate, audioContext.currentTime, pitchRampSeconds)
  }
  function mixEngine(engine: (EngineSound & { gain?: number }) | null) {
    // Blend the two recorded states continuously. Revs follow the clutch
    // and throttle even if the track is coasting, slipping, or off the snow.
    const { idle, power, powerStart, crossfadeWidth } = engineMix
    const rev = engine?.rev ?? 0
    const gain = engine?.gain ?? 1
    const underPower = clamp((rev - powerStart) / crossfadeWidth)
    set(
      'motor-idle',
      engine ? gain * idle.gain * (1 - idle.fade * underPower) : 0,
      idle.pitch + rev * idle.pitchPerRev,
    )
    set(
      'motor-power',
      engine ? gain * underPower * (power.gain + power.loadGain * engine.load) : 0,
      power.pitch + power.pitchPerRev * rev,
    )
  }

  function mixSnow(state: Save, motion: Motion) {
    const { engine, scrape } = motion
    const { glide, edge } = snowMix
    if (motion.grinding) {
      const speed = clamp(motion.speed / snowMix.fullSpeed)
      set('glide', 0, 1)
      set('edge', 0.75 * Math.sqrt(speed), 1.55 + speed)
      return
    }
    const moving =
      (engine || state.mode === 'Skis' || state.mode === 'Sled') && !motion.air && motion.fallen <= 0

    const speed = moving ? clamp(motion.speed / snowMix.fullSpeed) : 0
    const base = Math.sqrt(speed) * (engine ? snowMix.motorGain : 1)
    const terrain = surface(state.x, state.z)
    const pitch = (state.mode === 'Sled' ? snowMix.sledPitch : 1) * snowMix.terrainPitch[terrain]
    set(
      'glide',
      base * (glide.gain - glide.scrapeLoss * scrape),
      (glide.pitch + speed * glide.pitchRange) * pitch,
    )
    set(
      'edge',
      base * (scrape * edge.scrapeGain + (terrain === 'Ice' ? edge.iceGain : edge.gain)),
      (edge.pitch + speed * edge.pitchRange) * pitch,
    )
  }

  function update(state: Save, motion: Motion) {
    if (!audioContext || !active) return
    mixEngine(motion.engine ?? motion.coastingEngine)
    mixSnow(state, motion)
  }
  function pause() {
    active = false
    if (!audioContext) return
    for (const channel of Object.values(loops)) channel.gain.gain.value = 0
    master.gain.value = 0
    void audioContext.suspend()
  }
  return { start, cue, update, pause }
}
