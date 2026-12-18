import { expect, test } from 'vitest'
import { loadSave, writeSave, SAVE_KEY, BACKUP_KEY, DEFAULT_SETTINGS, type SaveData } from '../src/save'
import { addMoment, createResident } from '../src/residents'
import { DEFAULT_LAYOUT } from '../src/layout'

function memory(): Storage {
  const m = new Map<string, string>()
  return {
    get length() { return m.size }, clear: () => m.clear(), key: i => [...m.keys()][i] ?? null,
    getItem: k => m.get(k) ?? null, setItem: (k, v) => void m.set(k, String(v)), removeItem: k => void m.delete(k),
  }
}
function sample(): SaveData {
  const taken = new Set<string>()
  const residents = [0, 1, 2, 3, 4].map(i => { const r = createResident(3, i, taken); taken.add(r.id); return r })
  residents[0].affinity[residents[1].id] = .4
  addMoment(residents[0], 12, 'Groomed Sesame.')
  return { version: 1, active: residents.map(r => r.id), residents, settings: { ...DEFAULT_SETTINGS }, world: { torn: [], layout: DEFAULT_LAYOUT.map(p => ({ ...p })) } }
}

test('round trip', () => {
  const s = memory(), data = sample()
  expect(writeSave(s, data)).toBe(true)
  const loaded = loadSave(s)
  expect(loaded.status).toBe('ok')
  expect(loaded.data).toEqual(data)
})

test('fresh when nothing saved', () => {
  expect(loadSave(memory())).toEqual({ status: 'fresh' })
})

test('recovers from corrupt and partial saves', () => {
  const s = memory()
  s.setItem(SAVE_KEY, '{nope')
  expect(loadSave(s)).toEqual({ status: 'recovered' })
  const data = sample() as any
  delete data.residents[0].name
  data.residents[1].needs.hunger = 7
  data.residents[1].affinity = { ghost: .5 }
  data.residents = data.residents.slice(0, 2)
  data.active = ['ghost']
  s.setItem(SAVE_KEY, JSON.stringify(data))
  const loaded = loadSave(s)
  expect(loaded.status).toBe('recovered')
  expect(loaded.data!.residents).toHaveLength(1)
  expect(loaded.data!.residents[0].needs.hunger).toBe(1)
  expect(loaded.data!.residents[0].affinity).toEqual({})
  expect(loaded.data!.active).toEqual([loaded.data!.residents[0].id])
})

test('bad appearance and settings fall back to defaults', () => {
  const s = memory(), data = sample() as any
  data.residents[0].appearance = { coat: 'plaid', collar: 'red', size: 9 }
  data.residents[0].journal = Array.from({ length: 9 }, (_, i) => ({ time: i, text: 'm' + i }))
  data.settings = { speed: 3 }
  s.setItem(SAVE_KEY, JSON.stringify(data))
  const loaded = loadSave(s).data!
  expect(loaded.residents[0].appearance).toEqual({ coat: 'ginger', collar: '#c9773a', size: 1.15 })
  expect(loaded.residents[0].journal).toHaveLength(6)
  expect(loaded.settings).toMatchObject({ speed: 1, reduced: false })
})

test('future version is read best-effort', () => {
  const s = memory(), data = sample() as any
  data.version = 2
  s.setItem(SAVE_KEY, JSON.stringify(data))
  const loaded = loadSave(s)
  expect(loaded.status).toBe('recovered')
  expect(loaded.data!.residents).toHaveLength(5)
})

test('unavailable storage', () => {
  expect(loadSave(null).status).toBe('unavailable')
  const full = { ...memory(), setItem: () => { throw new Error('quota') } } as Storage
  expect(writeSave(full, sample())).toBe(false)
  expect(writeSave(null, sample())).toBe(false)
})

test('an unreadable or newer save is backed up before anything overwrites it', () => {
  const s = memory()
  s.setItem(SAVE_KEY, '{nope')
  expect(loadSave(s).status).toBe('recovered')
  expect(s.getItem(BACKUP_KEY)).toBe('{nope')
  const newer = JSON.stringify({ ...sample(), version: 2 })
  s.setItem(SAVE_KEY, newer)
  loadSave(s)
  expect(s.getItem(BACKUP_KEY)).toBe(newer)
})

test('world round trip and repair', () => {
  const s = memory(), data = sample() as any
  data.world = { torn: ['fish', 'ghost'] }
  s.setItem(SAVE_KEY, JSON.stringify(data))
  const loaded = loadSave(s)
  expect(loaded.status).toBe('recovered')
  expect(loaded.data!.world).toEqual({ torn: ['fish'], layout: DEFAULT_LAYOUT })
  delete data.world
  s.setItem(SAVE_KEY, JSON.stringify(data))
  const plain = loadSave(s)
  expect(plain.status).toBe('ok')
  expect(plain.data!.world).toEqual({ torn: [], layout: DEFAULT_LAYOUT })
})

test('settings defaults and repair', () => {
  const s = memory(), data = sample() as any
  data.settings = { speed: .5, reduced: true }
  s.setItem(SAVE_KEY, JSON.stringify(data))
  const plain = loadSave(s)
  expect(plain.status).toBe('ok')
  expect(plain.data!.settings).toMatchObject({ speed: .5, reduced: true, time: 'local', weather: 'clear', lights: true, quiet: false, muted: false })
  data.settings = { ...plain.data!.settings, weather: 'hail', hour: 30 }
  s.setItem(SAVE_KEY, JSON.stringify(data))
  const fixed = loadSave(s)
  expect(fixed.status).toBe('recovered')
  expect(fixed.data!.settings.weather).toBe('clear')
  expect(fixed.data!.settings.hour).toBe(24)
})

test('bad resident ids are dropped', () => {
  const s = memory(), data = sample()
  data.residents[1].id = 'x" onclick="alert(1)'
  data.active[1] = data.residents[1].id
  writeSave(s, data)
  const loaded = loadSave(s)
  expect(loaded.status).toBe('recovered')
  expect(loaded.data!.residents.map(r => r.id)).not.toContain('x" onclick="alert(1)')
  expect(loaded.data!.residents).toHaveLength(4)
})

test('names are trimmed around the 20-character cut', () => {
  const s = memory(), data = sample()
  data.residents[0].name = '   ' + 'A'.repeat(19) + '  B'
  writeSave(s, data)
  expect(loadSave(s).data!.residents[0].name).toBe('A'.repeat(19))
})

const shifted = () => DEFAULT_LAYOUT.map(p => p.id === 'palm' ? { ...p, z: p.z + 1 } : { ...p })

test('a moved layout round-trips', () => {
  const s = memory(), data = sample()
  data.world.layout = shifted()
  writeSave(s, data)
  const loaded = loadSave(s)
  expect(loaded.status).toBe('ok')
  expect(loaded.data!.world.layout).toEqual(shifted())
})

test('an old save gets the default layout without a repair', () => {
  const s = memory(), data: any = sample()
  delete data.world.layout
  writeSave(s, data)
  const loaded = loadSave(s)
  expect(loaded.status).toBe('ok')
  expect(loaded.data!.world.layout).toEqual(DEFAULT_LAYOUT)
})

test('an impossible layout falls back to the default', () => {
  const s = memory(), data = sample()
  data.world.layout = DEFAULT_LAYOUT.map(p => p.id === 'stool' ? { ...p, x: 9 } : { ...p })
  writeSave(s, data)
  const loaded = loadSave(s)
  expect(loaded.status).toBe('recovered')
  expect(loaded.data!.world.layout).toEqual(DEFAULT_LAYOUT)
})
