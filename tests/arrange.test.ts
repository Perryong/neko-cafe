import { afterEach, expect, test } from 'vitest'
import { createSimulation } from '../src/simulation'
import { applyLayout, currentLayout, DEFAULT_LAYOUT, distance, isWalkable, PERCHES, POST_SPOT, type Placement } from '../src/layout'

afterEach(() => applyLayout(DEFAULT_LAYOUT))

type Sim = ReturnType<typeof createSimulation>
const moved = (id: Placement['id'], change: Partial<Placement>, from = DEFAULT_LAYOUT) =>
  from.map(p => p.id === id ? { ...p, ...change } : { ...p })
const at = (id: Placement['id']) => DEFAULT_LAYOUT.find(p => p.id === id)!
const until = (sim: Sim, seconds: number, done: () => boolean) => {
  for (let i = 0; i < seconds * 20; i++) { if (done()) return true; sim.step(.05) }
  return done()
}

test('a moved scratching post gets used where it is', () => {
  const sim = createSimulation(6, 5)
  expect(sim.arrange(moved('scratch-post', { x: 2, z: -.5 }))).toBeNull()
  sim.replan()
  let used = false
  for (let i = 0; i < 6000 && !used; i++) {
    if (i % 600 === 0) sim.cats.forEach((c, k) => Object.assign(c.resident.needs,
      { hunger: (k * .21 + i / 6000) % 1, fatigue: (k * .37 + .3) % 1, curiosity: (k * .53 + .5) % 1 }))
    sim.step(.1)
    used = sim.cats.some(c => c.activity === 'scratching' && distance(c, POST_SPOT) < .6)
  }
  expect(used).toBe(true)
})

test('a cat napping on the sofa rides along', () => {
  const sim = createSimulation(3, 5), cat = sim.cats[0], sofa = PERCHES.find(p => p.id === 'sofa')!
  expect(sim.command(cat.id, 'perch', sofa.landing)).toBe(true)
  expect(until(sim, 30, () => cat.y > .5 && cat.activity !== 'jumping')).toBe(true)
  const y = cat.y
  expect(sim.arrange(moved('sofa', { z: at('sofa').z + .5 }))).toBeNull()
  expect(Math.abs(cat.z - sofa.landing.z)).toBeLessThan(1e-9)
  expect(Math.abs(cat.x - sofa.landing.x)).toBeLessThan(.4)
  expect(cat.y).toBe(y)
})

test('a boxed cat rides along with the box', () => {
  const sim = createSimulation(6, 5)
  let boxed
  for (let i = 0; i < 6000 && !boxed; i++) {
    if (i % 600 === 0) sim.cats.forEach((c, k) => Object.assign(c.resident.needs,
      { hunger: (k * .21 + i / 6000) % 1, fatigue: (k * .37 + .3) % 1, curiosity: (k * .53 + .5) % 1 }))
    sim.step(.1)
    boxed = sim.cats.find(c => c.activity === 'boxed')
  }
  expect(boxed).toBeTruthy()
  const before = { x: boxed!.x, z: boxed!.z }
  expect(sim.arrange(moved('cubby', { z: at('cubby').z - .5 }))).toBeNull()
  expect(boxed!.activity).toBe('boxed')
  expect(boxed!.x).toBeCloseTo(before.x, 9)
  expect(boxed!.z).toBeCloseTo(before.z - .5, 9)
})

test('a cat under a dropped piece is set down beside it', () => {
  const sim = createSimulation(3, 5), cat = sim.cats[0]
  Object.assign(cat, { x: 1, z: 2.5 })
  Object.assign(sim.ball, { x: 1.2, z: 2.6, vx: 0, vz: 0, active: true })
  expect(sim.arrange(moved('stool', { x: 1.1, z: 2.5 }))).toBeNull()
  for (const thing of [cat, sim.ball]) {
    expect(isWalkable(thing)).toBe(true)
    expect(distance(thing, { x: 1.1, z: 2.5 })).toBeLessThan(1.5)
  }
  // Undo leaves the cat where it was set down.
  const spot = { x: cat.x, z: cat.z }
  expect(sim.arrange(DEFAULT_LAYOUT)).toBeNull()
  expect(cat).toMatchObject(spot)
  expect(isWalkable(cat)).toBe(true)
})

