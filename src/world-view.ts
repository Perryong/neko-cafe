import * as THREE from 'three'
import type { createSimulation } from './simulation'

type Simulation = ReturnType<typeof createSimulation>
const WINDOW = { x: -5.9, y: 2.53, z: -.35, w: 5.55, h: 2.03 }

/** Light, sky, weather and room objects drawn from the simulation's environment. */
export function createWorldView(scene: THREE.Scene, renderer: THREE.WebGLRenderer, sim: Simulation) {
  const env = sim.env
  const hemi = new THREE.HemisphereLight(0xfff6e5, 0xd0b89c, 2.0)
  const sun = new THREE.DirectionalLight(0xffecd0, 3.1)
  sun.position.set(3, 13, 6)
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048)
  Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, near: 1, far: 35 })
  sun.shadow.normalBias = .028; sun.shadow.bias = -.00018
  // Warm lamp light for evenings with the lights on.
  const lamps = new THREE.PointLight(0xffc98a, 0, 14, 1.4); lamps.position.set(-1, 3.4, -1.5)
  scene.add(hemi, sun, lamps)

  const mat = (color: string | number, extra: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: .8, ...extra })
  const basic = (color: string | number, opacity: number) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false })

  // Sky tint over the painted garden, then rain streaks in front of the glass.
  const tint = new THREE.Mesh(new THREE.PlaneGeometry(WINDOW.w, WINDOW.h), basic(0x000000, 0))
  tint.position.set(WINDOW.x - .01, WINDOW.y, WINDOW.z); tint.rotation.y = Math.PI / 2
  scene.add(tint)
  const drops = 180, rainGeo = new THREE.BufferGeometry(), rainPos = new Float32Array(drops * 6), seeds = new Float32Array(drops * 2)
  for (let i = 0; i < drops; i++) { seeds[i * 2] = Math.random(); seeds[i * 2 + 1] = Math.random() }
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3))
  const rain = new THREE.LineSegments(rainGeo, new THREE.LineBasicMaterial({ color: 0xdfe9f2, transparent: true, opacity: .55 }))
  scene.add(rain)

  const patch = new THREE.Mesh(new THREE.CircleGeometry(1, 40), basic(0xfff1c8, .32))
  patch.rotation.x = -Math.PI / 2; patch.position.y = .03
  scene.add(patch)

  // Fixed room objects: water bowl and litter tray.
  const water = new THREE.Group()
  water.add(new THREE.Mesh(new THREE.CylinderGeometry(.22, .19, .08, 24), mat('#c9d8dc')))
  const surface = new THREE.Mesh(new THREE.CircleGeometry(.18, 24), mat('#7fb0c9', { roughness: .1 }))
  surface.rotation.x = -Math.PI / 2; surface.position.y = .045; water.add(surface)
  // Built where they stand in the default room; the stage moves them with the layout.
  water.position.set(-3.15, .04, -1.45); water.userData.piece = 'water'
  const tray = new THREE.Group()
  tray.add(new THREE.Mesh(new THREE.BoxGeometry(.75, .14, .55), mat('#8aa39b')))
  const litter = new THREE.Mesh(new THREE.BoxGeometry(.66, .02, .46), mat('#e8dcc2', { roughness: 1 }))
  litter.position.y = .065; tray.add(litter)
  tray.position.set(5.15, .07, 3.8); tray.userData.piece = 'litter'
  scene.add(water, tray)

  // Shelf props, each with an intact and a fallen look.
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(.07, .055, .13, 16), mat('#f4efe4'))
  const shards = new THREE.Group()
  for (let i = 0; i < 4; i++) {
    const s = new THREE.Mesh(new THREE.TetrahedronGeometry(.045), mat('#f4efe4'))
    s.position.set(Math.sin(i * 2.1) * .13, .02, Math.cos(i * 2.1) * .11); s.rotation.set(i, i * 2, 0); shards.add(s)
  }
  const yarn = new THREE.Mesh(new THREE.SphereGeometry(.1, 14, 10), mat('#b0505a', { roughness: 1 }))
  const plant = new THREE.Group()
  plant.add(new THREE.Mesh(new THREE.CylinderGeometry(.08, .06, .13, 14), mat('#c26f4a')))
  for (let i = 0; i < 5; i++) {
    const leaf = new THREE.Mesh(new THREE.ConeGeometry(.03, .2, 5), mat('#5d8a5b'))
    leaf.position.set(Math.sin(i * 1.3) * .03, .15, Math.cos(i * 1.3) * .03); leaf.rotation.set(Math.sin(i) * .5, 0, Math.cos(i) * .5); plant.add(leaf)
  }
  const soil = new THREE.Mesh(new THREE.CircleGeometry(.22, 18), mat('#5a4030', { roughness: 1 }))
  soil.rotation.x = -Math.PI / 2
  const propMeshes = { cup, shards, yarn, plant, soil }
  for (const m of Object.values(propMeshes)) { m.traverse(o => { o.castShadow = true }); scene.add(m) }

  const markGeo = new THREE.BoxGeometry(.01, .16, .012), markMat = mat('#4a3424')
  const markPool: THREE.Mesh[] = []

  // Plush pieces created by tears.
  const tails = new Map<string, THREE.Object3D>()
  const soft = (color: string) => mat(color, { roughness: .95 })
  function tailMesh(id: string) {
    let m = tails.get(id)
    if (!m) {
      m = new THREE.Mesh(new THREE.ConeGeometry(.09, .16, 5), soft(id.startsWith('fish') ? '#e3a35a' : '#d9a19a'))
      m.rotation.x = Math.PI / 2; m.castShadow = true
      tails.set(id, m); scene.add(m)
    }
    return m
  }

  // Eye glints for cats in the dark.
  const glintGeo = new THREE.SphereGeometry(.028, 8, 6), glintMat = new THREE.MeshBasicMaterial({ color: 0xd8f27a })
  function glints(group: THREE.Group) {
    if (!group.userData.glints) {
      const rig = group.userData.rig as Record<string, THREE.Bone>
      group.userData.glints = [-1, 1].map(s => {
        const g = new THREE.Mesh(glintGeo, glintMat); g.position.set(0, 0, .03); rig['eye' + s].add(g); return g
      })
    }
    return group.userData.glints as THREE.Mesh[]
  }

  const sky = new THREE.Color(), toCamera = new THREE.Vector3(), facing = new THREE.Vector3()
  let windowColor = '#000000', exposure = 1.18
  function skyColor(h: number) {
    if (env.dark() || h < 5 || h > 20) return { color: '#14203a', opacity: .82 }
    if (h < 7 || h > 17.5) return { color: '#e0864a', opacity: .4 }
    if (env.weather === 'stormy') return { color: '#36414e', opacity: .68 }
    if (env.weather === 'rainy') return { color: '#66788a', opacity: .52 }
    if (env.weather === 'cloudy') return { color: '#9aa3a8', opacity: .34 }
    return { color: '#ffffff', opacity: 0 }
  }

  return {
    update(time: number, camera: THREE.Camera, cats: { id: string; group: THREE.Group; heading: number }[]) {
      const d = env.daylight(), lit = env.lights ? 1 : 0, flash = env.flash
      sun.intensity = 3.1 * d
      hemi.intensity = .25 + 1.75 * d + lit * .6 * (1 - d) + flash * 2.2
      lamps.intensity = lit * 9 * (1 - d)
      exposure = env.dark() ? .3 : 1.18 * (.6 + .4 * Math.max(d, lit))
      renderer.toneMappingExposure = exposure + flash * .8

      const s = skyColor(env.hour)
      sky.set(s.color); (tint.material as THREE.MeshBasicMaterial).color.copy(sky)
      ;(tint.material as THREE.MeshBasicMaterial).opacity = Math.min(1, s.opacity + flash * .3)
      windowColor = s.opacity ? s.color : 'clear'

      const wet = env.weather === 'rainy' || env.weather === 'stormy'
      rain.visible = wet
      if (wet) {
        const fall = env.weather === 'stormy' ? 7 : 5
        for (let i = 0; i < drops; i++) {
          const z = WINDOW.z - WINDOW.w / 2 + seeds[i * 2] * WINDOW.w
          const y = WINDOW.y + WINDOW.h / 2 - ((seeds[i * 2 + 1] * WINDOW.h + time * fall) % WINDOW.h)
          rainPos.set([WINDOW.x + .005, y, z, WINDOW.x + .005, Math.max(WINDOW.y - WINDOW.h / 2, y - .16), z + .03], i * 6)
        }
        rainGeo.attributes.position.needsUpdate = true
      }

      const p = env.sunPatch()
      patch.visible = !!p
      if (p) { patch.position.x = p.x; patch.position.z = p.z; patch.scale.setScalar(p.radius) }

      const dark = env.dark()
      for (const c of cats) {
        const g = glints(c.group)
        c.group.getWorldPosition(toCamera); camera.getWorldPosition(facing)
        toCamera.subVectors(facing, toCamera).setY(0).normalize()
        const show = dark && Math.sin(c.heading) * toCamera.x + Math.cos(c.heading) * toCamera.z > .3
        for (const m of g) m.visible = show
      }

      for (const prop of sim.props) {
        const fallen = prop.state !== 'shelf'
        if (prop.id === 'cup') { cup.visible = !fallen; shards.visible = fallen; (fallen ? shards : cup).position.set(prop.x, prop.y + (fallen ? 0 : .065), prop.z) }
        if (prop.id === 'yarn') { yarn.position.set(prop.x, prop.y + .1, prop.z); yarn.rotation.z = -prop.x * 4 }
        if (prop.id === 'plant') {
          soil.visible = prop.state === 'spilled'
          plant.position.set(prop.x, prop.y + (fallen ? .08 : .065), prop.z); plant.rotation.z = fallen ? Math.PI / 2 : 0
          soil.position.set(prop.x + .1, .015, prop.z)
        }
      }

      while (markPool.length < sim.marks.length) { const m = new THREE.Mesh(markGeo, markMat); scene.add(m); markPool.push(m) }
      markPool.forEach((m, i) => {
        const mark = sim.marks[i]
        m.visible = !!mark
        if (mark) { m.position.set(mark.x, mark.y, mark.z); m.rotation.x = .3 }
      })

      for (const t of sim.toys) if (t.id.endsWith('-tail')) {
        const m = tailMesh(t.id), h = t.holder ? sim.cats.find(c => c.id === t.holder) : undefined
        m.position.set(t.x, h ? h.y + .42 : .09, t.z)
      }
    },
    /** Whether a plush has been torn, so the stage can shorten its body. */
    torn: (id: string) => sim.torn.includes(id),
    look() {
      return { exposure: Math.round(exposure * 100) / 100, windowColor, rain: rain.visible, sunPatch: patch.visible, flash: env.flash }
    },
  }
}
