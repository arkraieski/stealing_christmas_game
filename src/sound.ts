import { clamp, type Save, surface } from './valley'

type LoopName = 'glide' | 'edge' | 'motor-idle' | 'motor-power'
type Clip = LoopName | 'boot' | 'land'
export type Cue = 'land' | 'jump' | 'fire' | 'impact' | 'step' | 'crash'
export type SoundCue = (event: Cue, force?: number) => void
type Loop = { source: AudioBufferSourceNode; gain: GainNode }

// Every channel plays a local recording. The contact and scrape loops have
// different lengths and crossfaded seams so they don't pulse in unison.
export function snowAudio() {
  let ctx: AudioContext | undefined,
    master: GainNode,
    active = false
  const clips: Partial<Record<Clip, AudioBuffer>> = {}
  const loops: Partial<Record<Clip, Loop>> = {}
  function start(volume: number) {
    active = true
    if (!window.AudioContext) return
    if (!ctx) {
      const context = (ctx = new AudioContext())
      master = context.createGain()
      master.connect(context.destination)
      for (const name of ['glide', 'edge', 'boot', 'land', 'motor-idle', 'motor-power'] as const) {
        fetch('/audio/' + name + '.wav')
          .then((res) => res.arrayBuffer())
          .then((buf) => context.decodeAudioData(buf))
          .then((buf) => {
            clips[name] = buf
            if (name === 'boot' || name === 'land') return
            const source = context.createBufferSource(),
              gain = context.createGain()
            source.buffer = buf
            source.loop = true
            gain.gain.value = 0
            source.connect(gain).connect(master)
            source.start()
            loops[name] = { source, gain }
          })
          .catch((err) => console.warn('Could not load sound', name, err))
      }
    }
    master.gain.value = volume / 100
    if (ctx.state !== 'running') void ctx.resume()
  }
  const cue: SoundCue = (event, strength = 1) => {
    if (!ctx || !active) return
    const [name, rate, level]: [Clip, number, number] =
      event === 'step'
        ? ['boot', 0.76, 0.49]
        : event === 'jump'
          ? ['boot', 1.07, 0.42]
          : event === 'fire'
            ? ['land', 1.67, 0.72]
            : event === 'impact'
              ? ['boot', 1.18, 0.4]
              : event === 'crash'
                ? ['land', 0.69, 1]
                : ['land', 0.94, 0.82]
    const buf = clips[name]
    if (!buf) return
    const source = ctx.createBufferSource(),
      gain = ctx.createGain()
    source.buffer = buf
    source.playbackRate.value = rate * (0.94 + Math.random() * 0.12)
    gain.gain.value = level * clamp(strength)
    source.connect(gain).connect(master)
    source.start()
  }
  function set(name: LoopName, level: number, rate: number) {
    const channel = loops[name]
    if (!ctx || !channel) return
    channel.gain.gain.setTargetAtTime(level, ctx.currentTime, 0.052)
    channel.source.playbackRate.setTargetAtTime(rate, ctx.currentTime, 0.09)
  }
  function update(
    s: Save,
    t: {
      speed: number
      air: number
      scrape: number
      fallen: number
      engine: { rev: number; load: number } | null
    },
  ) {
    if (!ctx || !active) return
    // Blend the two recorded states continuously. Revs follow the clutch
    // and throttle even if the track is coasting, slipping, or off the snow.
    const engine = t.engine
    const rev = engine?.rev ?? 0
    const underPower = clamp((rev - 0.08) / 0.61)
    set('motor-idle', engine ? 0.78 * (1 - 0.94 * underPower) : 0, 0.93 + rev * 1.39)
    set('motor-power', engine ? underPower * (0.23 + 0.43 * engine.load) : 0, 0.48 + 0.68 * rev)
    const moving = (engine || s.mode === 'Skis' || s.mode === 'Sled') && !t.air && t.fallen <= 0
    const speed = moving ? clamp(t.speed / 27) : 0
    const base = Math.sqrt(speed) * (engine ? 0.63 : 1),
      terrain = surface(s.x, s.z)
    const rate =
      (s.mode === 'Sled' ? 0.81 : 1) * (terrain === 'Ice' ? 1.21 : terrain === 'Powder' ? 0.85 : 1)
    set('glide', base * (0.85 - 0.29 * t.scrape), (0.66 + speed * 0.61) * rate)
    set(
      'edge',
      base * (t.scrape * 0.95 + (terrain === 'Ice' ? 0.26 : 0.04)),
      (0.77 + speed * 0.42) * rate,
    )
  }
  function pause() {
    active = false
    if (!ctx) return
    for (const channel of Object.values(loops)) channel.gain.gain.value = 0
    master.gain.value = 0
    void ctx.suspend()
  }
  return { start, cue, update, pause }
}
