import { afterEach, expect, test } from 'vitest'
import fixture from './fixtures/default-routes.json'
import {
  applyLayout, currentLayout, DEFAULT_LAYOUT, isLayout, isWalkable, layoutProblem, PERCHES, POST_SPOT, route,
  type Placement,
} from '../src/layout'

afterEach(() => applyLayout(DEFAULT_LAYOUT))

const moved = (id: Placement['id'], change: Partial<Placement>) =>
  DEFAULT_LAYOUT.map(p => p.id === id ? { ...p, ...change } : { ...p })
const at = (id: Placement['id']) => DEFAULT_LAYOUT.find(p => p.id === id)!

test('default layout reproduces the fixed room', () => {
  applyLayout(DEFAULT_LAYOUT)
  expect(fixture.PAIRS.map(([a, b, c, d]) => route({ x: a, z: b }, { x: c, z: d }))).toEqual(fixture.routes)
  const walk: boolean[] = []
  for (let x = -6; x <= 6; x += .5) for (let z = -4.5; z <= 4.5; z += .5) walk.push(isWalkable({ x, z }))
  expect(walk).toEqual(fixture.walk)
  expect(layoutProblem(DEFAULT_LAYOUT)).toBeNull()
  expect(currentLayout()).toEqual(DEFAULT_LAYOUT)
})

test('moving the sofa moves its perch and footprint', () => {
  const sofa = PERCHES.find(p => p.id === 'sofa')!, before = { a: sofa.approach.z, l: sofa.landing.z }
  const old = at('sofa')
  applyLayout(moved('sofa', { z: old.z + 1 }))
  expect(sofa.approach.z).toBeCloseTo(before.a + 1, 9)
  expect(sofa.landing.z).toBeCloseTo(before.l + 1, 9)
  expect(isWalkable({ x: old.x, z: old.z - .4 })).toBe(true)
  expect(isWalkable({ x: old.x, z: old.z + 1 })).toBe(false)
})

test('a quarter turn rotates spots around the piece', () => {
  applyLayout(moved('scratch-post', { turn: 1 }))
  expect(POST_SPOT.x).toBeCloseTo(-5, 9)
  expect(POST_SPOT.z).toBeCloseTo(2.0, 9)
})

test('problems name the piece and the reason', () => {
  const table = at('coffee-table')
  expect(layoutProblem(moved('stool', { x: table.x, z: table.z }))).toBe('The stool would overlap the coffee table.')
  expect(layoutProblem(moved('stool', { x: 7 }))).toBe('The stool has to stay inside the room.')
  expect(layoutProblem(moved('stool', { x: -3.9, z: 1.3 }))).toBe('That would block the way to the scratching post.')
})

test('isLayout rejects bad shapes', () => {
  expect(isLayout(DEFAULT_LAYOUT)).toBe(true)
  expect(isLayout(DEFAULT_LAYOUT.slice(1))).toBe(false)
  expect(isLayout([...DEFAULT_LAYOUT.slice(1), DEFAULT_LAYOUT[1]])).toBe(false)
  expect(isLayout(moved('stool', { x: NaN }))).toBe(false)
  expect(isLayout(moved('stool', { turn: 4 as Placement['turn'] }))).toBe(false)
  expect(isLayout('sofa')).toBe(false)
})
