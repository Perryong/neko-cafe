import { distance, isWalkable, PERCHES, route, type Perch, type Point } from './layout'

const coats=['ginger','tuxedo','cream','tabby','calico'] as const
const names=['Miso','Sesame','Mochi','Olive','Maple']
export type Coat=typeof coats[number]
export type Activity='walking'|'running'|'resting'|'grooming'|'perching'|'jumping'|'petting'|'eating'|'playing'
export type Action='move'|'run'|'steer'|'perch'|'jump'|'pet'|'call'|'ball'|'treat'
export interface Cat extends Point {
  id:string; name:string; coat:Coat; y:number; heading:number; activity:Activity
  activityTime:number; jumpProgress:number
}
type Target=Point & {run?:boolean}
interface Command { action:Action; point?:Target }
interface Jump { start:Point & {y:number}; end:Point & {y:number}; duration:number; perch?:Perch }
interface Mind {
  path:Point[]; timer:number; target?:Perch; sitting?:Perch; jump?:Jump; deferred?:Command
  intent?:'eat'|'play'; hunger:number; pace:number; steer?:Point
}
const TICK=1/60
const starts=[{x:-1.7,z:1.95},{x:1.24,z:-.65},{x:.85,z:2.75},{x:-5.1,z:-1.5},{x:3.8,z:.08}]

