import { expect, test } from 'vitest'
import { createSimulation } from '../src/simulation'
import { favorites } from '../src/residents'

type Sim = ReturnType<typeof createSimulation>
function until(sim: Sim, done: () => boolean, seconds: number) {
  for (let i = 0; i < seconds * 10; i++) {
    if (done()) return true
    sim.step(.1)
  }
  return done()
}
const toy = (sim: Sim, id: string) => sim.toys.find(t => t.id === id)!

test('ball stays the first toy', () => {
  const sim = createSimulation(1, 1)
  expect(sim.ball).toBe(sim.toys[0])
  expect(sim.toys.map(t => t.id)).toEqual(['ball', 'fish', 'mouse', 'lure'])
})

test('one holder per plush and a tug decides it', () => {
  const sim = createSimulation(21, 3), [a, b, c] = sim.cats
  toy(sim, 'mouse').holder = c.id
  for (const cat of [a, b]) cat.resident.temperament.playful = .8
  expect(sim.command(a.id, 'toy')).toBe(true)
  expect(sim.command(b.id, 'toy')).toBe(true)
  const tugged = new Set<string>()
  for (let i = 0; i < 300; i++) {
    sim.step(.1)
    for (const cat of [a, b]) if (cat.activity === 'tugging') tugged.add(cat.id)
    expect(sim.toys.filter(t => t.holder === a.id || t.holder === b.id).length).toBeLessThanOrEqual(1)
  }
  expect(tugged.size).toBe(2)
})

test('favorite toy after two sessions and sought on waking', () => {
  const sim = createSimulation(5, 1), cat = sim.cats[0]
  for (let n = 1; n <= 2; n++) {
    for (const t of sim.toys) if (t.holder === cat.id) t.holder = undefined
    expect(until(sim, () => sim.command(cat.id, 'toy'), 10)).toBe(true)
    expect(until(sim, () => Object.values(cat.resident.toys).some(v => v >= n), 60)).toBe(true)
  }
  const fav = favorites(cat.resident).toy!
  expect(['fish', 'mouse']).toContain(fav)
  expect(cat.resident.journal.map(m => m.text).join(' ')).toContain('favorite toy')
  toy(sim, fav).holder = undefined
  expect(until(sim, () => toy(sim, fav).holder === cat.id, 30)).toBe(true)
})

test('leaving drops a held toy', () => {
  const sim = createSimulation(5, 2), cat = sim.cats[0]
  expect(sim.command(cat.id, 'toy')).toBe(true)
  expect(until(sim, () => sim.toys.some(t => t.holder === cat.id), 30)).toBe(true)
  const held = sim.toys.find(t => t.holder === cat.id)!
  const at = { x: cat.x, z: cat.z }
  expect(sim.leave(cat.id)).toBe(true)
  expect(held.holder).toBeUndefined()
  expect({ x: held.x, z: held.z }).toEqual(at)
})

test('tidy restores loose props', () => {
  const sim = createSimulation(5, 2), cat = sim.cats[0]
  sim.command(cat.id, 'ball')
  sim.command(sim.cats[1].id, 'toy')
  for (let i = 0; i < 100; i++) sim.step(.1)
  sim.tidy()
  for (const t of sim.toys) {
    expect(t.holder).toBeUndefined()
    expect({ x: t.x, z: t.z }).toEqual(t.home)
  }
  expect(sim.ball.active).toBe(false)
  expect(toy(sim, 'lure').active).toBe(false)
})

test('lure attracts curious cats', () => {
  const sim = createSimulation(5, 3)
  for (const c of sim.cats) c.resident.needs.curiosity = .8
  expect(sim.command(sim.cats[0].id, 'lure')).toBe(true)
  const drawn = new Set<string>()
  for (let i = 0; i < 50; i++) {
    sim.step(.1)
    for (const c of sim.cats) if (c.activity === 'playing' || c.activity === 'running') drawn.add(c.id)
  }
  expect(drawn.size).toBeGreaterThanOrEqual(2)
})

test('availability reflects free plush', () => {
  const sim = createSimulation(5, 2), [a, b] = sim.cats
  expect(sim.available(a.id).toy).toBe(true)
  toy(sim, 'fish').holder = b.id; toy(sim, 'mouse').holder = b.id
  expect(sim.available(a.id).toy).toBe(false)
})
