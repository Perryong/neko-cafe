import { COATS, ID_PATTERN, PLUSH_IDS, type Resident } from './residents'
import { WEATHERS, type TimeMode, type Weather } from './environment'
import { DEFAULT_LAYOUT, isLayout, layoutProblem, type Placement } from './layout'

export const SAVE_KEY = 'neko-cafe/save'
export const SAVE_VERSION = 1
/** The raw text of any save that needed repair, kept before it can be overwritten. */
export const BACKUP_KEY = 'neko-cafe/save-backup'
export interface Settings {
  speed: 1 | 0.5 | 0.25; reduced: boolean
  time: TimeMode; hour: number; weather: Weather; lights: boolean; quiet: boolean; muted: boolean
}
export const DEFAULT_SETTINGS: Settings = { speed: 1, reduced: false, time: 'local', hour: 12, weather: 'clear', lights: true, quiet: false, muted: false }
export interface World { torn: string[]; layout: Placement[] }
export interface SaveData { version: 1; active: string[]; residents: Resident[]; settings: Settings; world: World }
export type SaveStatus = 'fresh' | 'ok' | 'recovered' | 'unavailable'

export function openStorage(): Storage | null {
  try {
    const s = window.localStorage, probe = SAVE_KEY + '/probe'
    s.setItem(probe, '1'); s.removeItem(probe)
    return s
  } catch { return null }
}

export function writeSave(storage: Storage | null, data: SaveData): boolean {
  if (!storage) return false
  try { storage.setItem(SAVE_KEY, JSON.stringify(data)); return true } catch { return false }
}

/** Reads the save, repairing what it can. Any repair makes the status 'recovered'. */
export function loadSave(storage: Storage | null): { data?: SaveData; status: SaveStatus } {
  if (!storage) return { status: 'unavailable' }
  const result = read(storage)
  if (result.status === 'recovered') {
    try { storage.setItem(BACKUP_KEY, storage.getItem(SAVE_KEY) ?? '') } catch { /* nothing more we can do */ }
  }
  return result
}

function read(storage: Storage): { data?: SaveData; status: SaveStatus } {
  let raw: any
  try {
    const text = storage.getItem(SAVE_KEY)
    if (text === null) return { status: 'fresh' }
    raw = JSON.parse(text)
  } catch { return { status: 'recovered' } }
  let repaired = raw?.version !== SAVE_VERSION
  const fix = <T>(value: T, fixed: T) => { if (!Object.is(value, fixed)) repaired = true; return fixed }
  const unit = (v: unknown, lo = 0, hi = 1, fallback = (lo + hi) / 2): number =>
    fix<unknown>(v, typeof v === "number" && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : fallback) as number
  const counts = (v: any) => {
    const out: Record<string, number> = {}
    for (const [k, n] of Object.entries(v && typeof v === 'object' ? v : fix(v, {})))
      if (typeof n === 'number' && n > 0) out[k] = Math.floor(n); else repaired = true
    return out
  }
  const residents: Resident[] = []
  for (const r of Array.isArray(raw?.residents) ? raw.residents : fix(raw?.residents, [])) {
    if (typeof r?.id !== 'string' || !ID_PATTERN.test(r.id) || typeof r?.name !== 'string' || !r.name.trim() || residents.some(o => o.id === r.id)) {
      repaired = true; continue
    }
    const a = r.appearance ?? {}, t = r.temperament ?? {}, n = r.needs ?? {}
    const journal = (Array.isArray(r.journal) ? r.journal : fix(r.journal, []))
      .filter((m: any) => typeof m?.text === 'string' && typeof m?.time === 'number' || (repaired = true, false))
    if (journal.length > 6) repaired = true
    residents.push({
      id: r.id, name: fix(r.name, r.name.trim().slice(0, 20).trim()),
      appearance: {
        coat: fix(a.coat, COATS.includes(a.coat) ? a.coat : 'ginger'),
        collar: fix(a.collar, /^#[0-9a-f]{6}$/i.test(a.collar) ? a.collar : '#c9773a'),
        size: unit(a.size, .85, 1.15, 1),
      },
      paw: fix(r.paw, r.paw === 'left' ? 'left' : 'right'),
      temperament: { playful: unit(t.playful), social: unit(t.social), lazy: unit(t.lazy) },
      needs: { hunger: unit(n.hunger), fatigue: unit(n.fatigue), contact: unit(n.contact), curiosity: unit(n.curiosity) },
      affinity: Object.fromEntries(Object.entries(r.affinity && typeof r.affinity === 'object' ? r.affinity : fix(r.affinity, {}))
        .map(([k, v]) => [k, unit(v, -1, 1, 0)])),
      journal: journal.slice(-6).map((m: any) => ({ time: m.time, text: m.text })),
      places: counts(r.places), companions: counts(r.companions), toys: counts(r.toys),
    })
  }
  if (!residents.length) return { status: 'recovered' }
  const ids = new Set(residents.map(r => r.id))
  for (const r of residents) for (const k of Object.keys(r.affinity)) if (!ids.has(k)) { delete r.affinity[k]; repaired = true }
  for (const r of residents) for (const k of Object.keys(r.companions)) if (!ids.has(k)) { delete r.companions[k]; repaired = true }
  const listed: unknown[] = Array.isArray(raw.active) ? raw.active : fix(raw.active, [])
  let active = [...new Set(listed.filter((id): id is string => typeof id === 'string' && ids.has(id)))].slice(0, 100)
  if (active.length !== listed.length) repaired = true
  if (!active.length) active = [residents[0].id]
  const s = raw.settings ?? {}
  // Fields added after a save was written take their defaults without counting as a repair.
  const added = <T>(v: unknown, ok: boolean, fallback: T): T => v === undefined ? fallback : ok ? v as T : fix(v as T, fallback)
  const settings: Settings = {
    speed: fix(s.speed, [1, .5, .25].includes(s.speed) ? s.speed : 1),
    reduced: fix(s.reduced, s.reduced === true),
    time: added(s.time, ['local', 'manual', 'accelerated'].includes(s.time), DEFAULT_SETTINGS.time),
    hour: s.hour === undefined ? DEFAULT_SETTINGS.hour : unit(s.hour, 0, 24, 12),
    weather: added(s.weather, WEATHERS.includes(s.weather), DEFAULT_SETTINGS.weather),
    lights: added(s.lights, typeof s.lights === 'boolean', true),
    quiet: added(s.quiet, typeof s.quiet === 'boolean', false),
    muted: added(s.muted, typeof s.muted === 'boolean', false),
  }
  const tornRaw: unknown[] = Array.isArray(raw.world?.torn) ? raw.world.torn : raw.world === undefined ? [] : fix(raw.world?.torn, [])
  const torn = [...new Set(tornRaw.filter((t): t is string => typeof t === 'string' && (PLUSH_IDS as readonly string[]).includes(t)))]
  if (torn.length !== tornRaw.length) repaired = true
  // A layout written before rearranging existed is simply the default room.
  const saved = raw.world?.layout
  const layout = saved === undefined ? DEFAULT_LAYOUT.map(p => ({ ...p }))
    : isLayout(saved) && !layoutProblem(saved) ? saved.map(({ id, x, z, turn }) => ({ id, x, z, turn }))
    : fix(saved, DEFAULT_LAYOUT.map(p => ({ ...p })))
  return { data: { version: 1, active, residents, settings, world: { torn, layout } }, status: repaired ? 'recovered' : 'ok' }
}
