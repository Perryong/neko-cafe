export type Coat = 'ginger'|'tuxedo'|'cream'|'tabby'|'calico'
export interface Appearance { coat: Coat; collar: string; size: number }
export interface Temperament { playful: number; social: number; lazy: number }
export interface Needs { hunger: number; fatigue: number; contact: number; curiosity: number }
export interface Moment { time: number; text: string }
export interface Resident {
  id: string; name: string; appearance: Appearance; paw: 'left'|'right'
  temperament: Temperament; needs: Needs
  affinity: Record<string, number>
  journal: Moment[]
  places: Record<string, number>
  companions: Record<string, number>
  toys: Record<string, number>
}

/** Plush toys that can be torn; the save keeps which ones are. */
export const PLUSH_IDS = ['fish', 'mouse'] as const
export const COATS: Coat[] = ['ginger','tuxedo','cream','tabby','calico']
export const STARTER_NAMES = ['Miso','Sesame','Mochi','Olive','Maple']
const NAMES = ['Biscuit','Tofu','Udon','Pepper','Juniper','Clove','Nori','Hazel','Pickle','Saffron','Bean','Tansy',
  'Dumpling','Fig','Kumo','Basil','Waffle','Sorrel','Yuzu','Pumpkin','Ember','Latte','Plum','Taro','Cocoa','Sprout',
  'Matcha','Barley','Poppy','Truffle','Quince','Ginger Snap']
const COLLARS = ['#c9773a','#4f7f74','#b0505a','#3f5d8a','#d8a93b']

/** IDs are slugs, so they are safe inside markup attributes and selectors. */
export const ID_PATTERN = /^[a-z0-9-]{1,64}$/
export const slug = (name: string) => name.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'cat'

export function createResident(seed: number, index: number, taken: Set<string>): Resident {
  let state = (seed * 2654435761 + index * 40503) >>> 0
  const random = () => { state = (Math.imul(1664525, state) + 1013904223) >>> 0; return state / 4294967296 }
  const starter = index < STARTER_NAMES.length
  let name = starter ? STARTER_NAMES[index] : NAMES[Math.floor(random() * NAMES.length)]
  for (let n = 2; taken.has(slug(name)); n++) name = name.replace(/ \d+$/, '') + ' ' + n
  const range = (lo: number, hi: number) => lo + random() * (hi - lo)
  return {
    id: slug(name), name,
    appearance: {
      coat: starter ? COATS[index] : COATS[Math.floor(random() * COATS.length)],
      collar: COLLARS[(index + Math.floor(random() * 5)) % COLLARS.length],
      size: starter ? 1 : Math.round(range(.9, 1.1) * 100) / 100,
    },
    paw: random() < .5 ? 'left' : 'right',
    temperament: { playful: range(.2, .9), social: range(.2, .9), lazy: range(.2, .9) },
    needs: { hunger: range(.2, .6), fatigue: range(.2, .6), contact: range(.2, .6), curiosity: range(.2, .6) },
    affinity: {}, journal: [], places: {}, companions: {}, toys: {},
  }
}

export function addMoment(r: Resident, time: number, text: string): void {
  r.journal.push({ time, text })
  if (r.journal.length > 6) r.journal.splice(0, r.journal.length - 6)
}

const top = (counts: Record<string, number>) =>
  Object.entries(counts).filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1]).map(([k]) => k)

export function favorites(r: Resident): { places: string[]; companions: string[]; toy?: string } {
  return { places: top(r.places), companions: top(r.companions), toy: top(r.toys)[0] }
}

export function adjustAffinity(a: Resident, b: Resident, delta: number): void {
  const v = Math.max(-1, Math.min(1, (a.affinity[b.id] ?? 0) + delta))
  a.affinity[b.id] = b.affinity[a.id] = v
}
