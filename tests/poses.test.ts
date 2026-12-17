import { expect, test } from 'vitest'
import { createCat, jointPositions, poseCat } from '../src/cats'
import type { Appearance } from '../src/residents'

const look: Appearance = { coat: 'tabby', collar: '#c9773a', size: 1 }
function snapshot(activity: string, opts = {}, time = 1.3) {
  const cat = createCat(look)
  poseCat(cat, activity, time, 0, opts)
  const out: number[] = []
  cat.traverse(o => { if ((o as any).isBone) out.push(...o.rotation.toArray().slice(0, 3) as number[], ...o.position.toArray()) })
  return out.map(v => Math.round(v * 1000))
}
function joints(activity: string, opts = {}, time = 1.3) {
  const cat = createCat(look)
  poseCat(cat, activity, time, 0, opts)
  return jointPositions(cat)
}

test('jump phases move the paws', () => {
  const crouch = joints('jumping', { progress: .05 }), push = joints('jumping', { progress: .2 })
  expect(crouch.hipL.y - crouch.pawHL.y).toBeLessThan(push.hipL.y - push.pawHL.y)
  expect(crouch.hipL.y).toBeLessThan(push.hipL.y)
  const contact = joints('jumping', { progress: .82 })
  expect((contact.pawFL.y + contact.pawFR.y) / 2).toBeLessThan((contact.pawHL.y + contact.pawHR.y) / 2)
})

test('preferred paw swipes', () => {
  const left = joints('playing', { paw: 'left' }), right = joints('playing', { paw: 'right' })
  expect(left.pawFL.y).toBeGreaterThan(left.pawFR.y)
  expect(right.pawFR.y).toBeGreaterThan(right.pawFL.y)
})

test('new activities have distinct poses', () => {
  const names = ['sunbathing', 'watching', 'hiding', 'scratching', 'boxed', 'litter', 'drinking', 'stretching', 'kneading']
  const shots = new Map(names.map(n => [n, JSON.stringify(snapshot(n))]))
  const resting = JSON.stringify(snapshot('resting'))
  for (const n of names) expect(shots.get(n), n).not.toBe(resting)
  expect(new Set(shots.values()).size).toBe(names.length)
  expect(JSON.stringify(snapshot('drinking'))).not.toBe(JSON.stringify(snapshot('eating')))
})

test('resting variants differ', () => {
  const v = [0, 1, 2].map(variant => JSON.stringify(snapshot('resting', { variant })))
  expect(new Set(v).size).toBe(3)
})

test('joint positions sit on the rig', () => {
  const j = joints('walking', {}, 0)
  for (const k of ['pawFL', 'pawFR', 'pawHL', 'pawHR'] as const) expect(j[k].y).toBeLessThan(.2)
  expect(j.hipL.y).toBeGreaterThan(j.pawHL.y + .2)
  expect(j.toeL).toEqual(j.pawHL)
})
