export interface Point { x: number; z: number }
export interface Perch { id: string; approach: Point; landing: Point & { y: number }; capacity: 1 | 2; label: string }

// Live room data. A rearranged layout rewrites these objects in place, so every caller sees the
// current room without holding a layout of its own.
export const PERCHES: Perch[] = [
  {id:'window-bed', approach:{x:-4.12,z:-1.45}, landing:{x:-5.1,y:1.05,z:-1.5}, capacity:2, label:'the window bed'},
  {id:'wall-shelf', approach:{x:-4.17,z:-1.85}, landing:{x:-4.95,y:2.05,z:-2.7}, capacity:1, label:'the wall shelf'},
  {id:'sofa', approach:{x:3.4,z:-1.73}, landing:{x:3.4,y:.78,z:-2.8}, capacity:2, label:'the sofa'},
  {id:'stool', approach:{x:2.7,z:1.97}, landing:{x:2.7,y:.85,z:1.1}, capacity:1, label:'the stool'},
  {id:'coffee-table', approach:{x:-.1,z:1.55}, landing:{x:-.1,y:.66,z:.6}, capacity:1, label:'the coffee table'},
]
/** Floor in front of the window bench, for watching the weather. */
export const WINDOW_SPOT: Point = {x:-4.15, z:-0.25}
/** Opening of the enclosed cubby where frightened cats hide. */
export const HIDE_SPOT: Point = {x:-4.1, z:3.0}
/** Floor beside the scratching post. */
export const POST_SPOT: Point = {x:-4.3, z:1.3}
/** Inside the cubby; reached by a short slide from HIDE_SPOT, not by routing. */
export const BOX_INSIDE: Point = {x:-5.1, z:3.0}
export const LITTER_SPOT: Point = {x:4.7, z:3.6}
export const WATER_SPOT: Point = {x:-2.8, z:-1.45}
/** Cat flap on the back wall; admitted cats walk in from here. */
export const FLAP: Point = {x:.95, z:-4.0}

interface Box { id: string; minX: number; maxX: number; minZ: number; maxZ: number }
function box(id:string, minX:number,maxX:number,minZ:number,maxZ:number):Box {
  return {id,minX,maxX,minZ,maxZ}
}

// --- Furniture -----------------------------------------------------------------------------------
export type PieceId = 'sofa'|'stool'|'coffee-table'|'scratch-post'|'cubby'|'palm'|'litter'|'water'
export type Turn = 0|1|2|3
/** Where a movable piece stands: the centre of its footprint and its quarter turns. */
export interface Placement { id: PieceId; x: number; z: number; turn: Turn }
interface Piece {
  id: PieceId; label: string; footprint: Box
  /** Cats walk around it; the litter tray and water bowl only count for overlaps. */
  blocks: boolean
  /** Live points that travel with the piece, and where they are in the default room. */
  points: { live: Point; base: Point }[]
}
const perch = (id:string) => PERCHES.find(p => p.id === id)!
const travelling = (...live: Point[]) => live.map(p => ({ live: p, base: { x: p.x, z: p.z } }))
const PIECE_LIST: Piece[] = [
  {id:'sofa', label:'the sofa', footprint:box('sofa',1.9,4.95,-3.6,-2.16), blocks:true, points:travelling(perch('sofa').approach, perch('sofa').landing)},
  {id:'stool', label:'the stool', footprint:box('stool',2.26,3.14,.66,1.54), blocks:true, points:travelling(perch('stool').approach, perch('stool').landing)},
  {id:'coffee-table', label:'the coffee table', footprint:box('coffee-table',-.86,.66,.08,1.12), blocks:true, points:travelling(perch('coffee-table').approach, perch('coffee-table').landing)},
  {id:'scratch-post', label:'the scratching post', footprint:box('scratch-post',-5.4,-4.6,.9,1.7), blocks:true, points:travelling(POST_SPOT)},
  {id:'cubby', label:'the box', footprint:box('cubby',-5.8,-4.45,2.3,3.75), blocks:true, points:travelling(HIDE_SPOT, BOX_INSIDE)},
  {id:'palm', label:'the palm', footprint:box('palm',4.98,5.7,-4.1,-3.32), blocks:true, points:[]},
  {id:'litter', label:'the litter tray', footprint:box('litter',4.775,5.525,3.525,4.075), blocks:false, points:travelling(LITTER_SPOT)},
  {id:'water', label:'the water bowl', footprint:box('water',-3.37,-2.93,-1.67,-1.23), blocks:false, points:travelling(WATER_SPOT)},
]
export const PIECES = PIECE_LIST.map(({ id, label }) => ({ id, label }))
const FIXED: Box[] = [box('window-bed',-5.9,-4.55,-2.45,-.55), box('wall-shelf',-5.8,-4.48,-3.33,-2.08), box('counter',-3.9,.3,-3.7,-2)]
const FIXED_LABELS: Record<string, string> = {'window-bed':'the window bench', 'wall-shelf':'the wall shelf', counter:'the counter'}
/** The order today's obstacles were listed in; route tie-breaks depend on it. */
const ORDER = ['window-bed','wall-shelf','sofa','stool','coffee-table','counter','scratch-post','cubby','palm']
const ROOM = { minX: -5.9, maxX: 6, minZ: -4.4, maxZ: 4.5 }
const centre = (b: Box): Point => ({ x: (b.minX + b.maxX) / 2, z: (b.minZ + b.maxZ) / 2 })
export const DEFAULT_LAYOUT: Placement[] = PIECE_LIST.map(p => ({ id: p.id, ...centre(p.footprint), turn: 0 }))

