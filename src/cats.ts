import type { Appearance } from './residents'
import * as THREE from 'three'

type Vec = [number, number, number]
type Pigment = string | ((x: number, y: number, z: number) => string)
type Joint = { name: string; point: Vec; parent: string }
type Rig = Record<string, THREE.Bone>

const palettes = {
  ginger: { fur: '#df944f', dark: '#a75933', milk: '#fff0cc', iris: '#899b68' },
  tuxedo: { fur: '#36383d', dark: '#282a2c', milk: '#fff5e3', iris: '#c9ae5f' },
  cream: { fur: '#ecdbb9', dark: '#ae886c', milk: '#fff4db', iris: '#7dabb0' },
  tabby: { fur: '#96908a', dark: '#595650', milk: '#e7dccc', iris: '#a5ae79' },
  calico: { fur: '#f7e9ce', dark: '#45403c', milk: '#fff2d7', iris: '#a8a46b' },
}
type Coat = keyof typeof palettes
const joints: Joint[] = []
function joint(name: string, point: Vec, parent = 'body') {
  joints.push({ name, point, parent })
}
joint('body', [0, .48, 0], '')
joint('head', [0, .66, .32])
for (const side of [-1, 1]) {
  joint('ear' + side, [side * .19, .91, .36], 'head')
  joint('eye' + side, [side * .123, .811, .668], 'head')
  for (const front of [false, true]) {
    const leg = (front ? 'front' : 'hind') + side
    joint(leg, [side * .143, .45, front ? .257 : -.27])
    joint(leg + 'Paw', [side * .143, .18, front ? .26 : -.3], leg)
  }
}

const tailPoints: Vec[] = [
  [0, .49, -.36], [.035, .57, -.57], [.08, .72, -.71], [.12, .91, -.76],
  [.13, 1.075, -.73], [.084, 1.16, -.655], [.025, 1.16, -.59],
]
tailPoints.forEach((p, i) => joint('tail' + i, p, i ? 'tail' + (i - 1) : 'body'))

const ellipsoid = new THREE.SphereGeometry(1, 32, 20)
const small = new THREE.SphereGeometry(1, 14, 10)
const coatGeometry = new Map<Coat, THREE.BufferGeometry>()
const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .88 })
const colors = new Map<string, THREE.Color>()
function color(name: string) {
  let c = colors.get(name)
  if (!c) { c = new THREE.Color(name); colors.set(name, c) }
  return c
}
function vector(v: Vec) { return new THREE.Vector3(...v) }

