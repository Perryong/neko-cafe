import { expect, test } from 'vitest'
import { createSimulation, type Cat } from '../src/simulation'
import { favorites } from '../src/residents'
import { PERCHES } from '../src/layout'

const ENCOUNTER = ['socializing', 'chasing', 'staring', 'swatting']
type Sim = ReturnType<typeof createSimulation>
function until(sim: Sim, done: () => boolean, seconds: number) {
  for (let i = 0; i < seconds * 10; i++) {
    if (done()) return true
    sim.step(.1)
  }
  return done()
}

test('two friendly encounters make a favorite companion', () => {
  const sim = createSimulation(12, 2), [a, b] = sim.cats
  a.resident.temperament.social = b.resident.temperament.social = .9
  const version = sim.version
  for (let n = 1; n <= 2; n++) {
    expect(until(sim, () => sim.meet(a.id, b.id), 30)).toBe(true)
    expect(until(sim, () => (a.resident.companions[b.id] ?? 0) >= n, 30)).toBe(true)
  }
  expect(favorites(a.resident).companions).toEqual([b.id])
  expect(a.resident.journal.map(m => m.text).join(' ')).toContain('favorite companion')
  expect(a.resident.affinity[b.id]).toBeGreaterThan(.25)
  expect(sim.version).toBeGreaterThan(version)
})

test('incompatible cats stare and swat', () => {
  const sim = createSimulation(12, 2), [a, b] = sim.cats
  a.resident.temperament.social = b.resident.temperament.social = 0
  a.resident.affinity[b.id] = b.resident.affinity[a.id] = -.5
  expect(until(sim, () => sim.meet(a.id, b.id), 30)).toBe(true)
  expect(until(sim, () => a.activity === 'swatting' || b.activity === 'swatting', 30)).toBe(true)
  until(sim, () => a.resident.affinity[b.id] < -.5, 10)
  expect(a.resident.affinity[b.id]).toBeLessThan(-.5)
})

test('two completed rests on a perch make a favorite place', () => {
  const sim = createSimulation(3, 1), cat = sim.cats[0]
  const stool = PERCHES.find(p => p.id === 'stool')!
  for (let n = 0; n < 2; n++) {
    expect(until(sim, () => sim.command(cat.id, 'perch', stool.landing), 20)).toBe(true)
    expect(until(sim, () => cat.activity === 'perching', 30)).toBe(true)
    for (let i = 0; i < 50; i++) sim.step(.1)
    sim.command(cat.id, 'jump')
    until(sim, () => cat.y === 0 && cat.activity !== 'jumping', 5)
  }
  expect(favorites(cat.resident).places).toEqual(['stool'])
  expect(cat.resident.journal.map(m => m.text).join(' ')).toContain('favorite spot')
})

test('leaving clears partner state', () => {
  const sim = createSimulation(12, 3), [a, b, c] = sim.cats as Cat[]
  for (const cat of [a, b]) cat.resident.temperament.social = .9
  expect(until(sim, () => sim.meet(a.id, b.id), 30)).toBe(true)
  expect(until(sim, () => ENCOUNTER.includes(b.activity) || ENCOUNTER.includes(a.activity), 30)).toBe(true)
  expect(sim.leave(a.id)).toBe(true)
  sim.step(1 / 60)
  expect(b.activity).toBe('resting')
  expect(until(sim, () => sim.meet(b.id, c.id), 30)).toBe(true)
})
