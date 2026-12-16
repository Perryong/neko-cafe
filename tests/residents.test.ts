import { expect, test } from 'vitest'
import { addMoment, createResident, favorites, STARTER_NAMES } from '../src/residents'
import { createSimulation } from '../src/simulation'
import { PERCHES } from '../src/layout'

test('starter residents keep Milestone 1 identities', () => {
  const sim = createSimulation(42)
  expect(sim.cats.map(c => c.name)).toEqual(STARTER_NAMES)
  expect(new Set(sim.cats.map(c => c.resident.appearance.coat)).size).toBe(5)
  for (const r of sim.residents) expect(sim.cats.filter(c => c.resident === r)).toHaveLength(1)
})

test('journal keeps six moments', () => {
  const r = createResident(1, 0, new Set())
  for (let i = 1; i <= 8; i++) addMoment(r, i, 'm' + i)
  expect(r.journal).toHaveLength(6)
  expect(r.journal[0].text).toBe('m3')
})

test('favorites need two', () => {
  const r = createResident(1, 0, new Set())
  r.places = { sofa: 1, 'window-bed': 2 }
  expect(favorites(r).places).toEqual(['window-bed'])
})

test('needs drift only while stepping and are relieved by activities', () => {
  const sim = createSimulation(5, 1), cat = sim.cats[0], needs = cat.resident.needs
  const before = { ...needs }
  sim.step(0)
  expect(needs).toEqual(before)
  for (let i = 0; i < 600; i++) sim.step(.1)
  expect(needs.hunger).toBeGreaterThan(before.hunger)
  expect(needs.curiosity + needs.contact).toBeGreaterThan(before.curiosity + before.contact - .3)
  needs.hunger = .9
  sim.command(cat.id, 'treat', { x: cat.x, z: cat.z })
  for (let i = 0; i < 50; i++) sim.step(.1)
  expect(needs.hunger).toBeLessThan(.6)
})

test('temperament changes priorities', () => {
  const resting = (lazy: number) => {
    const sim = createSimulation(9, 1), r = sim.cats[0].resident
    Object.assign(r.temperament, { lazy, playful: .9 })
    let ticks = 0
    for (let i = 0; i < 1200; i++) {
      r.needs.fatigue = .95
      sim.step(.1)
      if (sim.cats[0].activity === 'resting') ticks++
    }
    return ticks
  }
  expect(resting(.9)).toBeGreaterThan(resting(.1))
})

test('admit caps at 100 active', () => {
  const sim = createSimulation(1, 100)
  expect(sim.admit()).toBeUndefined()
  const first = sim.cats[0], id = first.id, resident = first.resident
  expect(sim.leave(id)).toBe(true)
  expect(sim.cats.some(c => c.id === id)).toBe(false)
  expect(sim.admit(id)?.resident).toBe(resident)
})

test('last cat cannot leave', () => {
  const sim = createSimulation(1, 1)
  expect(sim.leave(sim.cats[0].id)).toBe(false)
})

test('wide bed holds two friends, not strangers', () => {
  const sim = createSimulation(4, 3), [a, b, c] = sim.cats
  a.resident.affinity[b.id] = b.resident.affinity[a.id] = .5
  const sofa = PERCHES.find(p => p.id === 'sofa')!
  expect(sim.command(a.id, 'perch', sofa.landing)).toBe(true)
  expect(sim.command(b.id, 'perch', sofa.landing)).toBe(true)
  expect(sim.command(c.id, 'perch', sofa.landing)).toBe(false)
})

test('a newcomer on a wide perch takes the free seat, not the occupied one', () => {
  const sim = createSimulation(4, 3), [a, b, c] = sim.cats
  for (const x of [a, b, c]) for (const y of [a, b, c]) if (x !== y) x.resident.affinity[y.id] = .5
  const sofa = PERCHES.find(p => p.id === 'sofa')!
  const settle = (cat: typeof a) => { for (let i = 0; i < 400 && cat.activity !== 'perching'; i++) sim.step(.1) }
  expect(sim.command(a.id, 'perch', sofa.landing)).toBe(true); settle(a)
  expect(sim.command(b.id, 'perch', sofa.landing)).toBe(true); settle(b)
  expect(a.activity).toBe('perching'); expect(b.activity).toBe('perching')
  sim.command(a.id, 'jump')
  for (let i = 0; i < 20; i++) sim.step(.1)
  expect(sim.command(c.id, 'perch', sofa.landing)).toBe(true); settle(c)
  expect(c.activity).toBe('perching')
  expect(Math.abs(c.x - b.x)).toBeGreaterThan(.3)
})
