import { expect, test } from 'vitest'
import { CLIPS, clipLength, sampleClip } from '../src/clips'

test('sampling is repeatable', () => {
  for (const name of CLIPS) expect(sampleClip(name, 17)).toEqual(sampleClip(name, 17))
})

test('jump-up lands on the block', () => {
  const len = clipLength('jump-up')
  expect(sampleClip('jump-up', 0)[0].y).toBeCloseTo(0, 2)
  expect(sampleClip('jump-up', len - 1)[0].y).toBeCloseTo(.8, 2)
  expect(sampleClip('jump-up', len - 1)[0].x).toBeGreaterThan(sampleClip('jump-up', 0)[0].x)
})

test('jump-down leaves the block for the floor', () => {
  const len = clipLength('jump-down')
  expect(sampleClip('jump-down', 0)[0].y).toBeCloseTo(.8, 2)
  expect(sampleClip('jump-down', len - 1)[0].y).toBeCloseTo(0, 2)
})

test('crossing has two cats who never overlap', () => {
  for (let f = 0; f < clipLength('crossing'); f++) {
    const [a, b] = sampleClip('crossing', f)
    expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(.45)
  }
  expect(sampleClip('walk', 0)).toHaveLength(1)
})

test('every clip loops cleanly', () => {
  for (const name of CLIPS) {
    const len = clipLength(name)
    expect(sampleClip(name, len)).toEqual(sampleClip(name, 0))
    expect(sampleClip(name, -1)).toEqual(sampleClip(name, len - 1))
  }
})

test('grooming licks a forepaw then scratches with a hind leg', () => {
  const len = clipLength('grooming')
  expect(sampleClip('grooming', 5)[0].activity).toBe('grooming')
  expect(sampleClip('grooming', len - 5)[0].activity).toBe('backscratch')
})
