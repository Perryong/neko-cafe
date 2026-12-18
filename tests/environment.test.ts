import { expect, test } from 'vitest'
import { createEnvironment } from '../src/environment'
import { createSimulation } from '../src/simulation'
import { HIDE_SPOT, WINDOW_SPOT, distance } from '../src/layout'

const run = (env: ReturnType<typeof createEnvironment>, seconds: number) => { for (let i = 0; i < seconds * 10; i++) env.step(.1) }

test('accelerated day wraps and manual holds', () => {
  const fast = createEnvironment(1, { time: 'accelerated', hour: 23 })
  run(fast, 30)
  expect(fast.hour).toBeCloseTo(1, 1)
  const fixed = createEnvironment(1, { time: 'manual', hour: 9 })
  run(fixed, 60)
  expect(fixed.hour).toBe(9)
})

test('local time follows the clock', () => {
  const env = createEnvironment(1, { time: 'local' }, () => new Date(2026, 11, 17, 21, 30))
  env.step(.1)
  expect(env.hour).toBe(21.5)
})

test('daylight and sun patch by weather', () => {
  const env = createEnvironment(1, { time: 'manual', hour: 12, weather: 'clear' })
  expect(env.daylight()).toBe(1)
  expect(env.sunPatch()).toBeDefined()
  env.weather = 'rainy'
  expect(env.sunPatch()).toBeUndefined()
  env.hour = 23
  expect(env.daylight()).toBe(0)
})

test('storms strike, other weather does not', () => {
  const storm = createEnvironment(2, { time: 'manual', hour: 12, weather: 'stormy' })
  run(storm, 120)
  expect(storm.thunder).toBeGreaterThanOrEqual(3)
  const clear = createEnvironment(2, { time: 'manual', hour: 12, weather: 'clear' })
  run(clear, 120)
  expect(clear.thunder).toBe(0)
})

type Sim = ReturnType<typeof createSimulation>
function watch(sim: Sim, seconds: number, seen: (s: Sim) => boolean) {
  for (let i = 0; i < seconds * 10; i++) { sim.step(.1); if (seen(sim)) return true }
  return false
}

test('clear noon draws sunbathers', () => {
  const sim = createSimulation(3, 5, { time: 'manual', hour: 12, weather: 'clear' })
  const patch = sim.env.sunPatch()!
  expect(watch(sim, 180, s => s.cats.some(c => c.activity === 'sunbathing' && distance(c, patch) <= patch.radius))).toBe(true)
})

test('rain draws window watchers', () => {
  const sim = createSimulation(3, 5, { time: 'manual', hour: 12, weather: 'rainy' })
  expect(watch(sim, 180, s => s.cats.some(c => c.activity === 'watching' && distance(c, WINDOW_SPOT) <= .6))).toBe(true)
})

test('thunder sends cats into hiding', () => {
  const sim = createSimulation(3, 5, { time: 'manual', hour: 12, weather: 'stormy' })
  for (let i = 0; i < 20; i++) sim.step(.1)
  sim.env.strike()
  expect(watch(sim, 3, s => s.cats.some(c => c.activity === 'hiding' || (c.activity === 'running' && distance(c, HIDE_SPOT) < 6)))).toBe(true)
  expect(watch(sim, 15, s => s.cats.some(c => c.activity === 'hiding' && distance(c, HIDE_SPOT) <= .6))).toBe(true)
})

test('lights out brings zoomies', () => {
  const zoomies = (lights: boolean) => {
    const sim = createSimulation(8, 5, { time: 'manual', hour: 23, weather: 'clear', lights })
    for (const c of sim.cats) c.resident.needs.curiosity = .8
    return watch(sim, 180, s => s.cats.some(c => c.activity === 'running'))
  }
  expect(zoomies(false)).toBe(true)
  expect(zoomies(true)).toBe(false)
})

