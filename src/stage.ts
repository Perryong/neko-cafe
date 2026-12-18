import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {createRoom} from './room';
import {createCat,poseCat} from './cats';
import {createWorldView} from './world-view';
import {DEFAULT_LAYOUT,PERCHES,type PieceId,type Placement} from './layout';
import type {Point} from './layout';
import type {createSimulation} from './simulation';

type Simulation = ReturnType<typeof createSimulation>;
type Hooks = {
  select:(id:string)=>void;
  move:(point:Point,perch:boolean)=>void;
  ball:(point:Point)=>void;
  steer:(dx:number,dz:number,run:boolean)=>void;
  tick:(dt:number)=>void;
};
export function createStage(host:HTMLElement, sim:Simulation, hooks:Hooks) {
  const renderer = new THREE.WebGLRenderer({alpha:true,antialias:true,powerPreference:'high-performance'});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio,1.75));
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  renderer.setClearColor(0x000000,0);
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.18;
  const canvas=renderer.domElement;
  canvas.setAttribute('aria-label','Interactive 3D café'); canvas.tabIndex=0;
  host.prepend(canvas);
  const scene=new THREE.Scene();
  const camera=new THREE.OrthographicCamera(-9,9,8,-8,.1,100);
  const controls=new OrbitControls(camera,canvas);
  controls.enableDamping=true;controls.enablePan=false;controls.rotateSpeed=.65;
  controls.minPolarAngle=.22;controls.maxPolarAngle=Math.PI*.48;
  controls.minZoom=.68;controls.maxZoom=4.2;
  const initial=new THREE.Vector3(12,11.7,16);
  const origin=new THREE.Vector3(0,1.35,0);
  let following=false, reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  let selected=sim.cats[0].id;
  function overview(){
    following=false;controls.target.copy(origin);camera.position.copy(initial).add(origin);
    camera.zoom=1;camera.updateProjectionMatrix();controls.update();
  }
  overview();
  const world=createWorldView(scene,renderer,sim);
  const floorShadow=new THREE.Mesh(new THREE.PlaneGeometry(100,100),new THREE.ShadowMaterial({color:0x796443,opacity:.22}));
  floorShadow.rotation.x=-Math.PI/2;floorShadow.position.y=-.44;floorShadow.receiveShadow=true;scene.add(floorShadow);
  const room=createRoom();scene.add(room);
  // Each movable piece hangs from a pivot: the outer group stands at the piece's centre and turns,
  // the inner group undoes the default centre so meshes keep their authored coordinates.
  const pivots=new Map<PieceId,THREE.Group>();
  for(const p of DEFAULT_LAYOUT){
    const outer=new THREE.Group(),inner=new THREE.Group();
    inner.position.set(-p.x,0,-p.z);outer.add(inner);outer.userData.pivot=p.id;scene.add(outer);pivots.set(p.id,outer);
  }
  const tagged:THREE.Object3D[]=[];scene.traverse(o=>{if(o.userData.piece)tagged.push(o);});
  for(const o of tagged)pivots.get(o.userData.piece)!.children[0].add(o);
  let shownLayout='';
  // Rearrange mode: overhead view, furniture drags instead of cat commands.
  type EditHooks={pick:(id:PieceId)=>void;drop:(id:PieceId,x:number,z:number)=>void};
  let editing:EditHooks|undefined, saved:{position:THREE.Vector3;target:THREE.Vector3;zoom:number;following:boolean}|undefined;
  let grab:{id:PieceId;from:THREE.Vector3;start:Placement}|undefined, preview:Placement|undefined, chosen:PieceId|undefined;
  const outline=new THREE.BoxHelper(new THREE.Object3D(),0xe49a45);outline.visible=false;scene.add(outline);
  function placePieces(layout:Placement[]){
    if(preview)layout=layout.map(p=>p.id===preview!.id?preview!:p);
    const key=JSON.stringify(layout);if(key===shownLayout)return;shownLayout=key;
    for(const p of layout){const g=pivots.get(p.id)!;g.position.set(p.x,0,p.z);g.rotation.y=-p.turn*Math.PI/2;}
  }
  placePieces(sim.layout());
  // Meshes follow the population by cat ID; an appearance edit rebuilds that cat.
  const meshes=new Map<string,{group:THREE.Group;look:string}>();
  // Geometry and materials are shared across cats; only the skeleton's bone texture is per cat.
  const drop=(g:THREE.Group)=>{scene.remove(g);g.traverse(o=>{if(o instanceof THREE.SkinnedMesh) o.skeleton.dispose();});};
  function syncCats(){
    const live=new Set(sim.cats.map(c=>c.id));
    for(const [id,m] of meshes) if(!live.has(id)){drop(m.group);meshes.delete(id);}
    for(const c of sim.cats){
      const look=JSON.stringify(c.resident.appearance), had=meshes.get(c.id);
      if(had?.look===look) continue;
      if(had) drop(had.group);
      const group=createCat(c.resident.appearance);
      group.userData.catId=c.id;scene.add(group);meshes.set(c.id,{group,look});
    }
  }
  syncCats();
  // Original plush toys and a feather lure.
  const soft=(color:string)=>new THREE.MeshStandardMaterial({color,roughness:.95});
  const fish=new THREE.Group();
  const fishBody=new THREE.Mesh(new THREE.SphereGeometry(.12,12,8),soft('#5d9c94'));fishBody.scale.set(.7,.8,1.5);
  const fishTail=new THREE.Mesh(new THREE.ConeGeometry(.09,.14,4),soft('#e3a35a'));fishTail.rotation.x=Math.PI/2;fishTail.position.z=-.22;
  fish.add(fishBody,fishTail);
  const mouse=new THREE.Group();
  const mouseBody=new THREE.Mesh(new THREE.SphereGeometry(.1,12,8),soft('#a7a39b'));mouseBody.scale.set(.8,.75,1.3);
  for(const s of [-1,1]){const ear=new THREE.Mesh(new THREE.SphereGeometry(.045,8,6),soft('#d9a19a'));ear.position.set(s*.06,.08,.07);ear.scale.z=.4;mouse.add(ear);}
  const mouseTail=new THREE.Mesh(new THREE.CylinderGeometry(.008,.008,.25,4),soft('#d9a19a'));mouseTail.rotation.x=Math.PI/2;mouseTail.position.z=-.22;
  mouse.add(mouseBody,mouseTail);
  const lure=new THREE.Group();
  ['#c9773a','#4f7f74','#b0505a'].forEach((color,i)=>{const f=new THREE.Mesh(new THREE.ConeGeometry(.04,.22,5),soft(color));f.rotation.z=(i-1)*.5;f.position.y=.1;lure.add(f);});
  const toyMeshes:Record<string,THREE.Group>={fish,mouse,lure};
  for(const g of Object.values(toyMeshes)){g.traverse(o=>{o.castShadow=true;});scene.add(g);}
  const marker=new THREE.Mesh(new THREE.RingGeometry(.49,.535,48),new THREE.MeshBasicMaterial({color:0xe49a45,side:THREE.DoubleSide,transparent:true,opacity:.9,depthWrite:false}));
  marker.rotation.x=-Math.PI/2;scene.add(marker);
  const ball=new THREE.Group();
  const sphere=new THREE.Mesh(new THREE.SphereGeometry(.165,16,12),new THREE.MeshStandardMaterial({color:0xcc7663}));
  sphere.castShadow=true;ball.add(sphere);
  for(const angle of [-.75,-.3,.24,.72]){
    const ring=new THREE.Mesh(new THREE.TorusGeometry(.16,.009,4,24),new THREE.MeshStandardMaterial({color:0xf9b69a}));
    ring.rotation.set(.65,angle,0);ball.add(ring);
  }
  ball.userData.ball=true;scene.add(ball);
  const dish=new THREE.Group();
  const bowl=new THREE.Mesh(new THREE.CylinderGeometry(.27,.23,.09,24),new THREE.MeshStandardMaterial({color:0x51867d}));
  bowl.castShadow=true;dish.add(bowl);
  for(let n=0;n<6;n++){
    const biscuit=new THREE.Mesh(new THREE.IcosahedronGeometry(.061),new THREE.MeshStandardMaterial({color:0xbb7637}));
    biscuit.position.set(Math.sin(n*2.4)*.12,.085,Math.cos(n*2.4)*.11);dish.add(biscuit);
  }
  scene.add(dish);
  const label=host.querySelector<HTMLDivElement>('.cat-marker')!;
  const projected=new THREE.Vector3();
  const resize=new ResizeObserver(()=>{
    const w=host.clientWidth,h=host.clientHeight;if(!w||!h)return;
    const height=Math.max(11.45,16.55*h/w);
    camera.left=-height*w/h/2;camera.right=-camera.left;camera.top=height/2;camera.bottom=-height/2;
    camera.updateProjectionMatrix();renderer.setSize(w,h,false);
  });resize.observe(host);
  const ray=new THREE.Raycaster();
  const plane=new THREE.Plane(new THREE.Vector3(0,1,0),0);
  function aim(e:PointerEvent){
    const rect=canvas.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2((e.clientX-rect.left)/rect.width*2-1,1-(e.clientY-rect.top)/rect.height*2),camera);
  }
  function pick(e:PointerEvent){
    aim(e);
    const hits=ray.intersectObjects([...[...meshes.values()].map(m=>m.group),room,...pivots.values(),...(ball.visible?[ball]:[])],true);
    for(const hit of hits){
      let o:THREE.Object3D|null=hit.object;
      while(o){
        if(o.userData.catId) return {cat:o.userData.catId as string};
        if(o.userData.ball) return {toy:true};
        if(o.userData.perch){
          const p=PERCHES.find(p=>p.id===o!.userData.perch);
          if(p)return {point:p.landing,perch:true};
        }
        if(o.userData.floor)return {point:{x:hit.point.x,z:hit.point.z},perch:false};
        o=o.parent;
      }
      // Opaque furniture blocks selection through its surface.
      if(hit.object instanceof THREE.Mesh) return;
    }
  }
  const pointers=new Set<number>();
  let startX=0,startY=0,dragged=false,multi=false,toy=false;
  const floorAt=(e:PointerEvent)=>{aim(e);return ray.ray.intersectPlane(plane,new THREE.Vector3());};
  function pieceUnder(e:PointerEvent){
    aim(e);
    for(const hit of ray.intersectObjects([...pivots.values()],true)){
      let o:THREE.Object3D|null=hit.object;
      while(o){if(o.userData.pivot)return o.userData.pivot as PieceId;o=o.parent;}
    }
  }
  canvas.addEventListener('pointerdown',e=>{
    if(editing){
      const id=pieceUnder(e),from=floorAt(e);
      if(id&&from){grab={id,from,start:sim.layout().find(p=>p.id===id)!};canvas.setPointerCapture?.(e.pointerId);}
      e.stopImmediatePropagation();return;
    }
    pointers.add(e.pointerId);multi=pointers.size>1||multi;
    if(pointers.size===1){startX=e.clientX;startY=e.clientY;dragged=false;toy=!!pick(e)?.toy;controls.enabled=!toy;}
    if(multi){toy=false;controls.enabled=true;}
  },true);
  const STEP=.25,snap=(v:number)=>Math.round(v/STEP)*STEP;
  canvas.addEventListener('pointermove',e=>{
    if(editing&&grab){
      const p=floorAt(e);if(!p)return;
      preview={...grab.start,x:grab.start.x+snap(p.x-grab.from.x),z:grab.start.z+snap(p.z-grab.from.z)};
      return;
    }
    if(pointers.has(e.pointerId)&&Math.hypot(e.clientX-startX,e.clientY-startY)>6)dragged=true;
  });
  function release(e:PointerEvent){
    if(editing){
      if(grab){
        const g=grab,p=preview;grab=undefined;preview=undefined;
        if(p&&(p.x!==g.start.x||p.z!==g.start.z))editing.drop(g.id,p.x,p.z);else editing.pick(g.id);
      }
      return;
    }
    if(!pointers.delete(e.pointerId))return;
    if(!multi&&e.type==='pointerup'&&e.button===0){
      if(toy){aim(e);const p=ray.ray.intersectPlane(plane,new THREE.Vector3());if(p)hooks.ball(p);}
      else if(!dragged){
        const hit=pick(e);
        if(hit?.cat)hooks.select(hit.cat);
        else if(hit?.point)hooks.move(hit.point,!!hit.perch);
      }
    }
    if(!pointers.size){multi=false;toy=false;controls.enabled=true;}
  }
  canvas.addEventListener('pointerup',release);canvas.addEventListener('pointercancel',release);
  const pressed=new Set<string>();
  const arrows=['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyW','KeyA','KeyS','KeyD','ShiftLeft','ShiftRight'];
  window.addEventListener('keydown',e=>{
    if(editing||document.querySelector('dialog[open]')||e.altKey||e.ctrlKey||e.metaKey)return;
    if(arrows.includes(e.code)){pressed.add(e.code);e.preventDefault();}
  });
  window.addEventListener('keyup',e=>pressed.delete(e.code));
  window.addEventListener('blur',()=>pressed.clear());
  const side=new THREE.Vector3(),forward=new THREE.Vector3();
  let last=performance.now(),time=0;
  let simClock=0;
  const loop=(now:number)=>{
    const dt=Math.min((now-last)/1000,.08);last=now;
    const right=Number(pressed.has('KeyD')||pressed.has('ArrowRight'))-Number(pressed.has('KeyA')||pressed.has('ArrowLeft'));
    const up=Number(pressed.has('KeyW')||pressed.has('ArrowUp'))-Number(pressed.has('KeyS')||pressed.has('ArrowDown'));
    if(right||up){
      camera.getWorldDirection(forward);forward.y=0;forward.normalize();
      side.crossVectors(forward,camera.up).normalize();
      hooks.steer(side.x*right+forward.x*up,side.z*right+forward.z*up,pressed.has('ShiftLeft')||pressed.has('ShiftRight'));
    }
    hooks.tick(dt);
    time=simClock;
    syncCats();placePieces(sim.layout());
    sim.cats.forEach((c,i)=>{
      const g=meshes.get(c.id)!.group;
      g.position.set(c.x,c.y,c.z);g.rotation.y=c.heading;
      poseCat(g,c.activity,time,i*.87,{paw:c.resident.paw,progress:c.jumpProgress,variant:c.variant});
    });
    for(const t of sim.toys){
      const g=toyMeshes[t.id];if(!g)continue;
      g.visible=t.active;
      const h=t.holder?sim.cats.find(c=>c.id===t.holder):undefined;
      g.position.set(t.x,h?h.y+.42:t.kind==='lure'?.12+.06*Math.sin(time*9):.1,t.z);
      g.rotation.y=h?h.heading:t.x*.7+t.z;
      // A torn plush keeps only its front half.
      if(t.kind==='plush') g.scale.z=world.torn(t.id)?.6:1;
    }
    // Outdoor shadow fades with the daylight that casts it.
    floorShadow.material.opacity=.22*Math.min(1,sim.env.daylight()*1.6);
    world.update(time,camera,sim.cats.map(c=>({id:c.id,group:meshes.get(c.id)!.group,heading:c.heading})));
    const active=sim.cats.find(c=>c.id===selected)??sim.cats[0];
    marker.position.set(active.x,active.y+.023,active.z);
    outline.visible=!!(editing&&chosen);if(outline.visible)outline.setFromObject(pivots.get(chosen!)!);
    if(following&&!editing){
      const dest=new THREE.Vector3(active.x,active.y+.52,active.z);
      const shift=dest.sub(controls.target).multiplyScalar(reduced?1:1-Math.exp(-6*dt));
      camera.position.add(shift);controls.target.add(shift);
    }
    ball.visible=sim.ball.active;ball.position.set(sim.ball.x,.17,sim.ball.z);
    ball.rotation.y=sim.ball.x*2+sim.ball.z;
    dish.visible=sim.treat.active;dish.position.set(sim.treat.x,.06,sim.treat.z);
    controls.enableDamping=!reduced;
    controls.update();renderer.render(scene,camera);
    projected.set(active.x,active.y+1.17,active.z).project(camera);
    label.style.left=(projected.x*50+50)+'%';label.style.top=(50-projected.y*50)+'%';
    label.hidden=Math.abs(projected.x)>.96||Math.abs(projected.y)>.93;
  };
  renderer.setAnimationLoop(loop);
  return {
    select(id:string){selected=id;},
    follow(on:boolean){
      if(!on){overview();return;}
      following=true;
      const c=sim.cats.find(c=>c.id===selected)??sim.cats[0];
      const old=controls.target.clone();controls.target.set(c.x,c.y+.52,c.z);
      camera.position.add(controls.target).sub(old);
      camera.zoom=2.65;camera.updateProjectionMatrix();controls.update();
    },
    overview,setReduced(value:boolean){reduced=value;},
    /** Enter or leave Rearrange mode. Leaving restores the camera exactly as it was. */
    edit(on:boolean,hooks?:EditHooks){
      if(on&&!editing){
        saved={position:camera.position.clone(),target:controls.target.clone(),zoom:camera.zoom,following};
        editing=hooks;pressed.clear();
        // A pointer still down from before can't finish its café gesture; forget it.
        pointers.clear();multi=false;toy=false;
        controls.enabled=false;controls.minPolarAngle=0;controls.target.set(0,0,.8);camera.position.set(0,30,6.8);
        camera.zoom=1;camera.updateProjectionMatrix();controls.update();
      }else if(!on&&editing){
        editing=undefined;grab=undefined;preview=undefined;chosen=undefined;
        controls.minPolarAngle=.22;controls.enabled=true;
        camera.position.copy(saved!.position);controls.target.copy(saved!.target);camera.zoom=saved!.zoom;following=saved!.following;
        camera.updateProjectionMatrix();controls.update();
      }
    },
    /** Outline the piece being worked on in Rearrange mode. */
    choose(id:PieceId|undefined){chosen=id;},
    /** Stop or restart rendering, e.g. while the motion viewer has the screen. */
    setActive(on:boolean){last=performance.now();renderer.setAnimationLoop(on?loop:null);},
    advanceClock(dt:number){simClock+=dt;},
    /** Fraction (0–1) of the canvas where a floor point appears. */
    toScreen(x:number,z:number){const v=new THREE.Vector3(x,0,z).project(camera);return {x:v.x/2+.5,y:.5-v.y/2};},
    visible(){return sim.cats.filter(c=>{const v=new THREE.Vector3(c.x,c.y+.4,c.z).project(camera);return Math.abs(v.x)<=1&&Math.abs(v.y)<=1;}).length;},
    look:()=>world.look(),
    memory:()=>({...renderer.info.memory}),
    /** World centre of a piece's meshes (for tests). */
    pieceAt(id:PieceId){const c=new THREE.Box3().setFromObject(pivots.get(id)!).getCenter(new THREE.Vector3());return {x:c.x,z:c.z};},
    stats(){return {cats:meshes.size,drawCalls:renderer.info.render.calls,triangles:renderer.info.render.triangles};}
  };
}
