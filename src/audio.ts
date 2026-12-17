import type { Environment } from './environment'

/**
 * Synthesized room sound: rain hiss and thunder. The AudioContext is created only
 * after a user gesture and never while muted, so nothing plays uninvited.
 */
export function createAudio() {
  let ctx: AudioContext | undefined, rain: GainNode | undefined, noise: AudioBuffer | undefined
  let muted = false, active = true, wanted = false, thunderSeen = -1

  function start() {
    if (ctx || muted || !active || !wanted) return
    ctx = new AudioContext()
    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
    const data = noise.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    const source = ctx.createBufferSource()
    source.buffer = noise; source.loop = true
    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'; filter.frequency.value = 1400
    rain = ctx.createGain(); rain.gain.value = 0
    source.connect(filter).connect(rain).connect(ctx.destination)
    source.start()
  }
  // Any user gesture unlocks audio (browsers require one).
  const unlock = () => { wanted = true; start() }
  for (const type of ['pointerdown', 'keydown']) window.addEventListener(type, unlock, { capture: true })

  function rumble() {
    if (!ctx || !noise) return
    const source = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), gain = ctx.createGain()
    source.buffer = noise
    filter.type = 'lowpass'; filter.frequency.value = 160
    const at = ctx.currentTime + .3
    gain.gain.setValueAtTime(0, ctx.currentTime)
    gain.gain.linearRampToValueAtTime(.9, at + .08)
    gain.gain.exponentialRampToValueAtTime(.001, at + 2.4)
    source.connect(filter).connect(gain).connect(ctx.destination)
    source.start(ctx.currentTime, 0, 2.6)
  }

  // Sound runs only while unmuted and the café is running (not paused, not in the viewer).
  function sync() {
    if (muted || !active) void ctx?.suspend()
    else if (ctx) void ctx.resume()
    else start()
  }

  return {
    setMuted(value: boolean) { muted = value; sync() },
    setActive(value: boolean) { active = value; sync() },
    update(env: Environment) {
      if (thunderSeen < 0) thunderSeen = env.thunder
      if (!ctx || muted || !active) { thunderSeen = env.thunder; return }
      const level = env.weather === 'stormy' ? .4 : env.weather === 'rainy' ? .25 : 0
      rain!.gain.setTargetAtTime(level, ctx.currentTime, .5)
      if (env.thunder !== thunderSeen) { thunderSeen = env.thunder; rumble() }
    },
    state(): 'none' | AudioContextState { return ctx ? ctx.state : 'none' },
  }
}