test('shutting a cat in is refused', () => {
  const sim = createSimulation(3, 5), cat = sim.cats[0]
  Object.assign(cat, { x: -5.5, z: 4.1 })
  expect(sim.arrange(moved('palm', { x: -4.0, z: 4.05 }))).toBe(`That would shut ${cat.name} in.`)
  expect(currentLayout()).toEqual(DEFAULT_LAYOUT)
  expect(cat).toMatchObject({ x: -5.5, z: 4.1 })
})

test('a refused layout changes nothing', () => {
  const sim = createSimulation(3, 5), table = at('coffee-table')
  expect(sim.arrange(moved('stool', { x: table.x, z: table.z }), 'stool')).toBe('The stool would overlap the coffee table.')
  expect(sim.layout()).toEqual(DEFAULT_LAYOUT)
})

test('a cat mid-jump lands on the moved perch', () => {
  const sim = createSimulation(3, 5), cat = sim.cats[0], stool = PERCHES.find(p => p.id === 'stool')!
  expect(sim.command(cat.id, 'perch', stool.landing)).toBe(true)
  expect(until(sim, 30, () => cat.activity === 'jumping' && cat.jumpProgress > .05)).toBe(true)
  expect(sim.arrange(moved('stool', { x: at('stool').x + .5 }))).toBeNull()
  until(sim, 3, () => cat.activity !== 'jumping')
  expect(distance(cat, stool.landing)).toBeLessThan(.4)
  expect(cat.y).toBeCloseTo(stool.landing.y, 5)
})

test('a new simulation starts from its own layout', () => {
  const layout = moved('palm', { z: at('palm').z + 1 })
  const a = createSimulation(3, 5)
  expect(a.arrange(layout)).toBeNull()
  createSimulation(3, 5)
  expect(currentLayout()).toEqual(DEFAULT_LAYOUT)
  const b = createSimulation(3, { residents: a.residents, active: a.cats.map(c => c.id), layout })
  expect(b.layout()).toEqual(layout)
})

test('replan drops walks in progress', () => {
  const sim = createSimulation(3, 5), cat = sim.cats[0]
  expect(sim.command(cat.id, 'move', { x: cat.x + 2, z: cat.z })).toBe(true)
  sim.step(.1)
  expect(cat.activity).toBe('walking')
  sim.replan()
  expect(cat.activity).not.toBe('walking')
})

test('scratch marks appear on the moved post', () => {
  const sim = createSimulation(6, 5)
  expect(sim.arrange(moved('scratch-post', { x: 2, z: -.5, turn: 1 }))).toBeNull()
  sim.replan()
  for (let i = 0; i < 6000 && !sim.marks.length; i++) {
    if (i % 600 === 0) sim.cats.forEach((c, k) => Object.assign(c.resident.needs,
      { hunger: (k * .21 + i / 6000) % 1, fatigue: (k * .37 + .3) % 1, curiosity: (k * .53 + .5) % 1 }))
    sim.step(.1)
  }
  expect(sim.marks.length).toBeGreaterThan(0)
  for (const m of sim.marks) expect(distance(m, { x: 2, z: -.5 })).toBeLessThan(.6)
})

test('a saved layout never starts toys inside furniture', () => {
  const layout = moved('stool', { x: 4.3, z: 2.6 })
  const a = createSimulation(3, 5)
  const sim = createSimulation(3, { residents: a.residents, active: a.cats.map(c => c.id), torn: ['fish'], layout })
  for (const t of sim.toys) {
    expect(isWalkable(t), t.id).toBe(true)
    expect(isWalkable(t.home), t.id + ' home').toBe(true)
  }
})
