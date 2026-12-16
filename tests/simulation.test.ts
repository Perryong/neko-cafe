import { expect, test } from 'vitest'
import { createSimulation } from '../src/simulation'
import { PERCHES, isWalkable, route } from '../src/layout'

test('five recognizable residents explore, groom, rest and perch over three minutes', () => {
  const sim = createSimulation(42)
  expect(sim.cats.map(c => c.name)).toEqual(['Miso', 'Sesame', 'Mochi', 'Olive', 'Maple'])
  expect(new Set(sim.cats.map(c => c.resident.appearance.coat)).size).toBe(5)
  const seen = new Set<string>()
  for (let i = 0; i < 1800; i++) {
    sim.step(.1)
    for (const cat of sim.cats) seen.add(cat.activity)
  }
  for (const activity of ['walking','resting','grooming','perching']) expect(seen.has(activity)).toBe(true)
})

test('route between opposite table edges stays on the floor', () => {
  let start = {x:-2,z:.6}
  const end = {x:1.8,z:.6}
  const waypoints = route(start,end)
  expect(waypoints.length).toBeGreaterThan(1)
  for (const next of waypoints) {
    for (let i=0; i<=100; i++) {
      expect(isWalkable({x:start.x+(next.x-start.x)*i/100,z:start.z+(next.z-start.z)*i/100})).toBe(true)
    }
    start = next
  }
  expect(start).toEqual(end)
})

test('an occupied perch rejects a second resident and an airborne cat lands before obeying pet', () => {
  const sim = createSimulation(1,2)
  const [a,b] = sim.cats
  const perch = PERCHES.find(p=>p.id==='stool')!
  expect(sim.command(a.id,'perch',perch.landing)).toBe(true)
  expect(sim.command(b.id,'perch',perch.landing)).toBe(false)
  expect(sim.command(b.id,'pet')).toBe(true)
  for(let i=0;i<600 && a.activity!=='jumping';i++) sim.step(1/30)
  expect(a.activity).toBe('jumping')
  sim.command(a.id,'pet')
  expect(a.activity).toBe('jumping')
  sim.step(1)
  expect(a.y).toBeCloseTo(perch.landing.y)
  expect(a.activity).toBe('petting')
})

test('care and play commands produce visible interactions', () => {
  const sim=createSimulation(8,1), cat=sim.cats[0]
  sim.command(cat.id,'treat',{x:cat.x,z:cat.z})
  sim.step(.5)
  expect(cat.activity).toBe('eating')
  sim.command(cat.id,'ball',{x:cat.x,z:cat.z})
  sim.step(.5)
  expect(sim.ball.active).toBe(true)
  expect(Math.hypot(sim.ball.x-cat.x,sim.ball.z-cat.z)).toBeGreaterThan(.1)
})

test('fixed ticks give identical results under different frame schedules', () => {
  const a=createSimulation(11), b=createSimulation(11)
  for(let i=0;i<600;i++) a.step(1/60)
  for(let i=0;i<100;i++) b.step(.1)
  expect(a.cats).toEqual(b.cats)
})

test('a run with no target still succeeds when the cat faces a wall', () => {
  const sim=createSimulation(3,1), cat=sim.cats[0]
  Object.assign(cat,{x:0,z:4.0,heading:0})
  expect(sim.command(cat.id,'run')).toBe(true)
})
