import { applyLayout, BOX_INSIDE, currentLayout, DEFAULT_LAYOUT, distance, FLAP, HIDE_SPOT, isWalkable, layoutProblem, LITTER_SPOT, PERCHES, POST_SPOT, reachable, route, WATER_SPOT, WINDOW_SPOT, type PieceId, type Perch, type Placement, type Point } from './layout'
import { createEnvironment, type EnvSettings } from './environment'
import { addMoment, adjustAffinity, createResident, favorites, PLUSH_IDS, slug, type Resident } from './residents'

export type Activity='walking'|'running'|'resting'|'grooming'|'perching'|'jumping'|'petting'|'eating'|'playing'
  |'socializing'|'staring'|'swatting'|'chasing'|'carrying'|'tugging'
  |'sunbathing'|'watching'|'hiding'|'scratching'|'boxed'|'litter'|'drinking'|'stretching'|'kneading'
export type Action='move'|'run'|'steer'|'perch'|'jump'|'pet'|'call'|'ball'|'treat'|'toy'|'lure'
export interface Prop { id:'cup'|'yarn'|'plant'; state:'shelf'|'broken'|'rolling'|'spilled'; x:number; y:number; z:number; vx:number; vz:number; home:{x:number;y:number;z:number} }
export interface Mark { x:number; y:number; z:number; age:number }
export interface Toy { id:string; kind:'ball'|'plush'|'lure'; x:number; z:number; vx:number; vz:number; active:boolean; holder?:string; home:Point }
export interface Cat extends Point {
  id:string; name:string; resident:Resident; y:number; heading:number; activity:Activity
  activityTime:number; jumpProgress:number; variant:0|1|2
}
type Target=Point & {run?:boolean}
type Choice='rest'|'groom'|'explore'|'perch'|'play'|'eat'|'social'|'sunbathe'|'watch'|'zoomies'|'scratch'|'box'|'litter'|'drink'
interface Command { action:Action; point?:Target; player?:boolean }
interface Jump { start:Point & {y:number}; end:Point & {y:number}; duration:number; perch?:Perch }
interface Mind {
  path:Point[]; timer:number; target?:Perch; sitting?:Perch; jump?:Jump; deferred?:Command
  intent?:'eat'|'play'|'toy'|'carry'|'lure'; toy?:Toy; tug?:{toy:Toy; other:Cat}; tries?:number; pace:number; steer?:Point; last?:Choice
  meet?:Encounter; perchedAt?:number; knocked?:boolean; ateAt?:number
  /** When the player last gave this cat a command; thunder leaves it alone for a while. */
  commandedAt?:number
  /** Walk somewhere, then hold this activity for a while. */
  goal?:{activity:Activity; duration:number}
}
/** One encounter shared by both cats' minds. */
interface Encounter { a:Cat; b:Cat; phase:'approach'|'groom'|'chase'|'stare'|'swat'; arrived:number }
export type Population = number | { residents: Resident[]; active: string[]; torn?: string[]; layout?: Placement[] }
const TICK=1/60, MAX=100, COMMAND_GRACE=10
const starts=[{x:-1.7,z:1.95},{x:1.24,z:-.65},{x:.85,z:2.75},{x:-5.1,z:-1.5},{x:3.8,z:.08}]
const clamp=(v:number)=>Math.max(0,Math.min(1,v))
/** Offsets for cats sharing a room spot; +x leads into the room from the left wall. */
const SLOTS=[[0,0],[0,.5],[0,-.5],[.5,0],[.5,.5],[.5,-.5]]
const capital=(s:string)=>s[0].toUpperCase()+s.slice(1)