/** A quarter turn maps a local offset (dx,dz) to (-dz,dx); meshes use rotation.y = -turn·π/2. */
function place(piece: Piece, at: Placement, base: Point): Point {
  const c = centre(piece.footprint)
  // Unturned points move by the shift alone, so the default room keeps its exact numbers.
  if (at.turn === 0) return { x: base.x + (at.x - c.x), z: base.z + (at.z - c.z) }
  let dx = base.x - c.x, dz = base.z - c.z
  for (let i = 0; i < at.turn; i++) [dx, dz] = [-dz, dx]
  return { x: at.x + dx, z: at.z + dz }
}
function footprint(piece: Piece, at: Placement): Box {
  const b = piece.footprint, c = centre(b)
  if (at.turn === 0) return box(b.id, b.minX + (at.x - c.x), b.maxX + (at.x - c.x), b.minZ + (at.z - c.z), b.maxZ + (at.z - c.z))
  const hx = (b.maxX - b.minX) / 2, hz = (b.maxZ - b.minZ) / 2, [w, d] = at.turn % 2 ? [hz, hx] : [hx, hz]
  return box(b.id, at.x - w, at.x + w, at.z - d, at.z + d)
}

export function isLayout(v: unknown): v is Placement[] {
  if (!Array.isArray(v) || v.length !== PIECE_LIST.length) return false
  return PIECE_LIST.every(p => v.filter(o => o?.id === p.id).length === 1) && v.every(o =>
    Number.isFinite(o.x) && Number.isFinite(o.z) && [0, 1, 2, 3].includes(o.turn))
}

// --- Walking -------------------------------------------------------------------------------------
const clearance=.19
interface Nav { solid: Box[]; corners: Point[]; edges: number[][] }
function buildNav(boxes: Box[]): Nav {
  const solid=boxes.map(b=>box(b.id,b.minX-clearance,b.maxX+clearance,b.minZ-clearance,b.maxZ+clearance))
  const nav: Nav = { solid, corners: [], edges: [] }
  nav.corners=solid.flatMap(b=>[b.minX-.015,b.maxX+.015].flatMap(x=>
    [b.minZ-.015,b.maxZ+.015].map(z=>({x,z})))).filter(p=>walkable(p,nav))
  nav.edges=nav.corners.map(a=>nav.corners.flatMap((b,i)=>a!==b && clear(a,b,nav)?[i]:[]))
  return nav
}
function resolve(layout: Placement[]) {
  const at = (id: PieceId) => layout.find(p => p.id === id)!
  const boxes = new Map<string, Box>(FIXED.map(b => [b.id, b]))
  for (const p of PIECE_LIST) boxes.set(p.id, footprint(p, at(p.id)))
  const points = PIECE_LIST.flatMap(p => p.points.map(({ live, base }) => ({ live, at: place(p, at(p.id), base) })))
  return { boxes, points, nav: buildNav(ORDER.map(id => boxes.get(id)!)) }
}

let live: Placement[] = DEFAULT_LAYOUT.map(p => ({ ...p }))
let nav = resolve(live).nav
export const currentLayout = (): Placement[] => live.map(p => ({ ...p }))
export function applyLayout(layout: Placement[]): void {
  const r = resolve(layout)
  for (const { live: point, at } of r.points) { point.x = at.x; point.z = at.z }
  live = layout.map(p => ({ ...p })); nav = r.nav
}

