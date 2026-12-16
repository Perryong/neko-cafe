import { expect, test } from 'vitest'
import { createSimulation } from '../src/simulation'
import { BOX_INSIDE, HIDE_SPOT, LITTER_SPOT, PERCHES, POST_SPOT, WATER_SPOT, WINDOW_SPOT, type Point } from '../src/layout'
import { favorites } from '../src/residents'

type Sim = ReturnType<typeof createSimulation>
function until(sim: Sim, done: () => boolean, seconds: number) {
  for (let i = 0; i < seconds * 10; i++) { if (done()) return true; sim.step(.1) }
  return done()
}

test('cats use post, box, litter and water', () => {
  const sim = createSimulation(6, 5)
  const seen = new Set<string>()
  let marks = false, expired = false, previous = 0
  for (let i = 0; i < 6000; i++) {
    if (i % 600 === 0) sim.cats.forEach((c, k) => Object.assign(c.resident.needs,
      { hunger: (k * .21 + i / 6000) % 1, fatigue: (k * .37 + .3) % 1, curiosity: (k * .53 + .5) % 1 }))
    sim.step(.1)
    for (const c of sim.cats) seen.add(c.activity)
    if (sim.marks.length) marks = true
    if (sim.marks.length < previous) expired = true
    previous = sim.marks.length
    for (const m of sim.marks) expect(m.age).toBeLessThanOrEqual(90)
  }
  for (const a of ['scratching', 'boxed', 'litter', 'drinking', 'stretching']) expect(seen, a).toContain(a)
  expect(marks).toBe(true)
  expect(expired).toBe(true)
})

test('beds are kneaded before settling', () => {
  const sim = createSimulation(2, 1), cat = sim.cats[0]
  const sofa = PERCHES.find(p => p.id === 'sofa')!
  expect(sim.command(cat.id, 'perch', sofa.landing)).toBe(true)
  const order: string[] = []
  until(sim, () => { if (order.at(-1) !== cat.activity) order.push(cat.activity); return cat.activity === 'perching' }, 30)
  expect(order.indexOf('kneading')).toBeGreaterThan(-1)
  expect(order.indexOf('kneading')).toBeLessThan(order.indexOf('perching'))
})

test('shelf props fall with distinct outcomes', () => {
  const sim = createSimulation(4, 1), cat = sim.cats[0]
  const shelf = PERCHES.find(p => p.id === 'wall-shelf')!
  const states = new Set<string>()
  for (let n = 0; n < 20 && states.size < 3; n++) {
    until(sim, () => sim.command(cat.id, 'perch', shelf.landing), 10)
    until(sim, () => cat.activity === 'perching' && Math.abs(cat.y - shelf.landing.y) < .01, 30)
    for (let i = 0; i < 40; i++) sim.step(.1)
    for (const p of sim.props) if (p.state !== 'shelf') states.add(p.state)
    sim.command(cat.id, 'jump')
    for (let i = 0; i < 20; i++) sim.step(.1)
  }
  expect([...states].sort()).toEqual(['broken', 'rolling', 'spilled'])
  for (let i = 0; i < 100; i++) sim.step(.1)
  const yarn = sim.props.find(p => p.id === 'yarn')!
  expect(Math.hypot(yarn.vx, yarn.vz)).toBeLessThan(.05)
  expect(cat.resident.journal.map(m => m.text).join(' ')).toContain('off the shelf')
  sim.tidy()
  for (const p of sim.props) { expect(p.state).toBe('shelf'); expect({ x: p.x, y: p.y, z: p.z }).toEqual(p.home) }
})

test('quiet cats rest more at the same speed', () => {
  const measure = (quiet: boolean) => {
    const sim = createSimulation(9, 5)
    sim.quiet = quiet
    let rest = 0, fastest = 0
    const last = new Map(sim.cats.map(c => [c.id, { x: c.x, z: c.z, activity: c.activity as string }]))
    for (let i = 0; i < 18000; i++) {
      sim.step(1 / 60)
      for (const c of sim.cats) {
        if (['resting', 'boxed', 'sunbathing'].includes(c.activity)) rest++
        const p = last.get(c.id)!
        // Leaving the box is an instant hop out to its opening, not walking speed.
        if (c.activity === 'walking' && p.activity !== 'boxed') fastest = Math.max(fastest, Math.hypot(c.x - p.x, c.z - p.z))
        last.set(c.id, { x: c.x, z: c.z, activity: c.activity })
      }
    }
    return { rest, fastest }
  }
  const loud = measure(false), calm = measure(true)
  expect(calm.rest).toBeGreaterThan(loud.rest)
  expect(calm.fastest).toBeCloseTo(loud.fastest, 2)
})