function buildCat(coat: Coat) {
  const palette = palettes[coat]
  const pos: number[] = [], normals: number[] = [], rgb: number[] = [], indices: number[] = []
  const bones: number[] = [], weights: number[] = []
  const boneIds = new Map(joints.map((j, i) => [j.name, i]))
  const matrix = new THREE.Matrix4(), normalMatrix = new THREE.Matrix3()
  const vertex = new THREE.Vector3(), normal = new THREE.Vector3()
  function part(bone: string, geo: THREE.BufferGeometry, pigment: Pigment, offset: Vec = [0, 0, 0], scale: Vec = [1, 1, 1], tilt: Vec = [0, 0, 0]) {
    matrix.compose(vector(offset), new THREE.Quaternion().setFromEuler(new THREE.Euler(...tilt)), vector(scale))
    normalMatrix.getNormalMatrix(matrix)
    const p = geo.attributes.position, n = geo.attributes.normal
    const start = pos.length / 3
    for (let i = 0; i < p.count; i++) {
      vertex.fromBufferAttribute(p, i)
      const tint = color(typeof pigment === 'string' ? pigment : pigment(vertex.x, vertex.y, vertex.z))
      vertex.applyMatrix4(matrix)
      normal.fromBufferAttribute(n, i).applyNormalMatrix(normalMatrix)
      pos.push(vertex.x, vertex.y, vertex.z)
      normals.push(normal.x, normal.y, normal.z)
      rgb.push(tint.r, tint.g, tint.b)
      bones.push(boneIds.get(bone)!, 0, 0, 0)
      weights.push(1, 0, 0, 0)
    }
    if (geo.index) {
      for (let i = 0; i < geo.index.count; i++) indices.push(start + geo.index.getX(i))
    } else for (let i = 0; i < p.count; i++) indices.push(start + i)
  }
  function orb(b: string, p: Vec, s: Vec, col: Pigment, tilt: Vec = [0, 0, 0]) {
    part(b, typeof col === 'function' ? ellipsoid : small, col, p, s, tilt)
  }
  function stroke(b: string, points: Vec[], radius: number, col: string) {
    const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(vector)), 8, radius, 5, false)
    part(b, g, col)
    g.dispose()
  }
  function fur(region: 'body' | 'head' | 'leg'): Pigment {
    return (x, y, z) => {
      if (coat === 'calico') {
        if (region === 'head') {
          if (x > .20 + .18 * Math.sin(y * 3) && y > -.2) return '#c18446'
          if (x < -.18 - .22 * z && y > .03 + z * .09) return palette.dark
        } else if (region === 'body') {
          const patch = Math.sin(z * 4.8 + x * 2.7) + .55 * Math.cos(y * 5.4 - x * 3)
          if (y > -.55 && patch > .42) return palette.dark
          if (y > -.37 && patch < -.24) return '#c68242'
        }
        return palette.fur
      }
      if (coat === 'tuxedo') {
        if (region === 'head' && z > .48 && (y < -.2 || Math.abs(x + .035) < (.21 - y * .3))) return palette.milk
        if (region === 'body' && z > .47 && y < .1 + z * .49 - x * x) return palette.milk
        return palette.fur
      }
      if (coat === 'cream') {
        if (region === 'head' && z > .6 && y < .24 && Math.abs(x) < .52 - y * .18) return '#cba88b'
        return palette.fur
      }
      if (region === 'head') {
        if (z > .3 && y < -.28) return palette.milk
        if (y > .32 && z > .1 && Math.cos(x * 19 + y * 2.5) > .6 && Math.abs(x) < .7) return palette.dark
        if (Math.abs(x) > .72 && z > .10 && Math.cos(y * 17 + z * 5) > .72) return palette.dark
      } else if (region === 'body') {
        if (y < -.47 && z > -.55) return palette.milk
        if (y > -.2 + .16 * Math.sin(z * 14) && Math.cos(z * 19 + y * 1.8 + x * .8) > .54) return palette.dark
      }
      return palette.fur
    }
  }
  orb('body', [0, .414, -.05], [.248, .251, .487], fur('body'), [-.09, 0, 0])
  orb('body', [0, .516, .216], [.213, .274, .208], fur('body'), [.20, 0, 0])
  orb('head', [0, .781, .426], [.299, .255, .254], fur('head'))
  const earOuter = coat === 'cream' ? palette.dark : palette.fur
  for (const s of [-1, 1]) {
    const ear = 'ear' + s, eye = 'eye' + s
    const earColor = coat === 'calico' ? (s < 0 ? palette.dark : '#c18446') : earOuter
    // Stacked elliptical cross sections give each pinna a rounded edge and a cupped front.
    const outline = [[0, .115, .080], [.07, .113, .061], [.135, .085, .047], [.20, .05, .029], [.246, .018, .014], [.255, .003, .003]]
    const ep: number[] = [], ec: number[] = []
    for (let r = 0; r < outline.length; r++) {
      const [h, w, d] = outline[r]
      for (let i = 0; i < 16; i++) {
        const a = Math.PI * i / 8
        ep.push(s * (.184 + h * .28) + w * Math.cos(a), .908 + h, .37 - h * .18 + d * Math.sin(a))
        if (r) {
          const k = (r - 1) * 16 + i, next = (r - 1) * 16 + (i + 1) % 16
          ec.push(k, k + 16, next, next, k + 16, next + 16)
        }
      }
    }
    const surface = new THREE.BufferGeometry()
    surface.setAttribute('position', new THREE.Float32BufferAttribute(ep, 3)); surface.setIndex(ec)
    surface.computeVertexNormals(); part(ear, surface, earColor); surface.dispose()
    const inset = new THREE.Shape()
    inset.moveTo(-.072, .025)
    inset.quadraticCurveTo(-.07, .073, s * .05 - .013, .192)
    inset.quadraticCurveTo(s * .05, .216, s * .05 + .012, .186)
    inset.quadraticCurveTo(.088, .063, .072, .025)
    inset.quadraticCurveTo(0, -.003, -.072, .025)
    const inner = new THREE.ShapeGeometry(inset)
    part(ear, inner, '#dca89c', [s * .184, .938, .454], [1, 1, 1], [-.45, 0, 0]); inner.dispose()
    orb('head', [s * .082, .726, .64], [.093, .068, .069], palette.milk)
    orb(eye, [s * .128, .815, .643], [.051, .056, .025], '#463c34', [0, s * .41, -s * .12])
    orb(eye, [s * .133, .819, .655], [.043, .046, .021], palette.iris, [0, s * .41, -s * .12])
    orb(eye, [s * .133, .82, .675], [.022, .041, .012], '#302c29', [0, s * .41, 0])
    orb(eye, [s * .133 - .009, .837, .686], [.010, .010, .005], '#fff9e4')
    stroke('head', [[0,.724,.699],[s*.025,.708,.702],[s*.046,.712,.7]], .004, '#896e60')
    for (let w = 0; w < 3; w++) {
      stroke('head', [[s * .113,.737 - w * .012,.7],[s * .216,.746 - w * .022,.707],[s * (.324 + w * .01),.773 - w * .034,.683]], .0023, '#ddcbb3')
    }
    for (const front of [true, false]) {
      const leg = (front ? 'front' : 'hind') + s
      const z = front ? .26 : -.29
      const legCol = coat === 'calico' && s === -1 && !front ? '#c18446' : palette.fur
      orb(leg, [s * .147, .317, z], [front ? .069 : .105, .16, front ? .074 : .126], legCol, [front ? -.04 : -.22, 0, 0])
      orb(leg + 'Paw', [s * .143, .147, z - .008], [.063, .116, .064], legCol)
      orb(leg + 'Paw', [s * .143, .056, z + .024], [.075, .054, .099], palette.milk)
    }
  }
  orb('head', [0,.753,.703], [.043,.027,.024], '#ae7468')
  orb('head', [0,.694,.635], [.067,.046,.060], palette.milk)

  const spine = new THREE.CatmullRomCurve3(tailPoints.map(vector))
  const tail = new THREE.TubeGeometry(spine, 36, 1, 10, false)
  const centers = spine.getSpacedPoints(36)
  const p = tail.attributes.position, n = tail.attributes.normal
  const start = pos.length / 3
  part('body', tail, palette.fur)
  for (let i = 0; i < p.count; i++) {
    const row = Math.floor(i / 11), t = row / 36, u = spine.getUtoTmapping(t, 0)
    const k = start + i, radius = .071 - .029 * t
    normal.fromBufferAttribute(n, i)
    vertex.copy(centers[row]).addScaledVector(normal, radius)
    pos.splice(k * 3, 3, vertex.x, vertex.y, vertex.z)
    const f = u * (tailPoints.length - 1), a = Math.min(Math.floor(f), tailPoints.length - 2)
    bones[k * 4] = boneIds.get('tail' + a)!
    bones[k * 4 + 1] = boneIds.get('tail' + (a + 1))!
    weights[k * 4] = 1 - (f - a); weights[k * 4 + 1] = f - a
    const dark = t > .84 || ((coat === 'ginger' || coat === 'tabby') && Math.cos(t * 29) > .25)
    const c = color(dark ? palette.dark : coat === 'calico' ? '#bd814e' : palette.fur)
    rgb.splice(k * 3, 3, c.r, c.g, c.b)
  }
  tail.dispose()
  orb('tail6', tailPoints[6], [.042,.042,.042], palette.dark)
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(rgb, 3))
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(bones, 4))
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weights, 4))
  g.setIndex(indices)
  return g
}

