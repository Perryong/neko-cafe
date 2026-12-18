import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { createCat, jointPositions, poseCat } from './cats'
import { BLOCK, CLIPS, FPS, clipLength, sampleClip, type ClipCat, type ClipName } from './clips'
import { icon } from './icons'

const PAWS = ['pawFL', 'pawFR', 'pawHL', 'pawHR'] as const
const CONTACT = .03
const LOOKS = [{ coat: 'ginger', collar: '#3c6e8f', size: 1 }, { coat: 'tuxedo', collar: '#b8433a', size: 1 }] as const

function pose(group: THREE.Group, c: ClipCat) {
  group.position.set(c.x, c.y, c.z); group.rotation.y = c.heading
  poseCat(group, c.activity, c.time, 0, c)
  return jointPositions(group)
}
const round = (v: THREE.Vector3) => [v.x, v.y, v.z].map(n => Math.round(n * 1000) / 1000)

/** Full-screen motion study: scripted clips on a grid, stepped frame by frame. */
export function openViewer(host: HTMLElement, onExit: () => void) {
  const dialog = document.createElement('dialog')
  dialog.className = 'viewer'
  dialog.setAttribute('aria-label', 'Motion viewer')
  dialog.innerHTML = `
  <header><h2>Motion viewer</h2><button class="exit">${icon('x')}<span>Back to café</span></button></header>
  <div class="view"><p class="legend" hidden></p><p class="angles" hidden></p></div>
  <div class="controls">
    <label>Clip <select class="clip">${CLIPS.map(c => `<option value="${c}">${c}</option>`).join('')}</select></label>
    <button class="play"></button>
    <label>Speed <select class="speed"><option value="1">1×</option><option value=".5">½×</option><option value=".25">¼×</option></select></label>
    <button class="prev">${icon('chevron-left')}<span>Previous frame</span></button>
    <button class="next">${icon('chevron-right')}<span>Next frame</span></button>
    <input class="scrub" type="range" min="0" step="1" aria-label="Frame">
    <output class="readout"></output>
    <label class="toggle"><input class="o-paws" type="checkbox"> Paw contacts</label>
    <label class="toggle"><input class="o-paths" type="checkbox"> Shoulder and hip paths</label>
    <label class="toggle"><input class="o-joints" type="checkbox"> Hind-leg joints</label>
  </div>`
  host.append(dialog)
  const q = <T extends HTMLElement>(s: string) => dialog.querySelector<T>(s)!
  const view = q('.view'), clipSelect = q<HTMLSelectElement>('.clip'), speedSelect = q<HTMLSelectElement>('.speed')
  const play = q<HTMLButtonElement>('.play'), scrub = q<HTMLInputElement>('.scrub'), readout = q('.readout')
  const legend = q('.legend'), angles = q('.angles')
  const paws = q<HTMLInputElement>('.o-paws'), paths = q<HTMLInputElement>('.o-paths'), joints = q<HTMLInputElement>('.o-joints')

  const renderer = new THREE.WebGLRenderer({ antialias: true })
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
  renderer.outputColorSpace = THREE.SRGBColorSpace
  view.prepend(renderer.domElement)
  const scene = new THREE.Scene()
  scene.background = new THREE.Color('#f4ede2')
  scene.add(new THREE.HemisphereLight(0xffffff, 0xcbb9a2, 2.2))
  const key = new THREE.DirectionalLight(0xffffff, 2); key.position.set(3, 6, 4); scene.add(key)
  scene.add(new THREE.GridHelper(8, 32, 0xb9a891, 0xdacdbb))
  const block = new THREE.Mesh(new THREE.BoxGeometry(BLOCK.width, BLOCK.height, 1.2), new THREE.MeshStandardMaterial({ color: '#c79a6b', roughness: .9 }))
  block.position.set(BLOCK.x, BLOCK.height / 2, 0); scene.add(block)
  const camera = new THREE.PerspectiveCamera(35, 1, .1, 50)
  camera.position.set(.5, 2.4, 5.2)
  const controls = new OrbitControls(camera, renderer.domElement)
  controls.target.set(0, .45, 0); controls.enablePan = false; controls.update()
  const cats = LOOKS.map(look => { const g = createCat(look); scene.add(g); return g })

  // Overlays, rebuilt when the clip changes.
  const overlay = new THREE.Group(); scene.add(overlay)
  const live = new THREE.Group(); scene.add(live)
  const lineMat = (color: number) => new THREE.LineBasicMaterial({ color, depthTest: false, transparent: true })
  const FRONT = 0x3f9d5a, HIND = 0xc4453c, HOCK = 0x2bb5c9
  let prints: { frame: number; mesh: THREE.Mesh }[] = [], trails: THREE.Line[] = []
  const printGeo = new THREE.CircleGeometry(.035, 12)
  // Shared by every rebuild, so switching clips adds nothing new.
  const printMat = (color: number) => new THREE.MeshBasicMaterial({ color, depthTest: false, transparent: true, opacity: .85 })
  const frontPrint = printMat(FRONT), hindPrint = printMat(HIND)
  const shoulderTrail = lineMat(0xe0912f), hipTrail = lineMat(0x8a5bc4)
  const probe = createCat(LOOKS[0])

  let clip: ClipName = 'walk', frame = 0, playing = true, len = clipLength(clip)
  const groundAt = (x: number) => block.visible && Math.abs(x - BLOCK.x) <= BLOCK.width / 2 ? BLOCK.height : 0
  function build() {
    for (const t of trails) t.geometry.dispose()
    overlay.clear(); prints = []; trails = []
    len = clipLength(clip)
    block.visible = clip.startsWith('jump')
    const count = sampleClip(clip, 0).length
    cats.forEach((g, i) => { g.visible = i < count })
    joints.disabled = count !== 1
    if (joints.disabled) joints.checked = false
    const touching = new Set<string>(), trailPts: THREE.Vector3[][] = []
    for (let f = 0; f < len; f++) sampleClip(clip, f).forEach((c, i) => {
      const j = pose(probe, c)
      for (const k of PAWS) {
        const id = `${i}${k}`, down = j[k].y - groundAt(j[k].x) < CONTACT
        if (down && !touching.has(id)) {
          const mesh = new THREE.Mesh(printGeo, k.startsWith('pawF') ? frontPrint : hindPrint)
          mesh.rotation.x = -Math.PI / 2; mesh.position.set(j[k].x, groundAt(j[k].x) + .004, j[k].z); mesh.renderOrder = 2
          overlay.add(mesh); prints.push({ frame: f, mesh })
        }
        down ? touching.add(id) : touching.delete(id)
      }
      const mid = (a: THREE.Vector3, b: THREE.Vector3) => a.clone().add(b).multiplyScalar(.5)
      ;(trailPts[i * 2] ??= []).push(mid(j.shoulderL, j.shoulderR)); (trailPts[i * 2 + 1] ??= []).push(mid(j.hipL, j.hipR))
    })
    trailPts.forEach((pts, n) => {
      const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), n % 2 ? hipTrail : shoulderTrail)
      line.renderOrder = 3; overlay.add(line); trails.push(line)
    })
    show()
  }

  const legGeo = new THREE.BufferGeometry(), legPos = new Float32Array(24)
  legGeo.setAttribute('position', new THREE.BufferAttribute(legPos, 3))
  const legs = new THREE.LineSegments(legGeo, lineMat(0x22313f)); legs.renderOrder = 4
  const hocks = [0, 1].map(() => { const m = new THREE.Mesh(new THREE.SphereGeometry(.022, 10, 8), new THREE.MeshBasicMaterial({ color: HOCK, depthTest: false })); m.renderOrder = 5; return m })
  live.add(legs, ...hocks)

  const angle = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) =>
    Math.round(THREE.MathUtils.radToDeg(a.clone().sub(b).angleTo(c.clone().sub(b))))

  let poseText = ''
  function show() {
    const sample = sampleClip(clip, frame)
    const js = sample.map((c, i) => pose(cats[i], c))
    poseText = JSON.stringify(Object.fromEntries(Object.entries(js[0]).map(([k, v]) => [k, round(v)])))
    scrub.max = String(len - 1); scrub.value = String(frame)
    readout.textContent = `${frame + 1} / ${len}`
    play.innerHTML = playing ? `${icon('pause')}<span>Pause</span>` : `${icon('play')}<span>Play</span>`
    for (const p of prints) p.mesh.visible = paws.checked && p.frame <= frame
    for (const t of trails) t.visible = paths.checked
    legend.hidden = !paws.checked
    if (paws.checked) legend.textContent = PAWS.map(k => `${k.slice(3)} ${js[0][k].y - groundAt(js[0][k].x) < CONTACT ? '●' : '○'}`).join(' ')
    angles.hidden = !joints.checked; live.visible = joints.checked
    if (joints.checked) {
      const j = js[0], text: string[] = []
      ;(['L', 'R'] as const).forEach((s, i) => {
        legPos.set([...round(j[`hip${s}`]), ...round(j[`hock${s}`]), ...round(j[`hock${s}`]), ...round(j[`toe${s}`])], i * 12)
        hocks[i].position.copy(j[`hock${s}`])
        text.push(`Hock ${s} ${angle(j[`hip${s}`], j[`hock${s}`], j[`toe${s}`])}°`)
      })
      legGeo.attributes.position.needsUpdate = true
      angles.textContent = text.join(' · ')
    }
  }
  const step = (by: number) => { playing = false; frame = ((frame + by) % len + len) % len; show() }
  q('.prev').addEventListener('click', () => step(-1))
  q('.next').addEventListener('click', () => step(1))
  play.addEventListener('click', () => { playing = !playing; show() })
  clipSelect.addEventListener('change', () => { clip = clipSelect.value as ClipName; frame = 0; build() })
  scrub.addEventListener('input', () => { playing = false; frame = Number(scrub.value); show() })
  for (const box of [paws, paths, joints]) box.addEventListener('change', show)
  dialog.addEventListener('keydown', e => {
    const t = e.target as HTMLElement
    const native = t instanceof HTMLSelectElement || (t instanceof HTMLInputElement && t.type === 'range')
    if ((e.key === 'ArrowRight' || e.key === 'ArrowLeft') && !native) { e.preventDefault(); step(e.key === 'ArrowRight' ? 1 : -1) }
    if (e.key === ' ' && !(native || t instanceof HTMLButtonElement || t instanceof HTMLInputElement)) { e.preventDefault(); playing = !playing; show() }
  })
  // Exit synchronously: the dialog's own close event arrives a task later.
  dialog.addEventListener('cancel', e => { e.preventDefault(); close() })
  dialog.addEventListener('close', () => close())
  q('.exit').addEventListener('click', () => close())

  let last = performance.now(), acc = 0
  renderer.setAnimationLoop(now => {
    const dt = Math.min((now - last) / 1000, .1); last = now
    const w = view.clientWidth, h = view.clientHeight
    if (renderer.domElement.width !== Math.floor(w * renderer.getPixelRatio())) { renderer.setSize(w, h); camera.aspect = w / h; camera.zoom = Math.min(1, w / h * 1.1); camera.updateProjectionMatrix() }
    if (playing) {
      acc += dt * FPS * Number(speedSelect.value)
      if (acc >= 1) { frame = (frame + Math.floor(acc)) % len; acc %= 1; show() }
    }
    controls.update(); renderer.render(scene, camera)
  })

  let closed = false
  function close() {
    if (closed) return
    closed = true
    if (dialog.open) dialog.close()
    renderer.setAnimationLoop(null); controls.dispose(); renderer.dispose(); renderer.forceContextLoss()
    dialog.remove(); onExit()
  }
  build()
  dialog.showModal()
  return {
    close,
    state: () => ({ clip, frame, playing, pose: poseText, memory: { ...renderer.info.memory } }),
  }
}
