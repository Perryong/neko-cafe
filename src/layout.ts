export interface Point { x: number; z: number }
export interface Perch { id: string; approach: Point; landing: Point & { y: number }; capacity: 1 | 2; label: string }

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
function box(id:string, minX:number,maxX:number,minZ:number,maxZ:number) {
  return {id,minX,maxX,minZ,maxZ}
}
export const OBSTACLES = [
  box('window-bed',-5.9,-4.55,-2.45,-.55), box('wall-shelf',-5.8,-4.48,-3.33,-2.08),
  box('sofa',1.9,4.95,-3.6,-2.16), box('stool',2.26,3.14,.66,1.54),
  box('coffee-table',-.86,.66,.08,1.12), box('counter',-3.9,.3,-3.7,-2),
  box('scratch-post',-5.4,-4.6,.9,1.7), box('cubby',-5.8,-4.45,2.3,3.75),
  box('palm',4.98,5.7,-4.1,-3.32)
]
const clearance=.19
const solid=OBSTACLES.map(b=>box(b.id,b.minX-clearance,b.maxX+clearance,b.minZ-clearance,b.maxZ+clearance))
export const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z)
export function isWalkable(p:Point) {
  return Math.abs(p.x)<=5.72 && Math.abs(p.z)<=4.22 &&
    !solid.some(b=>p.x>=b.minX && p.x<=b.maxX && p.z>=b.minZ && p.z<=b.maxZ)
}

// Check the interval along a segment that lies inside each expanded rectangle.
function clear(a:Point,b:Point) {
  return solid.every(r=>{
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
const corners=solid.flatMap(b=>[b.minX-.015,b.maxX+.015].flatMap(x=>
  [b.minZ-.015,b.maxZ+.015].map(z=>({x,z})))).filter(isWalkable)
const edges=corners.map(a=>corners.flatMap((b,i)=>a!==b && clear(a,b)?[i]:[]))

export function route(start:Point,end:Point):Point[] {
  if (!isWalkable(start) || !isWalkable(end)) return []
  if (clear(start,end)) return [{x:end.x,z:end.z}]
  // Dijkstra on the precomputed room visibility graph with two temporary endpoints.
  const costs=corners.map(p=>clear(start,p)?distance(start,p):Infinity)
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
    if(finish<total && clear(point,end)) {total=finish; last=node}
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