const collarGeometry = new THREE.TorusGeometry(.165, .026, 6, 20)
const collarMaterials = new Map<string, THREE.MeshStandardMaterial>()
const bellGeometry = new THREE.SphereGeometry(.035, 8, 6)
const bellMaterial = new THREE.MeshStandardMaterial({ color: '#d8b45a', metalness: .6, roughness: .35 })

export function createCat(appearance: Appearance): THREE.Group {
  const coat = appearance.coat
  const key: Coat = Object.hasOwn(palettes, coat) ? coat as Coat : 'ginger'
  let g = coatGeometry.get(key)
  if (!g) { g = buildCat(key); coatGeometry.set(key, g) }
  const mesh = new THREE.SkinnedMesh(g, paint)
  mesh.castShadow = true
  mesh.receiveShadow = true
  const rig: Rig = {}
  for (const { name, point, parent } of joints) {
    const b = new THREE.Bone()
    b.name = name
    b.position.copy(vector(point))
    if (parent) {
      b.position.sub(vector(joints.find(j => j.name === parent)!.point))
      rig[parent].add(b)
    } else mesh.add(b)
    rig[name] = b
  }
  mesh.bind(new THREE.Skeleton(Object.values(rig)))
  mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0,.55,0), 1.28)
  const group = new THREE.Group()
  group.userData.rig = rig
  if (key === 'cream') mesh.scale.set(.94,.97,.95)
  if (key === 'tabby') mesh.scale.set(1.05,1.01,1.03)
  group.add(mesh)
  let collarMat = collarMaterials.get(appearance.collar)
  if (!collarMat) { collarMat = new THREE.MeshStandardMaterial({ color: appearance.collar, roughness: .6 }); collarMaterials.set(appearance.collar, collarMat) }
  const collar = new THREE.Mesh(collarGeometry, collarMat)
  collar.position.set(0, -.02, .03); collar.rotation.x = -.45
  const bell = new THREE.Mesh(bellGeometry, bellMaterial)
  bell.position.set(0, -.19, .1)
  rig.head.add(collar, bell)
  group.scale.setScalar(appearance.size)
  return group
}