test('environment changes release weather behaviors', () => {
  const sim = createSimulation(3, 5, { time: 'manual', hour: 12, weather: 'clear' })
  expect(watch(sim, 180, s => s.cats.some(c => c.activity === 'sunbathing'))).toBe(true)
  const basker = sim.cats.find(c => c.activity === 'sunbathing')!
  sim.env.weather = 'rainy'
  sim.step(.1)
  expect(basker.activity).not.toBe('sunbathing')
  expect(watch(sim, 180, s => s.cats.some(c => c.activity === 'watching'))).toBe(true)
  const watcher = sim.cats.find(c => c.activity === 'watching')!
  sim.env.weather = 'clear'
  sim.step(.1)
  expect(watcher.activity).not.toBe('watching')
})

test('thunder leaves a just-commanded cat alone', () => {
  const sim = createSimulation(3, 5, { time: 'manual', hour: 12, weather: 'stormy' })
  for (const c of sim.cats) c.resident.temperament.social = 0
  for (let i = 0; i < 20; i++) sim.step(.1)
  const cat = sim.cats[0], goal = { x: cat.x + 1.2, z: cat.z }
  expect(sim.command(cat.id, 'move', goal)).toBe(true)
  sim.step(.5)
  for (let i = 0; i < 6; i++) { sim.env.strike(); sim.step(.1) }
  let hid = false, closest = Infinity
  for (let i = 0; i < 60; i++) {
    sim.step(.1)
    if (cat.activity === 'hiding' || cat.activity === 'running') hid = true
    closest = Math.min(closest, distance(cat, goal))
  }
  expect(hid).toBe(false)
  expect(closest).toBeLessThan(.6)
  // Once the command is old news, thunder can move the cat again.
  for (let i = 0; i < 60; i++) sim.step(.1)
  for (let i = 0; i < 6; i++) { sim.env.strike(); sim.step(.1) }
  expect(watch(sim, 15, () => cat.activity === 'hiding')).toBe(true)
})

test('thunder leaves a boxed cat in the box', () => {
  // Same need cycling as the room-objects test, which reliably sends a cat to the box.
  const sim = createSimulation(6, 5)
  let found = false
  for (let i = 0; i < 6000 && !found; i++) {
    if (i % 600 === 0) sim.cats.forEach((c, k) => Object.assign(c.resident.needs,
      { hunger: (k * .21 + i / 6000) % 1, fatigue: (k * .37 + .3) % 1, curiosity: (k * .53 + .5) % 1 }))
    sim.step(.1)
    found = sim.cats.some(c => c.activity === 'boxed')
  }
  expect(found).toBe(true)
  for (const c of sim.cats) c.resident.temperament.social = 0
  const boxed = sim.cats.find(c => c.activity === 'boxed')!, at = { x: boxed.x, z: boxed.z }
  sim.env.weather = 'stormy'
  for (let i = 0; i < 6; i++) { sim.env.strike(); sim.step(.05) }
  expect(boxed.activity).toBe('boxed')
  expect(distance(boxed, at)).toBeLessThan(.01)
})

test('a command queued in a jump gets its full grace', () => {
  const sim = createSimulation(3, 5, { time: 'manual', hour: 12, weather: 'stormy' })
  for (const c of sim.cats) c.resident.temperament.social = 0
  for (let i = 0; i < 20; i++) sim.step(.1)
  const cat = sim.cats[0]
  expect(sim.command(cat.id, 'jump')).toBe(true)
  sim.step(.05)
  expect(sim.command(cat.id, 'move', { x: cat.x + 1.2, z: cat.z })).toBe(true)
  for (let i = 0; i < 102; i++) sim.step(.1) // 10.2 s after the command, inside the grace of the replayed walk
  for (let i = 0; i < 6; i++) { sim.env.strike(); sim.step(.05) }
  let hid = false
  for (let i = 0; i < 20; i++) { sim.step(.1); if (cat.activity === 'hiding' || cat.activity === 'running') hid = true }
  expect(hid).toBe(false)
})