function tugUntilTorn() {
  for (let seed = 1; seed <= 40; seed++) {
    const sim = createSimulation(seed, 3), [a, b, c] = sim.cats
    sim.toys.find(t => t.id === 'mouse')!.holder = c.id
    for (const cat of [a, b]) cat.resident.temperament.playful = .8
    sim.command(a.id, 'toy'); sim.command(b.id, 'toy')
    for (let i = 0; i < 300 && !sim.torn.length; i++) sim.step(.1)
    if (sim.torn.includes('fish')) return { sim, seed }
  }
  throw new Error('no tear in 40 seeds')
}

test('tugs can tear a plush into two owned pieces', () => {
  const { sim } = tugUntilTorn()
  const fish = sim.toys.find(t => t.id === 'fish')!, tail = sim.toys.find(t => t.id === 'fish-tail')!
  expect(tail).toBeDefined()
  expect(tail.holder).toBeDefined()
  expect(fish.holder).toBeDefined()
  expect(tail.holder).not.toBe(fish.holder)
  for (let i = 0; i < 1200; i++) { if (i % 100 === 0) for (const c of sim.cats) sim.command(c.id, 'toy'); sim.step(.1) }
  expect(sim.toys.filter(t => t.id.startsWith('fish')).map(t => t.id).sort()).toEqual(['fish', 'fish-tail'])
})

test('torn pieces survive leave and tidy', () => {
  const { sim, seed } = tugUntilTorn()
  const tail = sim.toys.find(t => t.id === 'fish-tail')!
  const holder = sim.cats.find(c => c.id === tail.holder)!
  const at = { x: holder.x, z: holder.z }
  expect(sim.leave(holder.id)).toBe(true)
  expect(tail.holder).toBeUndefined()
  expect({ x: tail.x, z: tail.z }).toEqual(at)
  sim.tidy()
  const fish = sim.toys.find(t => t.id === 'fish')!
  expect({ x: fish.x, z: fish.z }).toEqual(fish.home)
  expect({ x: tail.x, z: tail.z }).toEqual(tail.home)
  expect(tail.home).not.toEqual(fish.home)
  const again = createSimulation(seed, { residents: sim.residents, active: sim.cats.map(c => c.id), torn: ['fish'] })
  expect(again.toys.map(t => t.id)).toContain('fish-tail')
  expect(again.torn).toEqual(['fish'])
})

test('the losing cat carries its torn piece off and puts it down', () => {
  const { sim } = tugUntilTorn()
  const tail = sim.toys.find(t => t.id === 'fish-tail')!
  const loser = sim.cats.find(c => c.id === tail.holder)!
  until(sim, () => tail.holder === undefined || favorites(loser.resident).toy === 'fish-tail' && loser.activity === 'resting', 60)
  expect(tail.holder === undefined || favorites(loser.resident).toy === 'fish-tail').toBe(true)
})

test('cats keep apart at room spots', () => {
  // Where each activity gathers cats; a cat that crouches in place elsewhere is not at a spot.
  const spots: Record<string, Point> = { watching: WINDOW_SPOT, scratching: POST_SPOT, boxed: BOX_INSIDE, litter: LITTER_SPOT, drinking: WATER_SPOT, hiding: HIDE_SPOT }
  const atSpot = (c: { activity: string; x: number; z: number; y: number }) =>
    c.y === 0 && c.activity in spots && Math.hypot(c.x - spots[c.activity].x, c.z - spots[c.activity].z) < 1.1
  for (const weather of ['rainy', 'stormy'] as const) {
    const sim = createSimulation(11, 20, { time: 'manual', hour: 14, weather })
    for (let i = 0; i < 3000; i++) {
      sim.step(.1)
      const at = sim.cats.filter(atSpot)
      for (const a of at) for (const b of at)
        if (a !== b) expect(Math.hypot(a.x - b.x, a.z - b.z), `${a.activity}/${b.activity} at ${i}`).toBeGreaterThan(.15)
      expect(sim.cats.filter(c => c.activity === 'boxed').length).toBeLessThanOrEqual(1)
      expect(sim.cats.filter(c => c.activity === 'litter').length).toBeLessThanOrEqual(1)
    }
  }
})

test('steering a boxed cat brings it out of the box', () => {
  const sim = createSimulation(6, 5)
  expect(until(sim, () => sim.cats.some(c => c.activity === 'boxed'), 600)).toBe(true)
  const cat = sim.cats.find(c => c.activity === 'boxed')!
  for (let i = 0; i < 20; i++) { sim.command(cat.id, 'steer', { x: 1, z: 0 }); sim.step(.1) }
  expect(Math.hypot(cat.x - BOX_INSIDE.x, cat.z - BOX_INSIDE.z)).toBeGreaterThan(.8)
})