export function createSimulation(seed=7301,count=5) {
  let state=seed>>>0, remainder=0
  const random=()=>{ state=(Math.imul(1664525,state)+1013904223)>>>0; return state/4294967296 }
  function randomFloor():Point {
    let p:Point
    do {p={x:(random()-.5)*10.7,z:(random()-.5)*7.8}} while(!isWalkable(p))
    return p
  }
  const cats:Cat[]=[], minds=new Map<string,Mind>(), reservations=new Map<string,string>()
  const ball={x:1.64,z:1.78,vx:0,vz:0,active:false}
  const treat={x:0,z:2.35,active:false}
  let foodTime=0, ballOwner=''
  for(let i=0;i<Math.min(100,Math.max(1,Math.floor(count)));i++){
    const index=i%5, name=names[index]+(i>=5?' '+(1+Math.floor(i/5)):'')
    const window=PERCHES[0], sitting=i===3?window:undefined
    const cat:Cat={id:name.toLowerCase().replace(' ','-'), name,coat:coats[index],
      ...(starts[i]??randomFloor()),y:sitting?.landing.y??0,heading:[.45,-.95,2.2,1.25,-.5][index],
      activity:sitting?'perching':i===1?'grooming':'resting', activityTime:0,jumpProgress:0}
    cats.push(cat)
    minds.set(cat.id,{path:[],timer:i===0?.75:3+random()*6,sitting,hunger:.55+random()*.4,pace:.77+random()*.22})
    if(sitting) reservations.set(sitting.id,cat.id)
  }
  function pose(c:Cat, activity:Activity, duration:number) {
    c.activity=activity; c.activityTime=0
    minds.get(c.id)!.timer=duration
  }
  function release(c:Cat,m:Mind) {
    if(m.target && m.target!==m.sitting) reservations.delete(m.target.id)
    m.target=undefined; m.path=[]; m.intent=undefined; m.steer=undefined
    if(ballOwner===c.id) ballOwner=''
  }
  function beginJump(c:Cat,m:Mind,end:Jump['end'],perch?:Perch) {
    m.jump={start:{x:c.x,y:c.y,z:c.z},end,duration:.76+.16*Math.abs(c.y-end.y),perch}
    if(distance(c,end)>.01) c.heading=Math.atan2(end.x-c.x,end.z-c.z)
    c.jumpProgress=0
    pose(c,'jumping',m.jump.duration)
  }
  function walk(c:Cat,m:Mind,end:Point,fast=false) {
    const path=route(c,end)
    if(!path.length) return false
    release(c,m); m.path=path
    pose(c,fast?'running':'walking',0)
    return true
  }
  function apply(c:Cat,action:Action,p?:Target):boolean {
    const m=minds.get(c.id)!
    if(p && (!Number.isFinite(p.x)||!Number.isFinite(p.z))) return false
    let perch:Perch|undefined
    if(action==='perch'){
      perch=PERCHES.reduce((a,b)=>distance(a.landing,p??c)<distance(b.landing,p??c)?a:b)
      if(reservations.has(perch.id) && reservations.get(perch.id)!==c.id) return false
    }
    if(m.jump){m.deferred={action,point:p}; return true}
    if(action==='pet') {
      release(c,m); pose(c,'petting',2.6); return true
    }
    if(m.sitting){
      if(perch===m.sitting) {pose(c,'perching',8); return true}
      const seat=m.sitting
      release(c,m)
      m.deferred=action==='jump'?undefined:{action,point:p}
      beginJump(c,m,{...seat.approach,y:0})
      return true
    }
    if(action==='perch' && perch) {
      if(!walk(c,m,perch.approach)) return false
      reservations.set(perch.id,c.id); m.target=perch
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
    if(action==='ball'||action==='treat') {
      const candidate=p??{x:c.x+.55*Math.sin(c.heading),z:c.z+.55*Math.cos(c.heading)}
      const spot=isWalkable(candidate)?candidate:{x:c.x,z:c.z}
      if(!walk(c,m,spot)) return false
      if(action==='ball'){
        if(ballOwner) {
          const old=minds.get(ballOwner)!
          old.intent=undefined
        }
        Object.assign(ball,{x:spot.x,z:spot.z,vx:0,vz:0,active:true})
        ballOwner=c.id; m.intent='play'
      } else {
        Object.assign(treat,{x:spot.x,z:spot.z,active:true})
        foodTime=12; m.intent='eat'
        // Two feeding spots leave space beside the resident that received the dish.
        const others=cats.filter(o=>o!==c && !minds.get(o.id)!.sitting && !minds.get(o.id)!.jump)
          .sort((a,b)=>minds.get(b.id)!.hunger-minds.get(a.id)!.hunger)
        for(const [i,o] of others.slice(0,2).entries()) {
          const other=minds.get(o.id)!, slot={x:spot.x+(i===0?.48:-.48),z:spot.z+.23}
          if(other.hunger>.55 && walk(o,other,slot)) other.intent='eat'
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
    if(m.sitting){apply(c,'jump'); return}
    const roll=random()
    if(ball.active && !ballOwner && roll<.36 && Math.hypot(ball.vx,ball.vz)<.75 && walk(c,m,ball)){
      m.intent='play'; ballOwner=c.id; return
    }
    if(roll<.2){
      const free=PERCHES.filter(p=>!reservations.has(p.id))
      const perch=free[Math.floor(random()*free.length)]
      if(perch && apply(c,'perch',perch.landing)) return
    }
    if(roll<.56 && walk(c,m,randomFloor())) return
    pose(c,roll<.76?'grooming':'resting',2.8+random()*5)
  }
  function arrive(c:Cat,m:Mind) {
    if(m.target){beginJump(c,m,m.target.landing,m.target);return}
    const intent=m.intent
    release(c,m)
    if(intent==='eat' && treat.active){
      m.hunger=Math.max(0,m.hunger-.5)
      pose(c,'eating',3.2)
    } else if(intent==='play' && ball.active){
      if(distance(c,ball)>.38) {
        if(walk(c,m,ball)){m.intent='play'; ballOwner=c.id;return}
      } else {
        const angle=c.heading+(random()-.5)*1.3
        ball.vx=Math.sin(angle)*2.4; ball.vz=Math.cos(angle)*2.4
      }
      pose(c,'playing',1.45)
    } else pose(c,'resting',1.6+random()*2.5)
  }
  function tick() {
    if(treat.active && (foodTime-=TICK)<=0) treat.active=false
    if(ball.active){
      const x=ball.x+ball.vx*TICK,z=ball.z+ball.vz*TICK
      if(isWalkable({x,z:ball.z})) ball.x=x
      else ball.vx*=-.65
      if(isWalkable({x:ball.x,z})) ball.z=z
      else ball.vz*=-.65
      ball.vx*=.982; ball.vz*=.982
    }
    // Give right-of-way to a resident already in the same small floor cell.
    const occupied=new Set<number>()
    for(const c of cats){
      const m=minds.get(c.id)!
      c.activityTime+=TICK; m.timer-=TICK; m.hunger=Math.min(1,m.hunger+TICK*.0015)
      if(m.jump){
        const j=m.jump, progress=Math.min(1,c.activityTime/j.duration)
        const t=Math.min(1,Math.max(0,(progress-.14)/.70))
        c.jumpProgress=progress
        c.x=j.start.x+(j.end.x-j.start.x)*t; c.z=j.start.z+(j.end.z-j.start.z)*t
        c.y=j.start.y+(j.end.y-j.start.y)*t+2*t*(1-t)
        if(progress>=1){
          if(m.sitting && m.sitting!==j.perch) reservations.delete(m.sitting.id)
          m.sitting=j.perch; m.target=undefined; m.jump=undefined
          pose(c,j.perch?'perching':'resting',j.perch?6+random()*7:2)
          const pending=m.deferred; m.deferred=undefined
          if(pending) apply(c,pending.action,pending.point)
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
        const d=TICK*m.pace*(c.activity==='running'?2.75:1.3)*slow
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
      } else if(m.timer<=0) decide(c,m)
    }
  }
  return {
    cats,ball,treat,
    command(id:string,action:Action,point?:Target) {
      const c=cats.find(cat=>cat.id===id)
      return c?apply(c,action,point):false
    },
    step(dt:number) {
      if(!Number.isFinite(dt)||dt<=0) return
      remainder+=dt
      while(remainder+1e-10>=TICK){tick();remainder-=TICK}
    }
  }
}