/** Time is simulation time in seconds, phase is a stable offset for this resident. */
const aliases: Record<string, string> = {
  carrying: 'walking', chasing: 'running', socializing: 'grooming', tugging: 'playing', swatting: 'playing',
}
export interface PoseOptions { paw?: 'left'|'right'; progress?: number; variant?: number }
type Leg = { swing: number; paw: number }

/**
 * Pose the shared rig. Time is simulation time in seconds, phase a stable per-cat offset.
 * The cat faces +z, so its left side is +x (side +1).
 */
export function poseCat(group: THREE.Group, rawActivity: string, time: number, phase: number, opts: PoseOptions = {}): void {
  const activity = aliases[rawActivity] ?? rawActivity
  const r = group.userData.rig as Rig
  const t = time + phase
  const breath = Math.sin(t * 2.5)
  const running = activity === 'running', moving = running || activity === 'walking'
  const stride = t * (running ? 13.4 : 8.9)
  const pawSide = opts.paw === 'left' ? 1 : -1
  const variant = activity === 'resting' ? opts.variant ?? 0 : 0
  const curled = activity === 'resting' && variant === 0 || activity === 'boxed'
  const seated = ['grooming', 'perching', 'watching'].includes(activity)

  // Defaults: standing still.
  let bodyY = 0, pitch = 0, roll = 0
  let head: [number, number, number] = [-.02, Math.sin(t * (moving ? .65 : .9)) * .12, .026 * breath]
  let earBack = 0, eyes = Math.min(1, .10 + Math.abs(((t % 4.7) + 4.7) % 4.7 - .13) * 8)
  let tailCurl = false, tailSpeed = 1.6
  const legs: Record<string, Leg> = {}
  const set = (front: boolean, side: number, swing: number, paw = 0) => { legs[(front ? 'front' : 'hind') + side] = { swing, paw } }
  for (const side of [-1, 1]) for (const front of [true, false]) {
    const step = Math.sin(stride + ((side > 0) === front ? 0 : Math.PI) + (running && !front ? .94 : 0))
    set(front, side, moving ? step * (running ? .74 : .45) : 0, moving ? -Math.max(0, step) * .43 : 0)
  }
  const fold = () => { for (const side of [-1, 1]) { set(true, side, -.94, -.35); set(false, side, .96, -.35) } }
  const sit = () => { for (const side of [-1, 1]) { set(true, side, 0, 0); set(false, side, .91, -.35) } }

  if (moving) { bodyY = Math.cos(stride * 2) * (running ? .025 : .011); pitch = running ? Math.sin(stride) * .09 : 0 }
  if (seated) { bodyY = -.102; pitch = -.32; sit(); tailCurl = true; head = [.30, head[1], head[2]] }
  switch (activity) {
    case 'resting':
      fold(); tailCurl = true; eyes = .095; earBack = -.21
      if (variant === 0) { bodyY = -.201; head = [.13, -.43, .026 * breath] }
      if (variant === 1) { bodyY = -.17; head = [.04, .1 * Math.sin(t * .4), 0]; for (const side of [-1, 1]) set(true, side, -.2, .9) }
      if (variant === 2) { bodyY = -.21; roll = .85; head = [.1, -.2, -.5]; for (const side of [-1, 1]) { set(true, side, -.5); set(false, side, -.3) } }
      break
    case 'boxed': fold(); bodyY = -.23; roll = .25; eyes = .05; head = [.2, -.6, .2]; break
    case 'sunbathing':
      bodyY = -.22; roll = 1.25; eyes = .12; tailCurl = false
      head = [-.1, -.15, -.9]
      for (const side of [-1, 1]) { set(true, side, -.7 - .05 * breath, .2); set(false, side, .55, .2) }
      break
    case 'watching': head = [-.18, Math.sin(t * .8) * .5, .05 * Math.sin(t * 1.7)]; eyes = 1; break
    case 'hiding': fold(); bodyY = -.25; head = [.25, 0, 0]; earBack = .55; eyes = 1; break
    case 'scratching':
      bodyY = .14; pitch = -1.0; tailCurl = false
      for (const side of [-1, 1]) { set(true, side, -1.55 - .35 * Math.sin(t * 8 + side * 1.6), -.4); set(false, side, -.95, .5) }
      head = [.45, 0, 0]
      break
    case 'litter':
      bodyY = -.12; pitch = -.25; head = [-.1, Math.sin(t * .6) * .3, 0]
      for (const side of [-1, 1]) { set(true, side, -.1); set(false, side, -.6, .4) }
      break
    case 'eating': bodyY = -.045; head = [.59 + Math.sin(t * 7) * .105, 0, 0]; break
    case 'drinking': bodyY = -.06; head = [.75 + Math.sin(t * 14) * .05, 0, 0]; for (const side of [-1, 1]) set(true, side, -.15); break
    case 'stretching':
      bodyY = -.05; pitch = .35; tailCurl = false; head = [-.25, 0, 0]
      for (const side of [-1, 1]) { set(true, side, -1.1, .3); set(false, side, .1) }
      break
    case 'kneading':
      bodyY = -.04; pitch = -.08
      for (const side of [-1, 1]) set(true, side, -.25 - .3 * Math.max(0, Math.sin(t * 5 + (side > 0 ? 0 : Math.PI))), -.3)
      head = [.15, 0, 0]; eyes = .4
      break
    case 'petting': head = [-.02, head[1], .35 + .07 * breath]; eyes = .19; earBack = -.19; break
    case 'staring': earBack = .5; head = [-.08, 0, 0]; break
    case 'grooming': {
      head = [.31 + Math.sin(t * 5.8) * .18, .54, -.28]
      set(true, pawSide, -.96 - .27 * Math.sin(t * 6), -.5)
      break
    }
    case 'playing': {
      // Preferred paw: reach out, test with a tap, then swipe.
      const beat = (t * 1.2) % 1
      const reach = beat < .4 ? -1.0 : beat < .7 ? -.9 - .25 * Math.sin(t * 16) : -1.3 + 1.1 * (beat - .7) / .3
      set(true, pawSide, reach, -.5)
      pitch = -.12; tailSpeed = 4
      break
    }
    case 'backscratch':
      // Seated, one hind leg raised and scratching fast behind the shoulder.
      bodyY = -.102; pitch = -.32; sit(); tailCurl = true; head = [.1, pawSide * .5, pawSide * .45]; earBack = .3; eyes = .3
      set(false, pawSide, -1.25 + .22 * Math.sin(t * 22), -.9)
      break
    case 'jumping': {
      const p = opts.progress ?? .5
      if (p < .14) { bodyY = -.13; pitch = -.05; for (const side of [-1, 1]) { set(true, side, -.25); set(false, side, -1.1, .6) } }
      else if (p < .3) { bodyY = .05; pitch = -.28; for (const side of [-1, 1]) { set(true, side, -.7); set(false, side, .6, -.2) } }
      else if (p < .75) { pitch = -.05; for (const side of [-1, 1]) { set(true, side, -.95, .2); set(false, side, .5, -.3) } }
      else if (p < .88) { pitch = .32; for (const side of [-1, 1]) { set(true, side, -.25); set(false, side, .45, -.2) } }
      else { bodyY = -.04; pitch = .1; for (const side of [-1, 1]) { set(true, side, -.1); set(false, side, -.2) } }
      tailCurl = false
      break
    }
  }

  r.body.position.y = .48 + breath * .004 + bodyY
  r.body.rotation.set(pitch, 0, roll)
  r.head.rotation.set(...head)
  for (const s of [-1, 1]) {
    r['ear' + s].rotation.set(earBack || .032 * Math.sin(t * 2.2 + s), s * (.05 + .07 * Math.sin(t + s)), s * (activity === 'resting' ? -.21 : .025 * breath))
    r['eye' + s].scale.y = eyes
    for (const front of [true, false]) {
      const leg = (front ? 'front' : 'hind') + s, l = legs[leg]
      r[leg].rotation.x = l.swing
      r[leg + 'Paw'].rotation.x = l.paw
    }
  }
  for (let i = 0; i < tailPoints.length; i++) {
    const tail = r['tail' + i]
    tail.rotation.x = tailCurl ? (i === 1 ? -.87 : i === 2 ? -.60 : 0) : running ? -.11 : 0
    tail.rotation.y = (tailCurl ? .25 : .047) + Math.sin(t * tailSpeed - i * .38) * (i ? .082 : .15) + (curled ? .2 : 0)
    tail.rotation.z = Math.sin(t * 1.1 - i * .2) * .035
  }
}

type JointName = 'shoulderL'|'shoulderR'|'hipL'|'hipR'|'pawFL'|'pawFR'|'pawHL'|'pawHR'|'hockL'|'hockR'|'toeL'|'toeR'
/** World positions of the leg joints after posing; paw/toe points are 0.17 m down each paw bone. */
export function jointPositions(group: THREE.Group): Record<JointName, THREE.Vector3> {
  group.updateMatrixWorld(true)
  const r = group.userData.rig as Rig
  const at = (bone: string, down = 0) => r[bone].localToWorld(new THREE.Vector3(0, -down, 0))
  const out = {} as Record<JointName, THREE.Vector3>
  for (const [k, side] of [['L', 1], ['R', -1]] as const) {
    out[`shoulder${k}`] = at('front' + side)
    out[`hip${k}`] = at('hind' + side)
    out[`pawF${k}`] = at(`front${side}Paw`, .17)
    out[`pawH${k}`] = at(`hind${side}Paw`, .17)
    out[`hock${k}`] = at(`hind${side}Paw`)
    out[`toe${k}`] = out[`pawH${k}`]
  }
  return out
}