export function createSimulation(seed=7301, population:Population=5, envSettings:Partial<EnvSettings>={}) {
  // The room is shared module data; each simulation starts from its own layout.
  applyLayout(typeof population==='object' && population.layout ? population.layout : DEFAULT_LAYOUT)
  let state=seed>>>0, remainder=0
  const random=()=>{ state=(Math.imul(1664525,state)+1013904223)>>>0; return state/4294967296 }
  function randomFloor():Point {
    let p:Point
    do {p={x:(random()-.5)*10.7,z:(random()-.5)*7.8}} while(!isWalkable(p))
    return p
  }
  const residents:Resident[]=[], cats:Cat[]=[], minds=new Map<string,Mind>()
  const reservations=new Map<string,string[]>()
  // Fixed seat per reservation, keyed `${perchId}:${catId}`; a newcomer takes the free seat.
  const seats=new Map<string,number>()
  const toy=(id:string,kind:Toy['kind'],x:number,z:number,active:boolean):Toy=>({id,kind,x,z,vx:0,vz:0,active,home:{x,z}})
  const ball=toy('ball','ball',1.64,1.78,false)
  const toys=[ball,toy(PLUSH_IDS[0],'plush',-2.6,3.4,true),toy(PLUSH_IDS[1],'plush',4.3,2.8,true),toy('lure','lure',0,3.6,false)]
  const lure=toys[3]
  const torn:string[]=[]
  function tear(id:string) {
    const whole=toys.find(t=>t.id===id)
    if(!whole || torn.includes(id)) return
    torn.push(id)
    const piece=toy(id+'-tail','plush',whole.home.x+.55,whole.home.z,true)
    toys.push(piece)
    return piece
  }
  const shelfProp=(id:Prop['id'],x:number,z:number):Prop=>({id,state:'shelf',x,y:2.08,z,vx:0,vz:0,home:{x,y:2.08,z}})
  const props=[shelfProp('cup',-5.15,-2.35),shelfProp('yarn',-5.15,-3.0),shelfProp('plant',-4.85,-3.15)]
  const marks:Mark[]=[]
  let lureTime=0, lureCenter:Point={x:0,z:0}
  const treat={x:0,z:2.35,active:false}
  let foodTime=0, ballOwner=''
  // Without settings the room sits in a neutral, fixed daytime so runs are repeatable.
  const env=createEnvironment(seed,{time:'manual',hour:10,weather:'cloudy',lights:true,...envSettings})
  let thunderSeen=0
  const sim={env,cats,residents,ball,toys,props,marks,torn,quiet:false,treat,time:0,version:0,command,step,admit,leave,reorder,rename,meet,tidy,available,arrange,replan,layout:currentLayout}

  function spawn(r:Resident, at:Point, activity:Activity, sitting?:Perch, heading=random()*6.28) {
    const cat:Cat={id:r.id,name:r.name,resident:r,...at,y:sitting?.landing.y??0,heading,activity,activityTime:0,jumpProgress:0,variant:0}
    minds.set(cat.id,{path:[],timer:3+random()*6,sitting,pace:.77+random()*.22})
    if(sitting){reservations.set(sitting.id,[cat.id]); seats.set(`${sitting.id}:${cat.id}`,0)}
    cats.push(cat)
    return cat
  }
  if(typeof population==='number'){
    const taken=new Set<string>()
    for(let i=0;i<Math.min(MAX,Math.max(1,Math.floor(population)||1));i++){
      const r=createResident(seed,i,taken); taken.add(r.id); residents.push(r)
      const index=i%5, sitting=i===3?PERCHES[0]:undefined
      const cat=spawn(r,starts[i]??randomFloor(),sitting?'perching':i===1?'grooming':'resting',sitting,[.45,-.95,2.2,1.25,-.5][index])
      if(sitting) Object.assign(cat,{x:sitting.landing.x,z:sitting.landing.z})
      if(i===0) minds.get(cat.id)!.timer=.75
    }
  } else {
    residents.push(...population.residents)
    const active=new Set(population.active)
    // Reload into safe resting positions on the floor.
    for(const r of residents) if(active.has(r.id) && cats.length<MAX) spawn(r,randomFloor(),'resting')
    for(const id of population.torn??[]) tear(id)
    // A saved layout may have furniture where toys start.
    settleItems()
  }

  const mind=(c:Cat)=>minds.get(c.id)!
  const seatOf=(perch:Perch,c:Cat)=>{
    const slot=seats.get(`${perch.id}:${c.id}`)??0
    return {...perch.landing,x:perch.landing.x+(slot>0?.35:0)}
  }
  function reserve(perch:Perch,c:Cat) {
    const list=reservations.get(perch.id)??[]
    if(list.includes(c.id)) return true
    if(list.length>=perch.capacity) return false
    if(list.some(id=>(c.resident.affinity[id]??0)<.3)) return false
    const slot=[0,1].find(s=>!list.some(id=>seats.get(`${perch.id}:${id}`)===s))!
    seats.set(`${perch.id}:${c.id}`,slot)
    reservations.set(perch.id,[...list,c.id])
    return true
  }
  function unreserve(perch:Perch|undefined,c:Cat) {
    if(!perch) return
    seats.delete(`${perch.id}:${c.id}`)
    const list=(reservations.get(perch.id)??[]).filter(id=>id!==c.id)
    list.length?reservations.set(perch.id,list):reservations.delete(perch.id)
  }
  function pose(c:Cat, activity:Activity, duration:number) {
    c.activity=activity; c.activityTime=0
    if(activity==='resting') c.variant=Math.floor(random()*3) as 0|1|2
    mind(c).timer=duration
  }
  function release(c:Cat,m:Mind) {
    if(m.target && m.target!==m.sitting) unreserve(m.target,c)
    m.target=undefined; m.path=[]; m.intent=undefined; m.steer=undefined; m.goal=undefined
    if(ballOwner===c.id) ballOwner=''
    m.toy=undefined; m.tries=0
    if(m.tug) endTug(m.tug.toy)
  }
  function beginJump(c:Cat,m:Mind,end:Jump['end'],perch?:Perch) {
    m.jump={start:{x:c.x,y:c.y,z:c.z},end,duration:.76+.16*Math.abs(c.y-end.y),perch}
    if(distance(c,end)>.01) c.heading=Math.atan2(end.x-c.x,end.z-c.z)
    c.jumpProgress=0
    pose(c,'jumping',m.jump.duration)
  }
  function walk(c:Cat,m:Mind,end:Point,fast=false) {
    // A cat dozing inside the cubby slides back out to its opening first.
    if(c.y===0 && !isWalkable(c)) Object.assign(c,HIDE_SPOT)
    const path=route(c,end)
    if(!path.length) return false
    release(c,m); m.path=path
    pose(c,fast?'running':'walking',0)
    return true
  }
  function apply(c:Cat,action:Action,p?:Target):boolean {
    const m=mind(c)
    if(p && (!Number.isFinite(p.x)||!Number.isFinite(p.z))) return false
    let perch:Perch|undefined
    if(action==='perch'){
      perch=PERCHES.reduce((a,b)=>distance(a.landing,p??c)<distance(b.landing,p??c)?a:b)
      const list=reservations.get(perch.id)??[]
      if(!list.includes(c.id) && (list.length>=perch.capacity || list.some(id=>(c.resident.affinity[id]??0)<.3))) return false
    }
    if(m.jump){m.deferred={action,point:p}; return true}
    if(m.meet) cancelMeet(m.meet)
    // A cat dozing inside the cubby slides back out to its opening first.
    if(c.y===0 && !isWalkable(c)) Object.assign(c,HIDE_SPOT)
    if(action==='pet') {
      release(c,m); pose(c,'petting',2.6)
      c.resident.needs.contact=clamp(c.resident.needs.contact-.4)
      return true
    }
    if(m.sitting){
      if(perch===m.sitting) {pose(c,'perching',8); return true}
      const seat=m.sitting
      finishPerch(c,m)
      release(c,m)
      m.deferred=action==='jump'?undefined:{action,point:p}
      beginJump(c,m,{...seat.approach,y:0})
      return true
    }
    if(action==='perch' && perch) {
      if(!walk(c,m,perch.approach)) return false
      reserve(perch,c); m.target=perch
      return true
    }
    if(action==='jump') {
      release(c,m); beginJump(c,m,{x:c.x,y:0,z:c.z}); return true
    }
    if(action==='steer' && p) {
      release(c,m)
      const length=Math.hypot(p.x,p.z)
      if(length<.001){pose(c,'resting',1);return true}
      m.steer={x:p.x/length,z:p.z/length}
      pose(c,p.run?'running':'walking',.18)
      return true
    }
    if(action==='toy') {
      drop(c)
      const free=toys.filter(t=>t.kind==='plush'&&t.active&&!t.holder).sort((a,b)=>distance(c,a)-distance(c,b))
      return !!free[0] && fetch(c,m,free[0])
    }
    if(action==='lure') {
      const ahead={x:c.x+Math.sin(c.heading),z:c.z+Math.cos(c.heading)}
      lureCenter=isWalkable(ahead)?ahead:{x:c.x,z:c.z}
      Object.assign(lure,{...lureCenter,active:true}); lureTime=8
      for(const o of cats) {
        const om=mind(o)
        if(o===c || (o.resident.needs.curiosity>.4 && distance(o,lure)<5 && !om.jump && !om.sitting && !om.meet && !om.tug))
          chaseLure(o,om)
      }
      return true
    }
    if(action==='ball'||action==='treat') {
      const candidate=p??{x:c.x+.55*Math.sin(c.heading),z:c.z+.55*Math.cos(c.heading)}
      const spot=isWalkable(candidate)?candidate:{x:c.x,z:c.z}
      if(!walk(c,m,spot)) return false
      if(action==='ball'){
        if(ballOwner && minds.has(ballOwner)) minds.get(ballOwner)!.intent=undefined
        Object.assign(ball,{x:spot.x,z:spot.z,vx:0,vz:0,active:true})
        ballOwner=c.id; m.intent='play'
      } else {
        Object.assign(treat,{x:spot.x,z:spot.z,active:true})
        foodTime=12; m.intent='eat'
        // Two feeding spots leave space beside the resident that received the dish.
        const others=cats.filter(o=>o!==c && !mind(o).sitting && !mind(o).jump)
          .sort((a,b)=>b.resident.needs.hunger-a.resident.needs.hunger)
        for(const [i,o] of others.slice(0,2).entries()) {
          const other=mind(o), slot={x:spot.x+(i===0?.48:-.48),z:spot.z+.23}
          if(o.resident.needs.hunger>.55 && walk(o,other,slot)) other.intent='eat'
        }
      }
      return true
    }
    // Without a target, head forward; if a wall is in the way, try turning around.
    const ahead=[1.8,1.2,.6,-1.2].map(d=>({x:c.x+d*Math.sin(c.heading),z:c.z+d*Math.cos(c.heading)}))
    const next=p??(action==='call'?{x:0,z:2.45}:ahead.find(isWalkable)??ahead[0])
    return walk(c,m,next,action==='run' || action==='call')
  }
  function decide(c:Cat,m:Mind) {
    if(m.sitting){
      if(c.activity==='kneading'){pose(c,'perching',6+random()*7);return}
      apply(c,'jump'); return
    }
    if(c.activity==='boxed') Object.assign(c,HIDE_SPOT)
    if(c.activity==='resting' && c.activityTime>=4 && random()<.5){pose(c,'stretching',1.4);return}
    if(m.intent==='lure'){m.intent=undefined; if(lure.active){chaseLure(c,m);return}}
    const fav=toys.find(t=>t.id===favorites(c.resident).toy)
    if(fav && fav.active && !fav.holder && c.activity==='resting' && fetch(c,m,fav)) return
    const {needs:n,temperament:t}=c.resident
    const free=PERCHES.filter(p=>!(reservations.get(p.id)?.length))
    const patch=env.sunPatch(), wet=env.weather==='rainy'||env.weather==='stormy'
    const scores:[Choice,number][]=[
      ['rest',n.fatigue*(.5+t.lazy)],
      ['groom',.25],
      ['explore',n.curiosity*(1.5-t.lazy)],
      ['perch',free.length?n.curiosity*(.5+t.lazy)*.8:-1],
      ['play',ball.active&&!ballOwner&&Math.hypot(ball.vx,ball.vz)<.75?n.curiosity*(.5+t.playful):-1],
      ['eat',treat.active?n.hunger*1.5:-1],
      ['social',n.contact*(.5+t.social)],
      ['sunbathe',patch?.35+n.fatigue*.6:-1],
      ['watch',wet?n.curiosity*.9:-1],
      ['zoomies',env.dark()?n.curiosity*.6:-1],
      ['scratch',n.curiosity*.4],
      ['box',n.fatigue*.5*(.5+t.lazy)],
      ['litter',m.ateAt!==undefined&&sim.time-m.ateAt<60?.6:.05],
      ['drink',n.hunger*.5],
    ]
    // Quiet cats rest more; their walking speed is unchanged.
    const restful:Choice[]=['rest','box','sunbathe'], linger=sim.quiet?1.5:1
    for(const s of scores){
      if(sim.quiet && s[1]>0) s[1]*=restful.includes(s[0])?1.6:.6
      s[1]+=(s[0]===m.last?-.3:0)+.15*random()
    }
    scores.sort((a,b)=>b[1]-a[1])
    for(const [choice,score] of scores){
      if(score<0) break
      m.last=choice
      if(choice==='rest'){pose(c,'resting',(3+5*n.fatigue+random()*3)*linger);return}
      if(choice==='groom'){pose(c,'grooming',2.8+random()*4);return}
      if(choice==='explore'&&walk(c,m,randomFloor())) return
      if(choice==='perch'&&apply(c,'perch',free[Math.floor(random()*free.length)].landing)) return
      if(choice==='play'&&walk(c,m,ball)){m.intent='play';ballOwner=c.id;return}
      if(choice==='social'&&socialTarget(c)&&meet(c.id,socialTarget(c)!.id)) return
      if(choice==='sunbathe'&&patch){
        const a=random()*6.28, d=random()*patch.radius*.6, spot={x:patch.x+Math.sin(a)*d,z:patch.z+Math.cos(a)*d}
        if(goTo(c,m,isWalkable(spot)?spot:patch,'sunbathing',(6+random()*6)*linger)) return
      }
      const at=(activity:Activity,spot:Point,capacity:number,duration:number)=>{
        const p=spotFor(c,activity,spot,capacity)
        return !!p&&goTo(c,m,p,activity,duration)
      }
      if(choice==='watch'&&at('watching',WINDOW_SPOT,3,5+random()*5)) return
      if(choice==='zoomies'&&walk(c,m,farFloor(c),true)) return
      if(choice==='scratch'&&at('scratching',POST_SPOT,1,3)) return
      if(choice==='box'&&at('boxed',HIDE_SPOT,1,(6+random()*6)*linger)) return
      if(choice==='litter'&&at('litter',LITTER_SPOT,1,4)){m.ateAt=undefined;return}
      if(choice==='drink'&&at('drinking',WATER_SPOT,1,3)) return
      if(choice==='eat'&&walk(c,m,{x:treat.x+(random()-.5)*.9,z:treat.z+.25})){m.intent='eat';return}
    }
    pose(c,'resting',2)
  }
  function arrive(c:Cat,m:Mind) {
    if(m.meet){advance(c,m.meet);return}
    if(m.goal){
      const g=m.goal; m.goal=undefined
      pose(c,g.activity,g.duration)
      if(g.activity==='boxed') Object.assign(c,BOX_INSIDE)
      if(g.activity==='scratching'){
        // Marks go on the post's face toward the scratching spot, wherever the post stands.
        const post=currentLayout().find(p=>p.id==='scratch-post')!, d=distance(POST_SPOT,post)||1
        const ux=(POST_SPOT.x-post.x)/d, uz=(POST_SPOT.z-post.z)/d, y=.35+random()*.7, side=random()*.4-.2
        marks.push({x:post.x+ux*.38-uz*side,y,z:post.z+uz*.38+ux*side,age:0})
      }
      if(g.activity==='drinking') c.resident.needs.hunger=clamp(c.resident.needs.hunger-.15)
      return
    }
    if(m.intent==='toy'&&m.toy){reachToy(c,m,m.toy);return}
    if(m.intent==='carry'&&m.toy){
      const t=m.toy
      played(c,t)
      m.intent=undefined; m.toy=undefined
      // A cat keeps its favorite toy to sleep with; anything else is put down.
      if(favorites(c.resident).toy!==t.id) drop(c)
      pose(c,'resting',2+random()*3)
      return
    }
    if(m.intent==='lure'){
      m.intent=undefined
      if(!lure.active){pose(c,'resting',1.5);return}
      if(distance(c,lure)<.6){played(c,lure); pose(c,'playing',1.2); m.intent='lure'; return}
      chaseLure(c,m); return
    }
    if(m.target){beginJump(c,m,seatOf(m.target,c),m.target);return}
    const intent=m.intent
    release(c,m)
    if(intent==='eat' && treat.active){
      c.resident.needs.hunger=clamp(c.resident.needs.hunger-.5)
      pose(c,'eating',3.2); m.ateAt=sim.time
    } else if(intent==='play' && ball.active){
      if(distance(c,ball)>.38) {
        if(walk(c,m,ball)){m.intent='play'; ballOwner=c.id;return}
      } else {
        const angle=c.heading+(random()-.5)*1.3
        ball.vx=Math.sin(angle)*2.4; ball.vz=Math.cos(angle)*2.4
        played(c,ball)
      }
      pose(c,'playing',1.45)
    } else pose(c,'resting',1.6+random()*2.5)
  }
  function drift(c:Cat) {
    const n=c.resident.needs, a=c.activity
    n.hunger=clamp(n.hunger+TICK*.002)
    n.contact=clamp(n.contact+TICK*.002)
    n.fatigue=clamp(n.fatigue+TICK*(a==='resting'||a==='perching'?-.03:.003))
    n.curiosity=clamp(n.curiosity+TICK*(a==='walking'||a==='running'||a==='playing'?-.02:.003))
  }
  /**
   * A free place for an activity at a shared room spot: up to `capacity` cats, each on its
   * own slot half a metre apart, or undefined when the spot is full.
   */
  function spotFor(c:Cat,activity:Activity,spot:Point,capacity:number):Point|undefined {
    const others=cats.filter(o=>o!==c&&(o.activity===activity||mind(o).goal?.activity===activity))
    if(others.length>=capacity) return undefined
    // A slot is taken by a cat headed there or by any cat still standing on it.
    const taken=[...others.map(o=>{const m=mind(o); return m.path.length?m.path[m.path.length-1]:o}),
      ...cats.filter(o=>o!==c&&o.y===0)]
    return SLOTS.slice(0,capacity).map(([dx,dz])=>({x:spot.x+dx,z:spot.z+dz}))
      .find(p=>isWalkable(p)&&taken.every(t=>distance(t,p)>.35))
  }
  /** Walk to a spot and then hold an activity there. */
  function goTo(c:Cat,m:Mind,spot:Point,activity:Activity,duration:number,fast=false) {
    if(!walk(c,m,spot,fast)) return false
    m.goal={activity,duration}
    return true
  }
  /** Weather behaviors end as soon as their condition is gone. */
  function stillValid(c:Cat) {
    const a=c.activity, m=mind(c), wet=env.weather==='rainy'||env.weather==='stormy'
    const target=m.goal?.activity
    if((a==='sunbathing'||target==='sunbathing') && !env.sunPatch()) return false
    if((a==='watching'||target==='watching') && !wet) return false
    return true
  }
  function hideFromThunder() {
    for(const c of cats){
      const m=mind(c)
      // The box is already a hiding place.
      if(m.jump||m.meet||m.tug||c.activity==='boxed') continue
      if(m.commandedAt!==undefined && sim.time-m.commandedAt<COMMAND_GRACE) continue
      if(random()>=.35+.4*(1-c.resident.temperament.social)) continue
      if(m.sitting){pose(c,'hiding',6);continue}
      const p=spotFor(c,'hiding',HIDE_SPOT,SLOTS.length)
      if(!p||!goTo(c,m,p,'hiding',6,true)) pose(c,'hiding',6)
    }
  }
  function tick() {
    sim.time+=TICK
    env.step(TICK)
    if(env.thunder!==thunderSeen){thunderSeen=env.thunder; hideFromThunder()}
    for(let i=marks.length-1;i>=0;i--) if((marks[i].age+=TICK)>90) marks.splice(i,1)
    for(const p of props) if(p.state==='rolling'){
      const x=p.x+p.vx*TICK, z=p.z+p.vz*TICK
      if(isWalkable({x,z:p.z})) p.x=x; else p.vx*=-.6
      if(isWalkable({x:p.x,z})) p.z=z; else p.vz*=-.6
      p.vx*=.985; p.vz*=.985
    }
    if(treat.active && (foodTime-=TICK)<=0) treat.active=false
    if(ball.active){
      const x=ball.x+ball.vx*TICK,z=ball.z+ball.vz*TICK
      if(isWalkable({x,z:ball.z})) ball.x=x
      else ball.vx*=-.65
      if(isWalkable({x:ball.x,z})) ball.z=z
      else ball.vz*=-.65
      ball.vx*=.982; ball.vz*=.982
    }
    if(lure.active){
      lureTime-=TICK
      const t=8-lureTime, next={x:lureCenter.x+Math.sin(t*1.6),z:lureCenter.z+Math.sin(t*3.2)*.5}
      if(isWalkable(next)) Object.assign(lure,next)
      if(lureTime<=0) lure.active=false
    }
    // Give right-of-way to a resident already in the same small floor cell.
    const occupied=new Set<number>()
    for(const c of cats){
      const m=mind(c)
      c.activityTime+=TICK; m.timer-=TICK
      drift(c)
      if(!m.jump && !stillValid(c)){release(c,m); pose(c,'resting',1.5)}
      if(m.sitting?.id==='wall-shelf' && c.activity==='perching' && !m.knocked && m.perchedAt!==undefined && sim.time-m.perchedAt>2){
        m.knocked=true
        if(random()<.5) knock(c)
      }
      if(m.jump){
        const j=m.jump, progress=Math.min(1,c.activityTime/j.duration)
        const t=Math.min(1,Math.max(0,(progress-.14)/.70))
        c.jumpProgress=progress
        c.x=j.start.x+(j.end.x-j.start.x)*t; c.z=j.start.z+(j.end.z-j.start.z)*t
        c.y=j.start.y+(j.end.y-j.start.y)*t+2*t*(1-t)
        if(progress>=1){
          if(m.sitting && m.sitting!==j.perch) unreserve(m.sitting,c)
          m.sitting=j.perch; m.target=undefined; m.jump=undefined; m.perchedAt=sim.time
          m.knocked=false
          if(j.perch?.capacity===2) pose(c,'kneading',2)
          else pose(c,j.perch?'perching':'resting',j.perch?6+random()*7:2)
          const pending=m.deferred; m.deferred=undefined
          // A player's queued command starts now, so its thunder grace starts now too.
          if(pending && apply(c,pending.action,pending.point) && pending.player) m.commandedAt=sim.time
        }
        continue
      }
      if(m.steer) {
        const d=TICK*(c.activity==='running'?2.45:1.18)
        c.heading=Math.atan2(m.steer.x,m.steer.z)
        const x=c.x+d*m.steer.x,z=c.z+d*m.steer.z
        if(isWalkable({x,z:c.z})) c.x=x
        if(isWalkable({x:c.x,z})) c.z=z
        if(m.timer<=0){m.steer=undefined; pose(c,'resting',1)}
      } else if(m.path.length){
        const next=m.path[0], gap=distance(c,next)
        const cell=Math.floor((c.x+6)*2.1)*32+Math.floor((c.z+4.5)*2.1)
        const slow=occupied.has(cell)?.67:1
        occupied.add(cell)
        const creep=env.dark()&&c.activity==='walking'?.7:1
        const d=TICK*m.pace*(c.activity==='running'||c.activity==='chasing'?2.75:1.3)*slow*creep
        if(gap>.002) {
          const angle=Math.atan2(next.x-c.x,next.z-c.z)-c.heading
          c.heading+=Math.atan2(Math.sin(angle),Math.cos(angle))*.17
        }
        if(gap<=d){
          c.x=next.x;c.z=next.z; m.path.shift()
          if(!m.path.length) arrive(c,m)
        } else {
          c.x+=(next.x-c.x)*d/gap;c.z+=(next.z-c.z)*d/gap
        }
      } else if(m.timer<=0) m.tug?resolveTug(m.tug.toy):m.meet?advance(c,m.meet):decide(c,m)
    }
    // Held toys ride just ahead of the holder's mouth.
    for(const t of toys) if(t.holder){
      const h=cats.find(c=>c.id===t.holder)
      if(h){t.x=h.x+.35*Math.sin(h.heading); t.z=h.z+.35*Math.cos(h.heading)}
    }
  }
  function command(id:string,action:Action,point?:Target) {
    const c=cats.find(cat=>cat.id===id)
    if(!c||!apply(c,action,point)) return false
    const m=mind(c)
    m.commandedAt=sim.time
    if(m.deferred) m.deferred.player=true
    return true
  }
  function step(dt:number) {
    if(!Number.isFinite(dt)||dt<=0) return
    remainder+=dt
    while(remainder+1e-10>=TICK){tick();remainder-=TICK}
  }
  function sortCats() {
    cats.sort((a,b)=>residents.indexOf(a.resident)-residents.indexOf(b.resident))
  }
  /** Readmit a known resident, or create a new one; walks in through the flap. */
  function admit(id?:string):Cat|undefined {
    if(cats.length>=MAX || (id && cats.some(c=>c.id===id))) return
    let r=id?residents.find(r=>r.id===id):undefined
    if(id && !r) return
    if(!r){
      r=createResident(seed+residents.length*7919,residents.length+5,new Set(residents.flatMap(r=>[r.id,slug(r.name)])))  // names in use count too
      residents.push(r)
    }
    const cat=spawn(r,{...FLAP},'walking',undefined,0)
    walk(cat,mind(cat),{x:FLAP.x,z:FLAP.z+1.4})
    sortCats(); sim.version++
    return cat
  }
  /** Send a cat out through the flap; its profile stays in `residents`. */
  function leave(id:string):boolean {
    const c=cats.find(c=>c.id===id)
    if(!c || cats.length<=1) return false
    const m=mind(c)
    if(m.meet) cancelMeet(m.meet)
    if(m.sitting) finishPerch(c,m)
    for(const t of toys) if(t.holder===c.id) Object.assign(t,{holder:undefined,x:c.x,z:c.z})
    release(c,m); unreserve(m.sitting,c); unreserve(m.jump?.perch,c)
    cats.splice(cats.indexOf(c),1); minds.delete(id)
    sim.version++
    return true
  }
  function reorder(ids:string[]) {
    const rank=(r:Resident)=>{const i=ids.indexOf(r.id);return i<0?ids.length:i}
    const order=[...residents].sort((a,b)=>rank(a)-rank(b)||residents.indexOf(a)-residents.indexOf(b))
    residents.splice(0,residents.length,...order)
    sortCats(); sim.version++
  }
  /** Names are unique across residents, ignoring case and outer spaces. */
  /** Nearest free floor to `p`, searching outward in 0.1 m rings up to 3 m. */
  function nearestFree(p:Point):Point|undefined {
    if(isWalkable(p)) return {x:p.x,z:p.z}
    for(let r=.1;r<=3;r+=.1) for(let k=0;k<24;k++){
      const q={x:p.x+r*Math.sin(k*Math.PI/12),z:p.z+r*Math.cos(k*Math.PI/12)}
      if(isWalkable(q)) return q
    }
  }
  /**
   * Rearrange the furniture. Returns why not, changing nothing, or null once applied.
   * Cats on a moved perch or in the box ride along; cats and things left under furniture are set down beside it.
   */
  function arrange(layout:Placement[],moving?:PieceId):string|null {
    const problem=layoutProblem(layout,moving)
    if(problem) return problem
    const before=currentLayout(), inside={...BOX_INSIDE}
    const boxed=cats.filter(c=>c.y===0 && !mind(c).jump && !isWalkable(c) && distance(c,inside)<.9)
    applyLayout(layout)
    const floor=cats.filter(c=>!mind(c).sitting && !mind(c).jump && !boxed.includes(c))
    const spots=floor.map(c=>nearestFree(c))
    const stuck=floor.find((c,i)=>!spots[i] || !reachable(spots[i]!,FLAP))
    if(stuck){applyLayout(before); return `That would shut ${stuck.name} in.`}
    floor.forEach((c,i)=>Object.assign(c,spots[i]))
    for(const c of boxed) Object.assign(c,{x:c.x+BOX_INSIDE.x-inside.x,z:c.z+BOX_INSIDE.z-inside.z})
    for(const c of cats){
      const m=mind(c)
      if(m.sitting && !m.jump) Object.assign(c,seatOf(m.sitting,c))
      if(m.jump) m.jump.end=m.jump.perch?seatOf(m.jump.perch,c):{...(nearestFree(m.jump.end)??m.jump.end),y:0}
    }
    settleItems()
    // Scratch marks belong to the post's old place.
    const post=(l:Placement[])=>JSON.stringify(l.find(p=>p.id==='scratch-post'))
    if(post(before)!==post(layout)) marks.length=0
    sim.version++
    return null
  }
  /** Toys, their homes, the treat dish and fallen props never rest inside furniture. */
  function settleItems() {
    for(const t of toys){
      if(!t.holder) Object.assign(t,nearestFree(t)??{})
      t.home=nearestFree(t.home)??t.home
    }
    if(treat.active) Object.assign(treat,nearestFree(treat)??{})
    for(const p of props) if(p.state!=='shelf') Object.assign(p,nearestFree(p)??{})
  }
  /** After rearranging, every cat drops what it was doing and chooses afresh; jumps finish first. */
  function replan() {
    for(const c of cats){
      const m=mind(c)
      if(m.jump){m.deferred=undefined; continue}
      if(m.meet) cancelMeet(m.meet)
      release(c,m)
      if(!m.sitting && c.activity!=='boxed') pose(c,'resting',.5+random())
    }
  }
  function rename(id:string,name:string):boolean {
    const r=residents.find(r=>r.id===id), key=name.trim().toLowerCase()
    if(!r) return false
    // Keeping its own name always works, even if an old save holds a duplicate.
    if(r.name.trim().toLowerCase()!==key && residents.some(o=>o!==r && o.name.trim().toLowerCase()===key)) return false
    name=name.trim(); r.name=name
    const c=cats.find(c=>c.id===id); if(c) c.name=name
    sim.version++
    return true
  }
  function note(c:Cat,text:string) {addMoment(c.resident,sim.time,text); sim.version++}
  /** A rest of 4 s or more on a perch counts toward a favorite spot. */
  function finishPerch(c:Cat,m:Mind) {
    const perch=m.sitting
    if(!perch || m.perchedAt===undefined || sim.time-m.perchedAt<4) return
    m.perchedAt=undefined
    const places=c.resident.places, n=places[perch.id]=(places[perch.id]??0)+1
    note(c,`Napped on ${perch.label}.`)
    if(n===2) note(c,`${capital(perch.label)} is a favorite spot.`)
  }
  const idle=(c:Cat)=>{const m=mind(c);return !m.jump&&!m.sitting&&!m.meet&&!m.path.length&&!m.steer&&
    (c.activity==='resting'||c.activity==='grooming')}
  // ponytail: linear scan over cats; bucket by grid cell if 100-cat profiling shows it.
  function socialTarget(c:Cat) {
    let best:Cat|undefined, score=-Infinity
    for(const o of cats){
      if(o===c || !idle(o) || distance(c,o)>4) continue
      const s=(c.resident.affinity[o.id]??0)-distance(c,o)*.05
      if(s>score){score=s;best=o}
    }
    return best
  }
  /** Cat a walks over to cat b and they hold an encounter. */
  function meet(aId:string,bId:string):boolean {
    const a=cats.find(c=>c.id===aId), b=cats.find(c=>c.id===bId)
    if(!a||!b||a===b) return false
    const ma=mind(a), mb=mind(b)
    if(ma.jump||mb.jump||ma.sitting||mb.sitting||ma.meet||mb.meet) return false
    const gap=distance(a,b)||1, spot={x:b.x+(a.x-b.x)/gap*.55,z:b.z+(a.z-b.z)/gap*.55}
    if(!walk(a,ma,isWalkable(spot)?spot:b)) return false
    release(b,mb); pose(b,'resting',60)
    b.heading=Math.atan2(a.x-b.x,a.z-b.z)
    ma.meet=mb.meet={a,b,phase:'approach',arrived:0}
    return true
  }
  function face(c:Cat,o:Cat){if(distance(c,o)>.01) c.heading=Math.atan2(o.x-c.x,o.z-c.z)}
  function advance(c:Cat,e:Encounter) {
    const {a,b}=e
    if(e.phase==='approach'){
      if(c!==a){pose(c,'resting',60);return}
      face(a,b); face(b,a)
      const friendly=(a.resident.affinity[b.id]??0)+(a.resident.temperament.social+b.resident.temperament.social)/2>=.5
      if(!friendly){e.phase='stare'; pose(a,'staring',1.5); pose(b,'staring',1.5); return}
      const dest=[0,1,2,3,4,5].map(i=>({x:a.x+2*Math.sin(i+random()),z:a.z+2*Math.cos(i+random())})).find(isWalkable)
      if(random()<.5 || !dest){e.phase='groom'; pose(a,'socializing',3); pose(b,'socializing',3); return}
      e.phase='chase'
      for(const [cat,to] of [[a,dest],[b,{x:dest.x+.3,z:dest.z+.3}]] as const){
        if(walk(cat,mind(cat),isWalkable(to)?to:dest,true)) cat.activity='chasing'
        else {e.arrived++; pose(cat,'resting',60)}
      }
      if(e.arrived>=2) complete(e,true,'Chased')
      return
    }
    if(e.phase==='chase'){if(++e.arrived>=2) complete(e,true,'Chased'); else pose(c,'resting',60); return}
    if(e.phase==='groom'){complete(e,true,'Groomed');return}
    if(e.phase==='stare'){e.phase='swat'; pose(a,'swatting',.8); pose(b,'swatting',.8); return}
    complete(e,false,'Swatted at')
    walk(a,mind(a),randomFloor())
  }
  function complete(e:Encounter,friendly:boolean,verb:string) {
    const {a,b}=e
    mind(a).meet=mind(b).meet=undefined
    pose(a,'resting',1.5); pose(b,'resting',1.5)
    adjustAffinity(a.resident,b.resident,friendly?.15:-.1)
    for(const [c,o] of [[a,b],[b,a]]){
      note(c,`${verb} ${o.name}.`)
      if(!friendly) continue
      const r=c.resident
      r.needs.contact=clamp(r.needs.contact-.4)
      const n=r.companions[o.id]=(r.companions[o.id]??0)+1
      if(n===2) note(c,`${o.name} is a favorite companion.`)
    }
  }
  /** Ends an encounter without consequences; the other cat settles down. */
  function cancelMeet(e:Encounter) {
    for(const c of [e.a,e.b]){
      const m=minds.get(c.id)
      if(!m) continue
      m.meet=undefined
      if(!m.jump){release(c,m); pose(c,'resting',1.5)}
    }
  }
  /** A floor point at least 2.5 m away, so a carried toy travels far enough to be chased. */
  function farFloor(c:Cat) {
    let p=randomFloor()
    for(let i=0;i<12 && distance(c,p)<2.5;i++) p=randomFloor()
    return p
  }
  function drop(c:Cat) {for(const t of toys) if(t.holder===c.id) t.holder=undefined}
  function played(c:Cat,t:Toy) {
    const r=c.resident, n=r.toys[t.id]=(r.toys[t.id]??0)+1
    if(n===2){note(c,`The ${t.id} is a favorite toy.`)}
  }
  /** Walk to a toy to pick it up, or to tug it from another cat. */
  function fetch(c:Cat,m:Mind,t:Toy) {
    const held=!!t.holder
    if(!walk(c,m,t,held)) return false
    m.intent='toy'; m.toy=t
    return true
  }
  function reachToy(c:Cat,m:Mind,t:Toy) {
    m.intent=undefined
    const holder=t.holder?cats.find(o=>o.id===t.holder):undefined
    if(!holder){
      if(distance(c,t)>.5){ if((m.tries=(m.tries??0)+1)<4 && fetch(c,m,t)){m.tries++;return} pose(c,'resting',1.5); return }
      drop(c); t.holder=c.id; m.toy=t; m.intent='carry'
      if(walk(c,m,farFloor(c))){m.intent='carry'; m.toy=t; c.activity='carrying'; return}
      pose(c,'resting',2); return
    }
    const hm=mind(holder)
    if(holder===c || hm.jump || hm.sitting || hm.meet || hm.tug){pose(c,'resting',1.5);return}
    if(distance(c,holder)>1.2){
      const tries=(m.tries??0)+1
      if(tries<6 && fetch(c,m,t)){m.tries=tries;return}
      pose(c,'resting',1.5); return
    }
    // Tug of war: both pull until one lets go.
    release(holder,hm)
    face(c,holder); face(holder,c)
    m.tug={toy:t,other:holder}; hm.tug={toy:t,other:c}
    pose(c,'tugging',2.5); pose(holder,'tugging',2.5)
  }
  /** Bat one shelf object onto the floor; each kind lands differently. */
  function knock(c:Cat) {
    const onShelf=props.filter(p=>p.state==='shelf')
    if(!onShelf.length) return
    const p=onShelf[Math.floor(random()*onShelf.length)]
    pose(c,'swatting',.8)
    Object.assign(p,{x:-4.2,y:0,z:p.home.z})
    if(p.id==='cup') p.state='broken'
    if(p.id==='plant') p.state='spilled'
    if(p.id==='yarn'){p.state='rolling'; p.vx=1.6+random(); p.vz=(random()-.5)*1.2}
    note(c,`Knocked the ${p.id} off the shelf.`)
  }
  function resolveTug(t:Toy) {
    const pair=cats.filter(c=>mind(c).tug?.toy===t)
    if(pair.length<2){endTug(t);return}
    const [a,b]=pair, pa=a.resident.temperament.playful+.1, pb=b.resident.temperament.playful+.1
    const [winner,loser]=random()*(pa+pb)<pa?[a,b]:[b,a]
    endTug(t)
    t.holder=winner.id
    const wm=mind(winner)
    if(walk(winner,wm,farFloor(winner))){wm.intent='carry'; wm.toy=t; winner.activity='carrying'} else pose(winner,'resting',2)
    pose(loser,'resting',2)
    played(winner,t); played(loser,t)
    // An intact plush can rip: each cat keeps a piece.
    if(t.kind==='plush' && !t.id.endsWith('-tail') && !torn.includes(t.id) && random()<.35){
      const piece=tear(t.id)!
      Object.assign(piece,{x:loser.x,z:loser.z,holder:loser.id})
      const lm=mind(loser)
      if(walk(loser,lm,farFloor(loser))){lm.intent='carry'; lm.toy=piece; loser.activity='carrying'}
      note(winner,`Tore the ${t.id} in a tug with ${loser.name}.`); note(loser,`Tore the ${t.id} in a tug with ${winner.name}.`)
    }
  }
  function endTug(t:Toy) {
    for(const c of cats){const m=mind(c); if(m.tug?.toy===t){m.tug=undefined; if(c.activity==='tugging') pose(c,'resting',1.5)}}
  }
  function chaseLure(c:Cat,m:Mind) {
    const near={x:lure.x+(random()-.5)*.4,z:lure.z+(random()-.5)*.4}
    if(walk(c,m,isWalkable(near)?near:lure,true)) m.intent='lure'
    else pose(c,'resting',1)
  }
  /** Return every toy to its home and release all claims on them. */
  function tidy() {
    for(const t of toys) Object.assign(t,{...t.home,vx:0,vz:0,holder:undefined,active:t.kind==='plush'})
    for(const p of props) Object.assign(p,{...p.home,vx:0,vz:0,state:'shelf'})
    ballOwner=''
    for(const c of cats){
      const m=mind(c)
      if(m.tug || m.intent==='toy'||m.intent==='carry'||m.intent==='lure'||m.intent==='play'){release(c,m); if(!m.jump) pose(c,'resting',1.5)}
    }
  }
  function available(id:string):Partial<Record<Action,boolean>> {
    const c=cats.find(c=>c.id===id)
    if(!c) return {}
    const air=!!mind(c).jump
    return {toy:toys.some(t=>t.kind==='plush'&&t.active&&(!t.holder||t.holder===id)),pet:!air,treat:!air,ball:!air,lure:!air}
  }
  return sim
}
