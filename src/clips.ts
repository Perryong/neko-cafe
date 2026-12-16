/** Scripted motion clips for the viewer: pure functions of the frame index. */
export const CLIPS = ['walk', 'turn', 'crossing', 'jump-up', 'jump-down', 'grooming'] as const
export type ClipName = typeof CLIPS[number]
export const FPS = 30
export const BLOCK = { x: .9, width: .8, height: .8 }
export interface ClipCat { x: number; y: number; z: number; heading: number; activity: string; time: number; progress?: number; paw?: 'left' | 'right' }

const LENGTH: Record<ClipName, number> = { walk: 90, turn: 120, crossing: 120, 'jump-up': 90, 'jump-down': 90, grooming: 150 }
const clamp = (v: number) => Math.min(1, Math.max(0, v))
const ease = (v: number) => v * v * (3 - 2 * v)
/** Jump motion: the crouch (progress < .14) and landing (> .88) stay put. */
const flight = (p: number) => ease(clamp((p - .14) / (.88 - .14)))

export const clipLength = (name: ClipName) => LENGTH[name]

export function sampleClip(name: ClipName, frame: number): ClipCat[] {
  const len = LENGTH[name], f = ((Math.round(frame) % len) + len) % len, time = f / FPS, u = f / len
  const at = (x: number, z: number, heading: number, activity = 'walking', y = 0): ClipCat => ({ x, y, z, heading, activity, time })
  switch (name) {
    case 'walk': return [at(-1.5 + 3 * u, 0, Math.PI / 2)]
    case 'turn': { const a = u * Math.PI * 2; return [at(.9 * Math.sin(a), .9 * Math.cos(a), a + Math.PI / 2)] }
    case 'crossing': {
      // Head-on pass: each cat sidesteps to its own left as they meet.
      const s = -2 + 4 * u, side = (x: number) => .38 * Math.exp(-((x / .9) ** 2)), slope = (x: number) => -2 * x / .81 * side(x)
      const a = at(s, -side(s), Math.atan2(1, -slope(s)))
      const b = at(-s, side(-s), Math.atan2(-1, -slope(-s)))
      return [a, { ...b, time: time + .35 }]
    }
    case 'jump-up': {
      const start = -1.3, takeoff = BLOCK.x - .95, land = BLOCK.x
      if (f < 30) return [at(start + (takeoff - start) * f / 30, 0, Math.PI / 2)]
      if (f < 66) {
        const p = (f - 30) / 36, m = flight(p)
        return [{ ...at(takeoff + (land - takeoff) * m, 0, Math.PI / 2, 'jumping', BLOCK.height * m + .3 * 4 * m * (1 - m)), progress: p }]
      }
      return [at(land, 0, Math.PI / 2, 'standing', BLOCK.height)]
    }
    case 'jump-down': {
      const top = BLOCK.x, land = BLOCK.x - 1.1
      if (f < 20) return [at(top, 0, -Math.PI / 2, 'standing', BLOCK.height)]
      if (f < 56) {
        const p = (f - 20) / 36, m = flight(p)
        return [{ ...at(top + (land - top) * m, 0, -Math.PI / 2, 'jumping', BLOCK.height * (1 - m) + .15 * 4 * m * (1 - m)), progress: p }]
      }
      return [at(land - .9 * (f - 56) / 34, 0, -Math.PI / 2, 'walking')]
    }
    case 'grooming': return [{ ...at(0, 0, .4, f < 75 ? 'grooming' : 'backscratch'), paw: 'left' }]
  }
}