const capital = (s: string) => s[0].toUpperCase() + s.slice(1)
const overlaps = (a: Box, b: Box) => a.minX < b.maxX && b.minX < a.maxX && a.minZ < b.maxZ && b.minZ < a.maxZ
/** Why a layout can't be used, or null. `moving` names the piece the player is placing, checked first. */
export function layoutProblem(layout: Placement[], moving?: PieceId): string | null {
  if (!isLayout(layout)) return 'That layout is incomplete.'
  const r = resolve(layout)
  const order = [...PIECE_LIST].sort((a, b) => Number(b.id === moving) - Number(a.id === moving))
  for (const p of order) {
    const b = r.boxes.get(p.id)!
    if (b.minX < ROOM.minX || b.maxX > ROOM.maxX || b.minZ < ROOM.minZ || b.maxZ > ROOM.maxZ) return `${capital(p.label)} has to stay inside the room.`
  }
  for (const p of order) {
    const b = r.boxes.get(p.id)!
    for (const [id, o] of r.boxes) if (id !== p.id && overlaps(b, o))
      return `${capital(p.label)} would overlap ${PIECE_LIST.find(q => q.id === id)?.label ?? FIXED_LABELS[id]}.`
  }
  if (!walkable(FLAP, r.nav)) return 'That would block the cat flap.'
  const spot = (point: Point) => r.points.find(q => q.live === point)?.at ?? point
  const targets: [Point, string][] = [
    ...PERCHES.map(p => [spot(p.approach), p.label] as [Point, string]),
    [spot(POST_SPOT), 'the scratching post'], [spot(HIDE_SPOT), 'the box'], [spot(LITTER_SPOT), 'the litter tray'],
    [spot(WATER_SPOT), 'the water bowl'], [WINDOW_SPOT, 'the window'],
  ]
  for (const [p, label] of targets) if (!reaches(FLAP, p, r.nav)) return `That would block the way to ${label}.`
  return null
}
/** Can a cat at `from` walk to `to` in the live room, or in a candidate one? */
export function reachable(from: Point, to: Point, layout?: Placement[]): boolean {
  return reaches(from, to, layout ? resolve(layout).nav : nav)
}
const reaches = (from: Point, to: Point, n: Nav) => walkable(from, n) && walkable(to, n) && routeOn(from, to, n).length > 0

export const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z)
export function isWalkable(p:Point) { return walkable(p, nav) }
function walkable(p:Point, n:Nav) {
  return Math.abs(p.x)<=5.72 && Math.abs(p.z)<=4.22 &&
    !n.solid.some(b=>p.x>=b.minX && p.x<=b.maxX && p.z>=b.minZ && p.z<=b.maxZ)
}

// Check the interval along a segment that lies inside each expanded rectangle.
function clear(a:Point,b:Point,n:Nav) {
  return n.solid.every(r=>{
    let lo=0, hi=1
    for (const [start,delta,min,max] of [
      [a.x,b.x-a.x,r.minX,r.maxX], [a.z,b.z-a.z,r.minZ,r.maxZ]
    ]) {
      if (Math.abs(delta)<1e-10) {
        if (start<min || start>max) return true
      } else {
        const near=(min-start)/delta, far=(max-start)/delta
        lo=Math.max(lo,Math.min(near,far))
        hi=Math.min(hi,Math.max(near,far))
        if(lo>hi) return true
      }
    }
    return false
  })
}

export function route(start:Point,end:Point):Point[] { return routeOn(start,end,nav) }
function routeOn(start:Point,end:Point,n:Nav):Point[] {
  if (!walkable(start,n) || !walkable(end,n)) return []
  if (clear(start,end,n)) return [{x:end.x,z:end.z}]
  // Dijkstra on the room visibility graph with two temporary endpoints.
  const {corners,edges}=n
  const costs=corners.map(p=>clear(start,p,n)?distance(start,p):Infinity)
  const parents=corners.map(()=>-1)
  const visited=new Set<number>()
  let total=Infinity, last=-1
  while(true) {
    let best=total, node=-1
    costs.forEach((cost,i)=>{if (!visited.has(i) && cost<best) {best=cost; node=i}})
    if(node<0) break
    visited.add(node)
    const point=corners[node]
    const finish=best+distance(point,end)
    if(finish<total && clear(point,end,n)) {total=finish; last=node}
    for(const next of edges[node]) {
      const cost=best+distance(point,corners[next])
      if(cost<costs[next]) {costs[next]=cost; parents[next]=node}
    }
  }
  if(last<0) return []
  const path:Point[]=[{x:end.x,z:end.z}]
  while(last>=0) {path.unshift(corners[last]); last=parents[last]}
  return path
}
