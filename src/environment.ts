import type { Point } from './layout'

export type Weather = 'clear'|'cloudy'|'rainy'|'stormy'
export type TimeMode = 'local'|'manual'|'accelerated'
export interface EnvSettings { time: TimeMode; hour: number; weather: Weather; lights: boolean }
export interface Environment extends EnvSettings {
  thunder: number
  flash: number
  step(dt: number): void
  strike(): void
  daylight(): number
  dark(): boolean
  sunPatch(): (Point & { radius: number }) | undefined
}
export const WEATHERS: Weather[] = ['clear','cloudy','rainy','stormy']
const WEATHER_LIGHT: Record<Weather, number> = { clear: 1, cloudy: .55, rainy: .35, stormy: .25 }
/** One in-game hour per 15 s of simulation time. */
const ACCELERATED_HOUR = 15

export function createEnvironment(seed: number, settings: Partial<EnvSettings> = {}, now = () => new Date()): Environment {
  let state = (seed * 747796405 + 2891336453) >>> 0
  const random = () => { state = (Math.imul(1664525, state) + 1013904223) >>> 0; return state / 4294967296 }
  const clock = () => { const d = now(); return d.getHours() + d.getMinutes() / 60 }
  let nextStrike = 12 + random() * 18
  const env: Environment = {
    time: settings.time ?? 'local',
    hour: settings.hour ?? clock(),
    weather: settings.weather ?? 'clear',
    lights: settings.lights ?? true,
    thunder: 0,
    flash: 0,
    step(dt) {
      if (env.time === 'local') env.hour = clock()
      else if (env.time === 'accelerated') env.hour = (env.hour + dt / ACCELERATED_HOUR) % 24
      env.flash = Math.max(0, env.flash - dt / .4)
      if (env.weather !== 'stormy') return
      if ((nextStrike -= dt) <= 0) env.strike()
    },
    strike() {
      env.thunder++
      env.flash = 1
      nextStrike = 12 + random() * 18
    },
    daylight() {
      // Smooth sun curve: up at 6:00, full 9:00–15:00, down by 18:00.
      const h = env.hour, sun = h <= 6 || h >= 18 ? 0 : h < 9 ? (h - 6) / 3 : h > 15 ? (18 - h) / 3 : 1
      return sun * WEATHER_LIGHT[env.weather]
    },
    dark() { return !env.lights && env.daylight() < .3 },
    sunPatch() {
      if (env.weather !== 'clear' || env.daylight() <= .4) return undefined
      // The patch below the window slides across the floor as the sun moves.
      return { x: -3.9 + (env.hour - 6) * .15, z: -.2, radius: .75 }
    },
  }
  return env
}
