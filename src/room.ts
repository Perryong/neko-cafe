import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

function texture(width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  draw(ctx);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

function seeded(seed: number) {
  return () => ((seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296);
}

function floorboards() {
  const random = seeded(19);
  return texture(1536, 1152, c => {
    c.fillStyle = '#825939'; c.fillRect(0, 0, 1536, 1152);
    for (let row = 0; row < 24; row++) {
      for (let x = -Math.floor(random() * 320); x < 1536;) {
        const width = 270 + Math.floor(random() * 210), y = row * 48;
        c.fillStyle = ['#cd9869','#d7a675','#d4a06e','#ce996c','#deb183','#dba976'][Math.floor(random() * 6)];
        c.fillRect(x+1,y+1,width-2,46);
        c.fillStyle='rgba(255,239,201,.35)'; c.fillRect(x+1,y+1,width-2,1.4);
        for(let i=0;i<24;i++) {
          const xx=x+random()*width, yy=y+2+random()*42, len=random()*(width+x-xx);
          c.beginPath(); c.moveTo(xx,yy); c.bezierCurveTo(xx+len*.4,yy-3,xx+len*.65,yy+2,xx+len,yy);
          c.strokeStyle=i%3?'rgba(109,62,28,.16)':'rgba(255,232,178,.42)'; c.lineWidth=.6+random(); c.stroke();
        }
        x+=width;
      }
    }
  });
}

function wovenRug() {
  const random = seeded(706);
  return texture(960,640,c=>{
    c.fillStyle='#ba694c';c.fillRect(0,0,960,640);
    for(const [inset,width,color] of [[9,7,'#e8be89'],[20,4,'#623f37'],[29,27,'#785247'],[48,3,'#f4ce9d'],[60,5,'#d89569']] as const){
      c.strokeStyle=color;c.lineWidth=width;c.strokeRect(inset,inset,960-2*inset,640-2*inset);
    }
    const diamond=(x:number,y:number,w:number,h:number,color:string)=>{
      c.fillStyle=color;c.beginPath();c.moveTo(x,y-h);c.lineTo(x+w,y);c.lineTo(x,y+h);c.lineTo(x-w,y);c.closePath();c.fill();
    };
    for(let x=42;x<930;x+=28) for(const y of [29,611]) diamond(x,y,7,5,'#dbaa78');
    for(let y=48;y<610;y+=28) for(const x of [29,931]) diamond(x,y,5,7,'#dbaa78');
    for(let r=0;r<7;r++) for(let j=0;j<12;j++){
      const x=91+j*69+(r%2)*29,y=98+r*72;
      diamond(x,y,10,5,'#db976e');diamond(x,y,3,10,'#dc9b72');
    }
    for (const [w,h,color] of [[146,114,'#d8996b'],[132,100,'#794f43'],[116,85,'#ddb384'],[96,68,'#ae6049'],[66,49,'#82564a'],[47,35,'#e0b27e'],[28,21,'#aa654d']] as const) diamond(480,320,w,h,color);
    for(const x of [181,779]){diamond(x,320,61,49,'#da996a');diamond(x,320,48,36,'#885648');diamond(x,320,28,21,'#dcb183');}
    for(let y=0;y<640;y+=3){c.fillStyle='rgba(255,226,185,.11)';c.fillRect(0,y,960,1);}
    for(let i=0;i<15000;i++){c.fillStyle=random()>.5?'#ffffff12':'#34190d19';c.fillRect(random()*960,random()*640,2,1);}
  });
}

function garden() {
  const r=seeded(71);
  return texture(880,470,c=>{
    const sky=c.createLinearGradient(0,0,0,470);sky.addColorStop(0,'#a2c5bf');sky.addColorStop(.65,'#e9e3b5');sky.addColorStop(1,'#b7ba8b');
    c.fillStyle=sky;c.fillRect(0,0,880,470);
    for(const [base,amp,color] of [[265,54,'#b0bda5'],[327,65,'#8da78e'],[390,42,'#79957d']] as const){
      c.beginPath();c.moveTo(0,470);for(let x=0;x<900;x+=6)c.lineTo(x,base+Math.sin(x*.009+base)*amp+Math.sin(x*.017)*15);c.lineTo(900,470);c.fillStyle=color;c.fill();
    }
    for(let i=0;i<22;i++){
      const x=r()*880,y=230+r()*230, radius=20+r()*47;
      c.fillStyle='#697c64';c.fillRect(x-2,y,4,470-y);
      for(let j=0;j<16;j++){
        c.fillStyle=['#8ea77d','#a1b386','#819d7c','#aebc8a'][Math.floor(r()*4)];c.beginPath();c.arc(x+(r()-.5)*radius,y+(r()-.5)*radius,radius*(.22+r()*.27),0,Math.PI*2);c.fill();
      }
    }
    for(const start of [0,875]) {
      const dir=start? -1:1;
      c.strokeStyle='#69745a';c.lineWidth=12;c.beginPath();c.moveTo(start,210);c.quadraticCurveTo(start+100*dir,83,start+255*dir,60);c.stroke();
      for(let i=0;i<230;i++){
        let x=r()*325,y=140-x*.32+(r()-.56)*115;
        c.fillStyle=['#738967','#8fa179','#b4bc83','#c2c58f'][Math.floor(r()*4)];c.beginPath();c.ellipse(start+x*dir,y,4+r()*7,3+r()*4,r()-.5,0,7);c.fill();
      }
    }
  });
}

function signboard() {
  return texture(840,260,c=>{
    c.fillStyle='#2d4d45';c.fillRect(0,0,840,260);
    c.strokeStyle='#d6b879';c.lineWidth=2;c.strokeRect(13,12,814,236);c.strokeRect(20,19,800,222);
    c.fillStyle='#fae4ad';c.textAlign='center';c.font='22px Georgia, serif';c.fillText('喫  茶  店',420,64);
    c.font='bold 93px Georgia, serif';c.fillText('Neko Café',420,159);
    c.font='17px sans-serif';c.fillText('C O F F E E    ·    T E A    ·    C A T S',420,209);
    for(const x of [124,716]) {c.fillStyle='#e0c18b';c.beginPath();c.moveTo(x,111);c.lineTo(x+8,125);c.lineTo(x,139);c.lineTo(x-8,125);c.fill();}
  });
}

export function createRoom(): THREE.Group {
  const room=new THREE.Group();
  const boxGeo=new THREE.BoxGeometry(1,1,1), softGeo=new RoundedBoxGeometry(1,1,1,2,.095);
  const sphereGeo=new THREE.SphereGeometry(.5,12,9);
  const cylinderGeo=new THREE.CylinderGeometry(.5,.5,1,24);
  const coneGeo=new THREE.CylinderGeometry(.28,.5,1,32);
  const potGeo=new THREE.CylinderGeometry(.5,.38,1,24);
  const ringGeo=new THREE.TorusGeometry(.5,.039,6,24);
  const groups=new Map<string,{geo:THREE.BufferGeometry,mat:THREE.MeshStandardMaterial,matrices:THREE.Matrix4[], tag?:string, piece?:string}>();
  // Movable furniture is instanced separately per piece so the stage can move each one.
  let piece:string|undefined;
  const mats=new Map<string,THREE.MeshStandardMaterial>();
  const dummy=new THREE.Object3D(), rand=seeded(441);
  const teak='#865438', honey='#ad7950', trim='#68442f', lightwood='#bd8c5c', cream='#efe1bd', brass='#bd985c', dark='#403d32', clay='#b96946', teal='#537b6c';
  function material(color:string) {
    if(!mats.has(color)) mats.set(color,new THREE.MeshStandardMaterial({color,roughness:.84}));
    return mats.get(color)!;
  }
  function part(geo:THREE.BufferGeometry,color:string,x:number,y:number,z:number,w:number,h:number,d:number,rx=0,ry=0,rz=0,tag?:string){
    const key=geo.uuid+color+(tag||'')+'|'+(piece||'');if(!groups.has(key)) groups.set(key,{geo,mat:material(color),matrices:[],tag,piece});
    dummy.position.set(x,y,z);dummy.rotation.set(rx,ry,rz);dummy.scale.set(w,h,d);dummy.updateMatrix();groups.get(key)!.matrices.push(dummy.matrix.clone());
  }
  function box(x:number,y:number,z:number,w:number,h:number,d:number,col:string,tag?:string,soft=false){part(soft?softGeo:boxGeo,col,x,y,z,w,h,d,0,0,0,tag);}
  function cyl(x:number,y:number,z:number,w:number,h:number,col:string,tag?:string){part(cylinderGeo,col,x,y,z,w,h,w,0,0,0,tag);}
  function oval(x:number,y:number,z:number,w:number,h:number,d:number,col:string,rz=0,ry=0){part(sphereGeo,col,x,y,z,w,h,d,0,ry,rz);}
  function ring(x:number,y:number,z:number,w:number,h:number,d:number,col:string,rx=0,ry=0){part(ringGeo,col,x,y,z,w,h,d,rx,ry);}
  function rod(ax:number,ay:number,az:number,bx:number,by:number,bz:number,radius:number,col:string) {
    const a=new THREE.Vector3(ax,ay,az),b=new THREE.Vector3(bx,by,bz),v=b.clone().sub(a);
    const e=new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),v.clone().normalize()));
    part(cylinderGeo,col,(ax+bx)/2,(ay+by)/2,(az+bz)/2,radius*2,v.length(),radius*2,e.x,e.y,e.z);
  }
  function panel(map:THREE.Texture,x:number,y:number,z:number,w:number,h:number,rx=0,ry=0,lit=true){
    const mat=lit?new THREE.MeshStandardMaterial({map,roughness:1}):new THREE.MeshBasicMaterial({map});
    const mesh=new THREE.Mesh(new THREE.PlaneGeometry(w,h),mat);mesh.position.set(x,y,z);mesh.rotation.set(rx,ry,0);mesh.receiveShadow=lit;room.add(mesh);return mesh;
  }
  function plant(x:number,y:number,z:number,s:number,pot=clay,leaf='#678159'){
    part(potGeo,pot,x,y+.18*s,z,.51*s,.36*s,.51*s);
    cyl(x,y+.35*s,z,.53*s,.072*s,pot);cyl(x,y+.389*s,z,.45*s,.008*s,'#524130');
    for(let i=0;i<15;i++){
      const a=i*2.399,reach=(.19+rand()*.27)*s,height=(.42+rand()*.62)*s;
      const ex=x+Math.cos(a)*reach,ez=z+Math.sin(a)*reach,ey=y+height;
      rod(x,y+.34*s,z,ex,ey,ez,.012*s,'#71794a');
      part(sphereGeo,i%4?leaf:'#92a568',ex,ey,ez,.42*s,.095*s,.185*s,0,-a,.26+rand()*.24);
    }
  }
  function cup(x:number,y:number,z:number,col=cream,s=1) {
    cyl(x,y+.016*s,z,.32*s,.031*s,col);part(potGeo,col,x,y+.105*s,z,.21*s,.17*s,.21*s);
    cyl(x,y+.193*s,z,.165*s,.008*s,'#533e2d');ring(x+.112*s,y+.113*s,z,.126*s,.12*s,.34*s,col);
  }

  // The stepped plinth exposes the end grain at the two open faces.
  box(0,-.41,0,12.24,.21,9.24,trim);box(0,-.245,0,12.2,.19,9.2,honey);box(0,-.102,0,12.1,.11,9.1,lightwood);
  box(0,-.044,0,12,.084,9,honey,'floor');
  panel(floorboards(),0,.003,0,12,9,-Math.PI/2).userData.floor=true;
  for(let i=0;i<30;i++)box(-5.8+i*.4,-.102,4.554,.011,.09,.003,honey);

  // Plaster above teal glazed dado and solid posts at the cutaway edges.
  box(0,2.08,-4.54,12.2,4.16,.17,'#ead8b7');
  box(-6.04,2.08,0,.18,4.16,9.1,'#e8d5b2');
  for(let row=0;row<4;row++){
    for(let i=0;i<24;i++) box(-5.75+i*.5,.195+row*.305,-4.422,.491,.294,.045,['#588073','#64897a','#709182','#638676'][Math.floor(rand()*4)]);
    for(let i=0;i<18;i++)box(-5.924,.195+row*.305,-4.25+i*.5,.05,.294,.49,['#759387','#618578','#709082'][Math.floor(rand()*3)]);
  }
  for(const [y,h] of [[.1,.17],[1.28,.11],[4.14,.15]]){
    box(0,y,-4.425,12.22,h,.21,teak);box(-5.94,y,0,.21,h,9.14,teak);
  }
  for(const x of [-5.94,5.95])box(x,2.08,-4.43,.17,4.22,.23,teak);
  box(-5.95,2.08,4.44,.19,4.22,.2,teak);

  // Broad timber window with a hand-painted canopy and a sun-faded striped valance.
  const winZ=-.35,winY=2.53,winW=5.55,winH=2.03;
  panel(garden(),-5.924,winY,winZ,winW,winH,0,Math.PI/2,false);
  for(const z of [winZ-winW/2,winZ+winW/2])box(-5.85,winY,z,.17,winH+.18,.12,trim);
  for(const y of [winY-winH/2,winY+winH/2])box(-5.84,y,winZ,.22,.14,winW+.2,teak);
  for(let i=1;i<5;i++)box(-5.84,winY,winZ-winW/2+i*winW/5,.105,winH,.066,honey);
  box(-5.84,winY+.23,winZ,.1,.065,winW,honey);box(-5.73,1.45,winZ,.46,.12,winW+.3,lightwood);
  for(let i=0;i<26;i++){
    const z=winZ-winW/2+(i+.5)*winW/26,col=i%2?'#c2855b':'#eddbb5';
    part(boxGeo,col,-5.73,3.63,z,.48,.06,winW/26,-0,0,-.23);
    box(-5.51,3.47,z,.06,.19,winW/26,col);oval(-5.51,3.38,z,.061,.1,winW/26,col);
  }

  const counterZ=-2.85;
  box(-1.8,.6,counterZ,4.23,1.18,1.48,teak);
  box(-1.8,.66,-2.09,4.12,1.05,.08,honey);
  for(let i=0;i<43;i++)box(-3.79+i*.095,.66,-2.037,.046,.94,.035,lightwood);
  box(-1.8,.12,-2.016,4.21,.12,.09,trim);box(-1.8,1.19,-2.01,4.22,.09,.08,teak);
  box(-1.8,1.29,counterZ,4.42,.15,1.66,trim); // substantial edge below the terrazzo worktop
  box(-1.8,1.385,counterZ,4.43,.067,1.67,'#d8c6a4');
  // Espresso machine with brew groups, gauges, drip tray and the cup warmer.
  box(-2.58,1.5,-2.97,1.27,.13,.74,dark,undefined,true);
  box(-2.58,1.86,-3.16,1.2,.68,.4,'#56796d',undefined,true);
  box(-2.58,2.12,-3.00,1.27,.22,.72,'#648579',undefined,true);
  box(-2.58,2.09,-2.63,1.17,.135,.026,brass);
  for(const x of [-2.88,-2.31]) {
    part(cylinderGeo,brass,x,2.117,-2.602,.125,.026,.125,Math.PI/2);
    part(cylinderGeo,cream,x,2.117,-2.582,.095,.014,.095,Math.PI/2);
    cyl(x,1.944,-2.754,.18,.15,dark);rod(x,1.91,-2.75,x+.135,1.86,-2.57,.026,dark);
    cup(x,1.57,-2.76,cream,.8);cup(x,2.24,-3.1,cream,.72);
  }
  for(let i=0;i<13;i++)box(-3.14+i*.09,1.576,-2.783,.025,.016,.34,'#958b75');
  // Burr grinder, pour-over carafe, service bell and cup stacks.
  box(-1.51,1.65,-3.07,.39,.46,.42,dark,undefined,true);part(potGeo,'#aa8b67',-1.51,1.99,-3.07,.39,.34,.39);
  cyl(-1.51,2.17,-3.07,.4,.045,dark);
  cyl(-.33,1.445,-2.6,.33,.055,brass);oval(-.33,1.51,-2.6,.27,.16,.27,brass);cyl(-.33,1.61,-2.6,.055,.06,dark);
  for(let j=0;j<3;j++) for(let i=0;i<3;i++)cup(-1.04+j*.24,1.421+i*.066,-3.19,cream,.74);
  plant(-3.63,1.42,-3.19,.58,'#a5684b');

  // Back bar display shelves, canisters, cups and framed house sign.
  for (const y of [2.19,3.11]){
    box(-3.73,y,-4.12,3.34,.10,.55,teak);box(-3.73,y+.023,-3.84,3.36,.045,.045,brass);
    for(const x of [-4.99,-2.5]) rod(x,y-.27,-4.37,x,y-.045,-3.93,.025,brass);
    for(let j=0;j<4;j++) {
      const x=-5+j*.34;
      if(y>3){part(potGeo,['#d5c5a1','#a47755','#849383','#b99b77'][j],x,y+.24,-4.08,.25,.37,.25);cyl(x,y+.445,-4.08,.26,.05,trim);box(x,y+.25,-3.951,.14,.11,.012,cream);}
      else {cup(x,y+.055,-4.09,cream,.88);cup(x,y+.16,-4.09,cream,.85);}
    }
    if (y>3) plant(-2.58,y+.056,-4.08,.52,'#d5b989'); else for(let k=0;k<5;k++)cyl(-2.57,y+.068+k*.03,-4.1,.47,.026,cream);
  }
  box(.24,2.94,-4.37,3.65,1.31,.17,trim);box(.24,2.94,-4.263,3.54,1.20,.055,brass);
  panel(signboard(),.24,2.94,-4.227,3.45,1.12);
  // Art prints above the banquette echo the window's green and rust palette.
  for(let i=0;i<2;i++){
    const x=3.33+i*1.08;
    box(x,2.9,-4.34,.86,1.15,.12,teak);
    const art=texture(180,246,c=>{
      c.fillStyle='#edddbb';c.fillRect(0,0,180,246);c.fillStyle=i?'#668779':'#c47e56';c.beginPath();c.arc(90,100,56,Math.PI,0);c.fill();c.fillRect(34,100,112,66);
      c.fillStyle=i?'#dfb378':'#e6bf89';c.beginPath();c.arc(91,95,24,0,7);c.fill();
      c.fillStyle=i?'#aa6d4f':'#607a69';c.beginPath();c.moveTo(34,159);c.quadraticCurveTo(71,99,101,130);c.quadraticCurveTo(121,152,146,120);c.lineTo(146,167);c.lineTo(34,167);c.fill();
      c.fillStyle='#605542';c.textAlign='center';c.font='12px Georgia';c.fillText(i?'K I S S A T E N':'K O M O R E B I',90,201);
    });
    panel(art,x,2.9,-4.273,.76,1.05);
  }

  // Each pendant has a wall-mounted crook, cloth flex and rolled brass rim.
  for(const x of [-3.3,.05]){
    rod(x,3.98,-4.35,x,4.25,-3.07,.035,dark);rod(x,4.25,-3.07,x,3.53,-3.07,.017,dark);
    cyl(x,3.52,-3.07,.15,.15,brass);part(coneGeo,'#bd873e',x,3.33,-3.07,.85,.32,.85);
    cyl(x,3.167,-3.07,.86,.034,'#c39955');cyl(x,3.145,-3.07,.78,.013,'#ffe5ae');
    oval(x,3.109,-3.07,.24,.12,.24,'#fff0c0');
  }

  // Upholstered banquette with separate seat cushions, piping and turned feet.
  piece='sofa';
  for(const x of [2.05,4.82])for(const z of [-3.47,-2.29])cyl(x,.18,z,.17,.36,trim);
  box(3.435,.44,-2.88,3.1,.33,1.46,teak,undefined,true);
  box(3.435,.56,-2.874,3.11,.09,1.46,brass,undefined,true);
  for(let i=0;i<3;i++){
    const x=2.49+i*.94;
    box(x,.662,-2.8,.934,.236,1.23,'#729083','sofa',true);
    part(softGeo,'#66877b',x,1.12,-3.48,.948,.97,.245,-.10);
    for(const dx of [-.21,.21]) oval(x+dx,1.22,-3.341,.052,.053,.022,'#527469');
  }
  for(const x of [1.94,4.93])box(x,.812,-2.85,.18,.52,1.43,'#69897a',undefined,true);
  part(softGeo,'#d09a66',4.39,1.039,-3.128,.52,.51,.21,-.27,.16,-.19);
  part(softGeo,'#e6c99e',2.35,1.028,-3.14,.53,.47,.21,-.25,-.09,.19);
  piece='palm';plant(5.35,.007,-3.76,1.77,'#b47851','#627d58');piece=undefined;

  // Sill bed and a cantilevered climbing shelf.
  box(-5.24,.43,-1.5,1.33,.85,1.90,honey,undefined,true);
  for(let i=0;i<12;i++)box(-4.565,.47,-2.34+i*.15,.018,.60,.036,lightwood);
  box(-5.23,.90,-1.50,1.40,.16,1.97,teak,undefined,true);
  box(-5.23,.997,-1.50,1.28,.106,1.83,'#dcb179','window-bed',true);
  box(-5.15,1.978,-2.72,1.38,.14,1.30,lightwood,'wall-shelf',true);
  for(const z of [-3.13,-2.31])rod(-5.84,1.57,z,-4.67,1.91,z,.055,teak);

  // Tatami-lined enclosed bed with a rounded entrance and chamfered top.
  piece='cubby';
  box(-5.17,.09,3.03,1.40,.15,1.50,trim,undefined,true);
  box(-5.81,.56,3.03,.12,.98,1.40,honey);box(-5.17,1.08,3.03,1.40,.15,1.5,lightwood,undefined,true);
  for(const z of [2.35,3.71])box(-5.18,.56,z,1.35,.99,.12,honey);
  box(-5.13,.25,3.03,1.18,.26,1.22,'#a78362',undefined,true);
  for (const z of [2.49,3.57])box(-4.52,.57,z,.15,.98,.28,honey);
  box(-4.52,.99,3.03,.15,.18,1.32,honey);
  // Wound sisal post and hanging felt ball.
  piece='scratch-post';
  box(-5,.09,1.30,.80,.18,.81,teak,undefined,true);
  cyl(-5,.755,1.30,.31,1.18,'#b79669');
  for(let j=0;j<25;j++)cyl(-5,.22+j*.043,1.30,.322,.019,'#d0b58a');
  cyl(-5,1.37,1.30,.46,.10,lightwood);
  rod(-4.8,1.37,1.3,-4.74,.97,1.31,.01,cream);oval(-4.74,.91,1.31,.12,.14,.12,clay);
  // Small framed cat flap at the edge of the back wall.
  piece=undefined;
  box(.95,.43,-4.34,.68,.82,.13,teak,undefined,true);
  box(.95,.39,-4.262,.51,.62,.033,'#415b50',undefined,true);
  box(.95,.132,-4.23,.5,.045,.035,brass);

  // Loomed carpet, tassels and communal coffee table.
  const rug=panel(wovenRug(),-.05,.022,1.30,5.5,3.8,-Math.PI/2);rug.userData.floor=true;
  for(let i=0;i<62;i++)for(const x of [-2.85,2.75])box(x,.018,-.55+i*.06,.13,.012,.026,'#e0bf91','floor');
  piece='coffee-table';const tx=-.1,tz=.60;
  for(const x of [tx-.55,tx+.55])for(const z of [tz-.33,tz+.33])rod(x,.57,z,x+(x-tx)*.18,.025,z+(z-tz)*.25,.053,teak);
  box(tx,.545,tz,1.28,.10,.82,teak,undefined,true);box(tx,.62,tz,1.52,.08,1.04,lightwood,'coffee-table',true);
  box(-.56,.689,.34,.34,.056,.25,'#42675d');box(-.56,.722,.34,.31,.012,.23,'#ded0ae');
  cup(.41,.66,.34,cream,.73);
  piece='stool';
  for(const a of [0,2.09,4.18])rod(2.70+.23*Math.cos(a),.73,1.10+.23*Math.sin(a),2.70+.32*Math.cos(a),.02,1.10+.32*Math.sin(a),.054,teak);
  cyl(2.70,.742,1.10,.86,.12,teak);cyl(2.70,.817,1.10,.82,.068,'#b78b62','stool');piece=undefined;

  for(const {geo,mat,matrices,tag,piece} of groups.values()){
    const mesh=new THREE.InstancedMesh(geo,mat,matrices.length);
    matrices.forEach((m,i)=>mesh.setMatrixAt(i,m));mesh.instanceMatrix.needsUpdate=true;
    mesh.receiveShadow=true;mesh.castShadow=true;
    if(tag==='floor')mesh.userData.floor=true;else if(tag)mesh.userData.perch=tag;
    if(piece)mesh.userData.piece=piece;
    room.add(mesh);
  }
  return room;
}
