'use strict';
/* Velocity Rush 3D – Garage, Luxus-/Rennautos, Rennstrecke.
   Alle Autos sind frei erfunden und prozedural aus 3D-Formen gebaut. */

const CARS = [
  {name:'Velocity GT-R Apex', type:'Rennauto', style:'super', color:0xd90429, accent:0x111111, L:4.7,W:2.05,H:1.12, max:78, accel:26, handling:1.15, spoiler:true},
  {name:'Phantom Luxus V12', type:'Luxusauto', style:'luxury', color:0x14213d, accent:0xc9a227, L:5.3,W:2.0,H:1.42, max:62, accel:18, handling:0.9, spoiler:false},
  {name:'Solaris Cabrio', type:'Luxus-Cabrio', style:'cabrio', color:0xffb400, accent:0x222222, L:4.6,W:1.95,H:1.18, max:64, accel:20, handling:1.0, spoiler:false},
  {name:'Titan Prestige SUV', type:'Luxus-SUV', style:'suv', color:0xe8e8ec, accent:0x334155, L:5.1,W:2.15,H:1.85, max:56, accel:16, handling:0.78, spoiler:false},
  {name:'Neon Striker R', type:'Rennauto', style:'sport', color:0x00b4d8, accent:0x0b0e14, L:4.55,W:1.95,H:1.2, max:70, accel:23, handling:1.1, spoiler:true},
  {name:'Emerald Grand Tourer', type:'GT-Luxus', style:'gt', color:0x047857, accent:0xd6c48a, L:4.9,W:2.0,H:1.3, max:66, accel:20, handling:0.95, spoiler:false},
  {name:'Violet Storm X', type:'Hyper-Renner', style:'super', color:0x7c3aed, accent:0x111111, L:4.8,W:2.1,H:1.08, max:84, accel:29, handling:1.2, spoiler:true},
  {name:'Ivory Royal Limousine', type:'Luxus-Limousine', style:'luxury', color:0xf5f0e6, accent:0x8a6d2f, L:5.6,W:2.05,H:1.5, max:58, accel:15, handling:0.82, spoiler:false}
];
const SLOTS = [
  {x:-26,z:171},{x:-17.5,z:171},{x:-9,z:171},{x:9,z:171},
  {x:17.5,z:171},{x:26,z:171},{x:-13,z:158.5},{x:13,z:158.5}
];
const GARAGE = {x:0,z:165,hw:34,hd:18,doorHalf:8};
const TRACK_WIDTH=28;

let scene,camera,renderer,sun,clock;
let trackCurve,trackPts=[],trackTan=[],trackLength=0;
let playerCar=null,parkedGroup=null,opponents=[],avatar=null,brakeMats=[];
let selected=0,mode='drive',seat='driver',camMode='inside',chauffeur=false;
let garageDoorLeft=null,garageDoorRight=null,doorOpen=0,doorTarget=0;
let doorLightRed=null,doorLightGreen=null,routeStage=-1,gameStarted=false;
let countdownActive=false,raceReleased=false,countdownTime=0,countdownStage='';
let playerPos=new THREE.Vector3(0,0,164);
let avatarPos=new THREE.Vector3(0,0,152);
let yaw=0,speed=0,steerVis=0,avatarYaw=Math.PI,orbitYaw=0;
let lastIdx=0,lap=1,lapTime=0,bestLap=0,raceStarted=false,msgTimer=0;
const keys={};
let audioCtx=null,osc=null,gainNode=null,soundOn=false;
let seed=7;
function rnd(){seed=(seed*16807)%2147483647;return (seed-1)/2147483646;}

const matCache={};
function mat(color,rough,metal,extra){
  const k=color+'_'+rough+'_'+metal+'_'+(extra?JSON.stringify(extra):'');
  if(!matCache[k]) matCache[k]=new THREE.MeshStandardMaterial(Object.assign({color:color,roughness:rough==null?0.55:rough,metalness:metal==null?0.25:metal},extra||{}));
  return matCache[k];
}
function box(parent,w,h,d,x,y,z,material,rx,ry,rz){
  const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material);
  m.position.set(x,y,z); if(rx)m.rotation.x=rx; if(ry)m.rotation.y=ry; if(rz)m.rotation.z=rz;
  m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;
}
function cyl(parent,rt,rb,h,x,y,z,material,rx,ry,rz,seg){
  const m=new THREE.Mesh(new THREE.CylinderGeometry(rt,rb,h,seg||20),material);
  m.position.set(x,y,z); if(rx)m.rotation.x=rx; if(ry)m.rotation.y=ry; if(rz)m.rotation.z=rz;
  m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;
}
function sph(parent,r,x,y,z,material,sx,sy,sz){
  const m=new THREE.Mesh(new THREE.SphereGeometry(r,20,14),material);
  m.position.set(x,y,z);m.scale.set(sx||1,sy||1,sz||1);
  m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;
}
function textTexture(text,bg,fg,size){
  const c=document.createElement('canvas');c.width=1024;c.height=256;
  const g=c.getContext('2d');g.fillStyle=bg;g.fillRect(0,0,1024,256);
  g.fillStyle=fg;g.font='900 italic '+(size||110)+'px Arial';g.textAlign='center';g.textBaseline='middle';
  g.fillText(text,512,132);
  const t=new THREE.CanvasTexture(c);t.anisotropy=4;return t;
}
function signTexture(lines,bg,fg,accent){
  const c=document.createElement('canvas');c.width=1024;c.height=512;
  const g=c.getContext('2d');
  g.fillStyle=bg;g.fillRect(0,0,1024,512);
  g.strokeStyle=accent||fg;g.lineWidth=22;g.strokeRect(18,18,988,476);
  g.fillStyle=fg;g.textAlign='center';g.textBaseline='middle';
  const list=Array.isArray(lines)?lines:[lines];
  list.forEach(function(line,i){
    g.font='900 '+(i===0?118:82)+'px Arial';
    g.fillText(line,512,list.length===1?256:150+i*205);
  });
  const t=new THREE.CanvasTexture(c);t.anisotropy=8;return t;
}
function makeRoadSign(parent,w,h,x,y,z,lines,bg,fg,accent){
  const sign=new THREE.Group();sign.position.set(x,y,z);parent.add(sign);
  box(sign,w+0.18,h+0.18,0.14,0,0,-0.09,mat(0x1f2937,0.45,0.65));
  const face=new THREE.Mesh(new THREE.PlaneGeometry(w,h),
    new THREE.MeshStandardMaterial({map:signTexture(lines,bg,fg,accent),roughness:0.42,emissive:0x111111,emissiveIntensity:0.35}));
  face.position.z=0.02;face.castShadow=false;sign.add(face);
  return sign;
}
function makeFloorArrow(parent,x,z,scale,color){
  const arrow=new THREE.Group();arrow.position.set(x,0.1,z);arrow.scale.setScalar(scale||1);parent.add(arrow);
  const m=mat(color||0x22c55e,0.45,0.05,{emissive:0x15803d,emissiveIntensity:0.75});
  const left=box(arrow,0.42,0.035,2.25,-0.72,0,0,m,0,-0.72,0);
  const right=box(arrow,0.42,0.035,2.25,0.72,0,0,m,0,0.72,0);
  left.castShadow=false;right.castShadow=false;
  return arrow;
}

/* ---------- Auto bauen (prozedural, detailliert) ---------- */
function makeSeat(parent,x,z,leather){
  const g=new THREE.Group();g.position.set(x,0,z);parent.add(g);
  box(g,0.56,0.14,0.55,0,0.52,0,leather);
  box(g,0.56,0.72,0.14,0,0.92,0.3,leather,-0.16);
  box(g,0.3,0.2,0.1,0,1.38,0.38,leather,-0.16);
  box(g,0.5,0.05,0.45,0,0.61,0,mat(0x1f2937,0.9,0));
  return g;
}
function makeWheel(parent,x,z,r,detail,accent){
  const pivot=new THREE.Group();pivot.position.set(x,r,z);parent.add(pivot);
  const spin=new THREE.Group();pivot.add(spin);
  const tire=cyl(spin,r,r,0.3,0,0,0,mat(0x0a0a0c,0.95,0),0,0,Math.PI/2,28);
  tire.castShadow=true;
  cyl(spin,r*0.58,r*0.58,0.32,0,0,0,mat(0xd7dde6,0.25,0.9),0,0,Math.PI/2,24);
  cyl(spin,r*0.2,r*0.2,0.36,0,0,0,mat(accent,0.3,0.7),0,0,Math.PI/2,16);
  if(detail){
    for(let i=0;i<5;i++){
      const a=i/5*Math.PI*2;
      box(spin,0.34,0.09,r*0.85,0,Math.sin(a)*r*0.3,Math.cos(a)*r*0.3,mat(0x9aa5b1,0.3,0.9),a,0,0);
    }
    cyl(spin,r*0.42,r*0.42,0.26,0,0,0,mat(0xb91c1c,0.5,0.4),0,0,Math.PI/2,20);
  }
  return {pivot:pivot,spin:spin};
}
function makeCar(def,detail){
  const car=new THREE.Group();
  const paint=mat(def.color,0.28,0.65);
  const accent=mat(def.accent,0.4,0.6);
  const glass=mat(0x9fd8ef,0.08,0.4,{transparent:true,opacity:0.38});
  const chrome=mat(0xe5e7eb,0.18,0.95);
  const dark=mat(0x111318,0.7,0.3);
  const L=def.L,W=def.W,H=def.H;
  const wheelR=def.style==='suv'?0.46:0.37;
  const bodyY=def.style==='suv'?0.62:0.48;

  /* Karosserie */
  box(car,W,0.52,L*0.96,0,bodyY,0,paint);
  box(car,W*0.96,0.34,L*0.3,0,bodyY+0.18,-L*0.36,paint,0.1);          // Motorhaube
  box(car,W*0.98,0.4,0.5,0,bodyY-0.05,-L/2+0.18,paint);               // Front
  box(car,W*0.98,0.42,0.45,0,bodyY,L/2-0.16,paint);                   // Heck
  box(car,W*0.7,0.16,0.08,0,bodyY-0.02,-L/2-0.03,dark);               // Grill
  box(car,W*0.82,0.07,0.06,0,bodyY+0.22,-L/2-0.02,chrome);
  box(car,W+0.04,0.12,L*0.7,0,0.24,0,accent);                          // Seitenschweller
  if(def.style==='super'||def.style==='sport'){
    box(car,0.34,0.05,L*0.72,0,bodyY+0.42,-L*0.08,accent);           // Rennstreifen
    box(car,W*0.55,0.1,0.7,0,bodyY+0.34,-L*0.34,dark);                // Lufteinlass
  }
  /* Radhäuser */
  [[-1,-1],[1,-1],[-1,1],[1,1]].forEach(function(s){
    sph(car,wheelR*1.18,s[0]*W/2,wheelR+0.08,s[1]*L*0.32,paint,0.42,0.75,1.05);
  });
  /* Kabine */
  const cabL=def.style==='luxury'?L*0.52:L*0.44;
  const cabZ=def.style==='super'?L*0.1:L*0.05;
  const cabY=bodyY+0.26+(H-bodyY-0.26)/2;
  if(def.style!=='cabrio'){
    box(car,W*0.84,H-bodyY-0.2,cabL,0,cabY,cabZ,glass);
    box(car,W*0.8,0.09,cabL*0.82,0,H+0.02,cabZ+0.05,paint);           // Dach
    box(car,W*0.84,0.34,0.08,0,cabY+0.08,cabZ-cabL/2,glass,0.5);      // Frontscheibe
    box(car,W*0.84,0.34,0.08,0,cabY+0.08,cabZ+cabL/2,glass,-0.45);
    [[-1,-1],[1,-1],[-1,1],[1,1]].forEach(function(s){
      box(car,0.09,H-bodyY-0.18,0.09,s[0]*W*0.4,cabY,cabZ+s[1]*cabL*0.44,paint);
    });
    if(def.style==='luxury'||def.style==='suv') box(car,W*0.5,0.04,cabL*0.5,0,H+0.08,cabZ,glass); // Panoramadach
  }else{
    box(car,W*0.84,0.42,0.07,0,cabY+0.02,cabZ-cabL/2,glass,0.55);
    box(car,W*0.86,0.18,cabL,0,bodyY+0.3,cabZ,dark);
  }
  /* Innenraum: 4 Sitze, Armaturenbrett, Lenkrad */
  const leather=mat(def.style==='luxury'?0x5b3a1e:0x23262e,0.85,0.05);
  box(car,W*0.8,0.08,cabL*0.95,0,0.42,cabZ,mat(0x171a20,0.95,0));
  makeSeat(car,-W*0.24,cabZ-0.15,leather);
  makeSeat(car, W*0.24,cabZ-0.15,leather);
  makeSeat(car,-W*0.24,cabZ+0.85,leather);
  makeSeat(car, W*0.24,cabZ+0.85,leather);
  box(car,W*0.78,0.3,0.34,0,0.92,cabZ-cabL/2+0.28,mat(0x1b1f27,0.8,0.1)); // Armaturenbrett
  const screen=box(car,0.52,0.3,0.04,0.08,1.08,cabZ-cabL/2+0.14,mat(0x0ea5e9,0.2,0.2,{emissive:0x0369a1,emissiveIntensity:0.9}),-0.25);
  screen.castShadow=false;
  box(car,0.34,0.1,0.8,0,0.62,cabZ+0.15,dark);                        // Mittelkonsole
  const wheel=new THREE.Group();wheel.position.set(-W*0.24,0.98,cabZ-cabL/2+0.52);car.add(wheel);
  const rim=new THREE.Mesh(new THREE.TorusGeometry(0.21,0.035,10,28),dark);
  rim.rotation.x=-0.5;rim.castShadow=true;wheel.add(rim);
  box(wheel,0.36,0.05,0.04,0,0,0.02,dark,-0.5);
  cyl(car,0.035,0.035,0.34,-W*0.24,0.9,cabZ-cabL/2+0.38,dark,Math.PI/2.6);
  /* Aus Fahrersicht: Instrumente und Innenspiegel */
  [-0.16,0.16].forEach(function(dx){
    cyl(car,0.105,0.105,0.035,-W*0.24+dx,1.02,cabZ-cabL/2+0.46,chrome,Math.PI/2,0,0,24);
    cyl(car,0.082,0.082,0.04,-W*0.24+dx,1.02,cabZ-cabL/2+0.475,mat(0x0f172a,0.35,0.2,{emissive:0x0ea5e9,emissiveIntensity:0.35}),Math.PI/2,0,0,24);
  });
  box(car,0.58,0.17,0.055,0,Math.max(1.18,H-0.18),cabZ-cabL/2+0.24,dark);
  box(car,0.5,0.11,0.025,0,Math.max(1.18,H-0.18),cabZ-cabL/2+0.285,chrome);
  /* Türen, Griffe, Spiegel */
  [-1,1].forEach(function(s){
    box(car,0.03,0.62,L*0.34,s*(W/2+0.01),bodyY+0.22,cabZ-0.25,paint);
    box(car,0.03,0.62,L*0.3,s*(W/2+0.01),bodyY+0.22,cabZ+0.75,paint);
    box(car,0.04,0.045,0.24,s*(W/2+0.04),bodyY+0.42,cabZ-0.02,chrome);
    box(car,0.04,0.045,0.24,s*(W/2+0.04),bodyY+0.42,cabZ+0.98,chrome);
    box(car,0.2,0.13,0.09,s*(W/2+0.14),cabY+0.12,cabZ-cabL/2+0.22,paint);
    box(car,0.16,0.1,0.03,s*(W/2+0.14),cabY+0.12,cabZ-cabL/2+0.28,chrome);
  });
  /* Lichter */
  const head=mat(0xfff7cc,0.2,0.2,{emissive:0xffedb0,emissiveIntensity:1.4});
  [-1,1].forEach(function(s){
    box(car,0.42,0.13,0.06,s*W*0.31,bodyY+0.2,-L/2-0.04,head);
    box(car,0.34,0.08,0.05,s*W*0.33,bodyY-0.16,-L/2-0.04,mat(0x38bdf8,0.2,0.2,{emissive:0x0284c7,emissiveIntensity:0.8}));
  });
  const brakeMat=new THREE.MeshStandardMaterial({color:0x7f1d1d,roughness:0.3,emissive:0xef4444,emissiveIntensity:0.55});
  box(car,W*0.78,0.11,0.06,0,bodyY+0.24,L/2+0.02,brakeMat);
  box(car,0.62,0.16,0.03,0,bodyY-0.12,L/2+0.03,mat(0xf8fafc,0.5,0.1)); // Kennzeichen
  [-0.55,-0.32,0.32,0.55].forEach(function(x){
    cyl(car,0.055,0.065,0.22,x,0.26,L/2+0.08,chrome,Math.PI/2);
  });
  if(def.spoiler){
    box(car,0.08,0.34,0.3,-W*0.32,bodyY+0.5,L/2-0.35,dark);
    box(car,0.08,0.34,0.3, W*0.32,bodyY+0.5,L/2-0.35,dark);
    box(car,W*0.96,0.07,0.42,0,bodyY+0.7,L/2-0.3,accent,-0.14);
  }
  if(def.style==='suv'){
    box(car,W*0.7,0.07,0.12,0,H+0.12,cabZ-cabL*0.3,chrome);
    box(car,W*0.7,0.07,0.12,0,H+0.12,cabZ+cabL*0.3,chrome);
  }
  const wheels=[
    makeWheel(car,-W/2,-L*0.32,wheelR,detail,def.accent),
    makeWheel(car, W/2,-L*0.32,wheelR,detail,def.accent),
    makeWheel(car,-W/2, L*0.32,wheelR,detail,def.accent),
    makeWheel(car, W/2, L*0.32,wheelR,detail,def.accent)
  ];
  car.userData={wheels:wheels,steeringWheel:wheel,brakeMat:brakeMat,def:def,cabZ:cabZ};
  car.traverse(function(o){if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});
  return car;
}
function makePerson(){
  const p=new THREE.Group();
  const suit=mat(0x1d4ed8,0.8,0),skin=mat(0xf2c49b,0.7,0);
  sph(p,0.21,0,1.62,0,skin);
  box(p,0.44,0.62,0.26,0,1.12,0,suit);
  box(p,0.15,0.62,0.17,-0.13,0.45,0,mat(0x111827,0.85,0));
  box(p,0.15,0.62,0.17,0.13,0.45,0,mat(0x111827,0.85,0));
  const a1=box(p,0.12,0.56,0.14,-0.31,1.1,0,suit);a1.rotation.z=0.18;
  const a2=box(p,0.12,0.56,0.14,0.31,1.1,0,suit);a2.rotation.z=-0.18;
  box(p,0.46,0.1,0.28,0,1.82,0,mat(0x111827,0.9,0));
  return p;
}

/* ---------- Umgebung ---------- */
function ribbon(points,width,y,material,offset){
  const pos=[],idx=[],uv=[];
  for(let i=0;i<=points.length;i++){
    const p=points[i%points.length],t=trackTan[i%points.length];
    const nx=-t.z,nz=t.x,o=offset||0;
    pos.push(p.x+nx*(o-width/2),y,p.z+nz*(o-width/2),p.x+nx*(o+width/2),y,p.z+nz*(o+width/2));
    uv.push(0,i*0.5,1,i*0.5);
    if(i<points.length){const a=i*2;idx.push(a,a+1,a+2,a+1,a+3,a+2);}
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geo.setIndex(idx);geo.computeVertexNormals();
  const m=new THREE.Mesh(geo,material);m.receiveShadow=true;scene.add(m);return m;
}
function buildTrack(){
  const pts=[[0,-125],[85,-118],[150,-70],[148,5],[105,62],[38,58],[-18,96],[-92,82],[-152,28],[-145,-55],[-82,-100]]
    .map(function(p){return new THREE.Vector3(p[0],0,p[1]);});
  trackCurve=new THREE.CatmullRomCurve3(pts,true,'catmullrom',0.55);
  trackLength=trackCurve.getLength();
  for(let i=0;i<400;i++){
    const u=i/400;
    trackPts.push(trackCurve.getPointAt(u));
    trackTan.push(trackCurve.getTangentAt(u).normalize());
  }
  ribbon(trackPts,TRACK_WIDTH,0.02,mat(0x2b2f36,0.95,0));
  ribbon(trackPts,0.4,0.045,mat(0xf8fafc,0.7,0),-(TRACK_WIDTH/2-0.9));
  ribbon(trackPts,0.4,0.045,mat(0xf8fafc,0.7,0),TRACK_WIDTH/2-0.9);
  for(let i=0;i<400;i+=8){ /* Mittellinie */
    const p=trackPts[i],t=trackTan[i];
    const d=box(scene,0.28,0.03,3.2,p.x,0.05,p.z,mat(0xfde68a,0.7,0));
    d.rotation.y=Math.atan2(t.x,t.z);d.castShadow=false;
  }
  for(let i=0;i<400;i+=4){ /* rot-weiße Randsteine + Leitplankenpfosten */
    const p=trackPts[i],t=trackTan[i],nx=-t.z,nz=t.x;
    [-1,1].forEach(function(s){
      const c=box(scene,1.25,0.14,2.6,p.x+nx*s*(TRACK_WIDTH/2+0.65),0.07,p.z+nz*s*(TRACK_WIDTH/2+0.65),mat((i/4)%2?0xdc2626:0xf8fafc,0.7,0));
      c.rotation.y=Math.atan2(t.x,t.z);c.castShadow=false;
      if(i%12===0) cyl(scene,0.09,0.09,0.85,p.x+nx*s*(TRACK_WIDTH/2+2.3),0.42,p.z+nz*s*(TRACK_WIDTH/2+2.3),mat(0x94a3b8,0.4,0.7));
    });
  }
  /* Start/Ziel + Torbogen */
  const s=trackPts[0],st=trackTan[0],snx=-st.z,snz=st.x;
  for(let r=0;r<3;r++)for(let cix=0;cix<14;cix++){
    const q=box(scene,1.9,0.035,1.1,s.x+snx*(cix-6.5)*1.95+st.x*(r-1)*1.15,0.055,s.z+snz*(cix-6.5)*1.95+st.z*(r-1)*1.15,
      mat((r+cix)%2?0x111111:0xffffff,0.7,0));
    q.rotation.y=Math.atan2(st.x,st.z);q.castShadow=false;
  }
  [-1,1].forEach(function(side){
    cyl(scene,0.35,0.45,11,s.x+snx*side*(TRACK_WIDTH/2+2),5.5,s.z+snz*side*(TRACK_WIDTH/2+2),mat(0x1f2937,0.5,0.6));
  });
  const banner=new THREE.Mesh(new THREE.BoxGeometry(TRACK_WIDTH+6,2.6,0.5),
    new THREE.MeshStandardMaterial({map:textTexture('VELOCITY RUSH','#111827','#ffb400',120),roughness:0.6}));
  banner.position.set(s.x,10.4,s.z);banner.rotation.y=Math.atan2(st.x,st.z)+Math.PI/2;
  banner.castShadow=true;scene.add(banner);
  /* Tribüne */
  const trib=new THREE.Group();trib.position.set(s.x-30,0,s.z-8);trib.rotation.y=0.5;scene.add(trib);
  for(let r=0;r<6;r++) box(trib,42,1,3,0,1+r*1.05,-r*2.6,mat(r%2?0x334155:0x475569,0.8,0.1));
  for(let i=0;i<130;i++){
    const r=Math.floor(rnd()*6);
    sph(trib,0.32,-20+rnd()*40,2+r*1.05,-r*2.6,mat([0xef4444,0x3b82f6,0xf59e0b,0x10b981,0xf8fafc][i%5],0.8,0));
  }
  box(trib,44,0.4,18,0,9.4,-7,mat(0x111827,0.6,0.3),0.18);
  /* Flutlicht */
  for(let i=0;i<400;i+=50){
    const p=trackPts[i],t=trackTan[i],nx=-t.z,nz=t.x,side=i%100?1:-1;
    const x=p.x+nx*side*(TRACK_WIDTH/2+6),z=p.z+nz*side*(TRACK_WIDTH/2+6);
    cyl(scene,0.16,0.22,13,x,6.5,z,mat(0x475569,0.4,0.7));
    box(scene,2.4,1.1,0.3,x,13.2,z,mat(0xfff7cc,0.3,0.2,{emissive:0xffedb0,emissiveIntensity:0.7}),0,Math.atan2(-nx*side,-nz*side));
  }
}
function distToTrack(x,z){
  let best=1e9;
  for(let i=0;i<400;i+=5){const dx=trackPts[i].x-x,dz=trackPts[i].z-z;const d=dx*dx+dz*dz;if(d<best)best=d;}
  return Math.sqrt(best);
}
function buildNatureAndCity(){
  const ground=new THREE.Mesh(new THREE.CircleGeometry(340,48),mat(0x3f7d3a,1,0));
  ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;scene.add(ground);
  for(let i=0;i<260;i++){
    const a=rnd()*Math.PI*2,r=35+rnd()*250,x=Math.cos(a)*r,z=Math.sin(a)*r*0.82;
    if(distToTrack(x,z)<TRACK_WIDTH/2+8)continue;
    if(Math.abs(x-GARAGE.x)<48&&z>70&&z<200)continue;
    const h=2.6+rnd()*3.4;
    cyl(scene,0.22,0.32,h*0.45,x,h*0.22,z,mat(0x6b4423,0.95,0));
    sph(scene,h*0.52,x,h,z,mat([0x2f6b2f,0x3d8b37,0x256d46][i%3],0.95,0),1,1.25,1);
    sph(scene,h*0.36,x+0.8,h*0.78,z+0.4,mat(0x3d8b37,0.95,0));
  }
  for(let i=0;i<46;i++){ /* Stadt-Skyline weit draußen */
    const a=i/46*Math.PI*2+rnd()*0.08,r=255+rnd()*55;
    const x=Math.cos(a)*r,z=Math.sin(a)*r*0.8,h=22+rnd()*55,w=14+rnd()*18;
    const b=box(scene,w,h,w,x,h/2,z,mat([0x8fa3b8,0x6b7f96,0xa8b6c4,0x7d8ea3][i%4],0.6,0.25),0,rnd()*0.7);
    b.castShadow=false;
    for(let f=0;f<7;f++) box(scene,w*0.82,0.7,0.2,x,h*0.18+f*h*0.11,z-w/2-0.12,mat(0xfde68a,0.4,0.1,{emissive:0xf59e0b,emissiveIntensity:0.35}));
  }
  for(let i=0;i<9;i++){ /* Berge + Wolken */
    const a=i/9*Math.PI*2+0.3;
    const m=new THREE.Mesh(new THREE.ConeGeometry(55+rnd()*35,42+rnd()*30,6),mat(0x5b7186,1,0));
    m.position.set(Math.cos(a)*330,16,Math.sin(a)*275);scene.add(m);
    const cl=new THREE.Group();cl.position.set(-220+rnd()*440,72+rnd()*28,-200+rnd()*400);scene.add(cl);
    for(let j=0;j<5;j++) sph(cl,7+rnd()*7,j*8-16,rnd()*3,rnd()*6,mat(0xffffff,1,0,{transparent:true,opacity:0.88}),1.5,0.55,1);
    cl.traverse(function(o){o.castShadow=false;});
  }
}
function buildGarage(){
  const g=new THREE.Group();scene.add(g);
  const cx=GARAGE.x,cz=GARAGE.z,hw=GARAGE.hw,hd=GARAGE.hd;
  /* Polierter Boden mit Fliesen-Textur */
  const fc=document.createElement('canvas');fc.width=fc.height=256;
  const fg=fc.getContext('2d');fg.fillStyle='#171b24';fg.fillRect(0,0,256,256);
  fg.strokeStyle='#3a4152';fg.lineWidth=3;fg.strokeRect(0,0,256,256);
  fg.fillStyle='rgba(255,180,0,0.10)';fg.fillRect(0,0,128,128);fg.fillRect(128,128,128,128);
  const ftex=new THREE.CanvasTexture(fc);ftex.wrapS=ftex.wrapT=THREE.RepeatWrapping;ftex.repeat.set(17,9);
  const floor=new THREE.Mesh(new THREE.PlaneGeometry(hw*2,hd*2),
    new THREE.MeshStandardMaterial({map:ftex,roughness:0.22,metalness:0.55}));
  floor.rotation.x=-Math.PI/2;floor.position.set(cx,0.04,cz);floor.receiveShadow=true;g.add(floor);
  box(g,7,0.05,hd*2-2,cx,0.07,cz,mat(0x7f1d2d,0.95,0)); /* roter Teppich */
  /* Wände: hinten, Seiten, vorne mit großem Tor */
  const wall=mat(0x232936,0.65,0.25),gold=mat(0xc9a227,0.3,0.85);
  box(g,hw*2,9,0.6,cx,4.5,cz+hd,wall);
  box(g,0.6,9,hd*2,cx-hw,4.5,cz,wall);
  box(g,0.6,9,hd*2,cx+hw,4.5,cz,wall);
  const sideW=(hw*2-GARAGE.doorHalf*2)/2;
  box(g,sideW,9,0.6,cx-GARAGE.doorHalf-sideW/2,4.5,cz-hd,wall);
  box(g,sideW,9,0.6,cx+GARAGE.doorHalf+sideW/2,4.5,cz-hd,wall);
  box(g,GARAGE.doorHalf*2,2.2,0.6,cx,7.9,cz-hd,wall);
  box(g,GARAGE.doorHalf*2+1,0.35,0.8,cx,6.75,cz-hd,gold);
  /* Automatisches Schiebetor: öffnet, sobald man als Fahrer heranfährt */
  function makeGarageDoor(side){
    const door=new THREE.Group();
    door.position.set(cx+side*GARAGE.doorHalf/2,0,cz-hd+0.18);
    g.add(door);
    const panel=mat(0x2b3446,0.38,0.72),trim=mat(0xc9a227,0.28,0.85);
    box(door,GARAGE.doorHalf,6.55,0.22,0,3.28,0,panel);
    for(let i=0;i<6;i++) box(door,GARAGE.doorHalf-0.35,0.09,0.08,0,0.72+i*1.02,0.16,trim);
    for(let i=-1;i<=1;i++) box(door,1.55,0.72,0.07,i*2.25,5.45,0.17,mat(0x9fd8ef,0.08,0.4,{transparent:true,opacity:0.42}));
    box(door,0.16,1.35,0.16,-side*(GARAGE.doorHalf/2-0.38),2.65,0.24,trim);
    box(door,GARAGE.doorHalf-0.2,0.32,0.08,0,0.28,0.17,mat(0xfacc15,0.55,0.15));
    return door;
  }
  garageDoorLeft=makeGarageDoor(-1);
  garageDoorRight=makeGarageDoor(1);
  /* Ampel am Tor: Rot = warten, Grün = rausfahren */
  cyl(g,0.09,0.11,3.5,cx+GARAGE.doorHalf+1.25,1.75,cz-hd+1.15,mat(0x1f2937,0.45,0.65));
  box(g,0.62,1.45,0.42,cx+GARAGE.doorHalf+1.25,3.65,cz-hd+1.15,mat(0x111827,0.55,0.35));
  doorLightRed=new THREE.MeshStandardMaterial({color:0x450a0a,roughness:0.3,emissive:0xef4444,emissiveIntensity:2.2});
  doorLightGreen=new THREE.MeshStandardMaterial({color:0x052e16,roughness:0.3,emissive:0x22c55e,emissiveIntensity:0.12});
  sph(g,0.19,cx+GARAGE.doorHalf+1.25,4.02,cz-hd+1.4,doorLightRed);
  sph(g,0.19,cx+GARAGE.doorHalf+1.25,3.3,cz-hd+1.4,doorLightGreen);
  makeRoadSign(g,11.5,2.15,cx,5.55,cz-hd+1.05,['AUSFAHRT  ↓','STRASSE  →  RENNSTRECKE'],'#052e16','#ffffff','#22c55e');
  [160,154.5].forEach(function(z){makeFloorArrow(g,cx,z,1.25,0x22c55e);});
  /* Glasfront neben dem Tor */
  const glassM=mat(0x9fd8ef,0.08,0.4,{transparent:true,opacity:0.3});
  [-1,1].forEach(function(s){
    box(g,sideW-3,5.6,0.18,cx+s*(GARAGE.doorHalf+sideW/2),3.4,cz-hd-0.05,glassM);
  });
  /* Dach, Träger, Lichtleisten */
  box(g,hw*2+2,0.5,hd*2+2,cx,9.25,cz,mat(0x141922,0.6,0.4));
  for(let i=-3;i<=3;i++){
    box(g,0.45,0.45,hd*2,cx+i*9.5,8.85,cz,gold);
    const strip=box(g,0.28,0.1,hd*2-3,cx+i*9.5+2.2,8.6,cz,mat(0xffffff,0.3,0,{emissive:0xfff3d6,emissiveIntensity:1.6}));
    strip.castShadow=false;
  }
  /* Säulen + Goldleisten + Wandbilder */
  for(let i=-3;i<=3;i++){
    cyl(g,0.42,0.42,9,cx+i*10,4.5,cz+hd-1.1,mat(0x2e3648,0.45,0.5));
    cyl(g,0.5,0.5,0.35,cx+i*10,8.6,cz+hd-1.1,gold);
    if(i<3){
      const art=box(g,6.4,3.1,0.16,cx+i*10+5,5.2,cz+hd-0.45,
        new THREE.MeshStandardMaterial({map:textTexture(['APEX','LUXUS','TURBO','ROYAL','STORM','GT'][i+3],'#101623',['#ffb400','#38bdf8','#f472b6','#a3e635','#c084fc','#facc15'][i+3],150),roughness:0.5}));
      art.castShadow=false;
    }
  }
  const sign=new THREE.Mesh(new THREE.BoxGeometry(30,3.4,0.4),
    new THREE.MeshStandardMaterial({map:textTexture('VELOCITY RUSH GARAGE','#0d1119','#ffb400',92),roughness:0.45,emissive:0x442c00,emissiveIntensity:0.5}));
  sign.position.set(cx,7.6,cz+hd-0.75);sign.rotation.y=Math.PI;g.add(sign);
  const signOut=sign.clone();signOut.position.set(cx,8.1,cz-hd-0.6);signOut.rotation.y=0;g.add(signOut);
  /* Ausstellungs-Plattformen unter den Autos */
  SLOTS.forEach(function(s){
    cyl(g,3.6,3.8,0.16,s.x,0.1,s.z,mat(0x252c3c,0.3,0.6),0,0,0,36);
    const ring=new THREE.Mesh(new THREE.TorusGeometry(3.65,0.055,8,48),
      mat(0xffb400,0.3,0.4,{emissive:0xff9500,emissiveIntensity:1.1}));
    ring.rotation.x=Math.PI/2;ring.position.set(s.x,0.2,s.z);g.add(ring);
  });
  /* Lounge: Sofas, Tische, Pflanzen, Pokale */
  [-29,29].forEach(function(x){
    box(g,5.5,0.75,1.7,x,0.55,cz+13.5,mat(0x3b2f4a,0.9,0));
    box(g,5.5,0.9,0.4,x,1.15,cz+14.25,mat(0x4a3a5e,0.9,0));
    cyl(g,0.85,0.85,0.12,x,0.62,cz+11.4,mat(0x111827,0.3,0.6));
    cyl(g,0.09,0.09,0.6,x,0.3,cz+11.4,gold);
    cyl(g,0.42,0.32,0.75,x+(x<0?4.4:-4.4),0.4,cz+13.8,mat(0x8a6d2f,0.6,0.4));
    sph(g,0.85,x+(x<0?4.4:-4.4),1.45,cz+13.8,mat(0x2f7d46,0.95,0),1,1.2,1);
  });
  for(let i=0;i<5;i++){
    cyl(g,0.16,0.24,0.55,-6+i*3,1.25,cz+hd-1.6,gold);
    sph(g,0.2,-6+i*3,1.68,cz+hd-1.6,gold);
  }
  box(g,15,0.16,0.9,cx,0.95,cz+hd-1.6,mat(0x2e3648,0.4,0.5));
  /* Straße von der Garage zur Rennstrecke */
  const roadLen=(cz-hd)-72;
  const road=new THREE.Mesh(new THREE.PlaneGeometry(15,roadLen),mat(0x2b2f36,0.95,0));
  road.rotation.x=-Math.PI/2;road.position.set(cx,0.03,72+roadLen/2);road.receiveShadow=true;g.add(road);
  for(let z=76;z<cz-hd-2;z+=7) box(g,0.3,0.03,3,cx,0.06,z,mat(0xfde68a,0.7,0));
  [-1,1].forEach(function(s){
    box(g,0.35,0.04,roadLen,cx+s*7.1,0.05,72+roadLen/2,mat(0xf8fafc,0.7,0));
    for(let z=78;z<cz-hd;z+=11){
      cyl(g,0.09,0.12,3.4,cx+s*8.4,1.7,z,mat(0x334155,0.45,0.6));
      sph(g,0.24,cx+s*8.4,3.55,z,mat(0xfff7cc,0.3,0,{emissive:0xffedb0,emissiveIntensity:1.3}));
    }
    /* Hecken entlang der Straße */
    for(let z=82;z<cz-hd-4;z+=8) sph(g,1.5,cx+s*11.5,0.95,z,mat(0x2f6b2f,0.95,0),1.25,0.75,1.6);
  });
  /* Wegweiser und grüne Pfeile: Garage → Straße → Rennstrecke */
  [138,122,106,90].forEach(function(z){makeFloorArrow(g,cx,z,1.35,0x22c55e);});
  [[132,['STRASSE ↑','RENNSTRECKE ↑']],[108,['RENNSTRECKE ↑','GERADEAUS']],[92,['RENNSTRECKE','EINFAHRT ↑']]]
    .forEach(function(item){
      const z=item[0];
      cyl(g,0.09,0.11,3.1,cx+9.6,1.55,z,mat(0x334155,0.45,0.65));
      makeRoadSign(g,6.4,2.5,cx+9.6,3.65,z,item[1],'#14532d','#ffffff','#facc15');
    });
}

/* ---------- Spiel-Logik ---------- */
function forwardVec(y){return new THREE.Vector3(-Math.sin(y),0,-Math.cos(y));}
function msg(text,keep){
  const el=document.getElementById('message');
  el.textContent=text;el.style.opacity='1';
  clearTimeout(msgTimer);
  if(!keep)msgTimer=setTimeout(function(){el.style.opacity='0.0';},5200);
}
function startCountdown(){
  countdownActive=true;raceReleased=false;countdownTime=0;countdownStage='';
  speed=0;
  const el=document.getElementById('countdown');
  el.textContent='';el.className='';
  msg('🏁 Warten … Das Rennen startet erst bei „Los!“',true);
}
function updateCountdown(dt){
  if(!countdownActive)return;
  countdownTime+=dt;
  let stage='';
  if(countdownTime<0.85)stage='3';
  else if(countdownTime<1.7)stage='2';
  else if(countdownTime<2.55)stage='1';
  else if(countdownTime<3.5)stage='LOS!';
  else{
    countdownActive=false;countdownStage='';
    const done=document.getElementById('countdown');
    done.textContent='';done.className='';
    return;
  }
  if(stage!==countdownStage){
    countdownStage=stage;
    const el=document.getElementById('countdown');
    el.textContent=stage;
    el.className='show'+(stage==='LOS!'?' los':'');
    /* Animation bei jeder Zahl neu starten */
    el.style.animation='none';void el.offsetWidth;el.style.animation='';
    if(stage==='LOS!'){
      raceReleased=true;
      routeStage=-1;
      msg('🟢 LOS! Jetzt selbst Gas geben und durchs Tor auf die Straße!',true);
    }
  }
}
function rebuildCars(keepTransform){
  if(parkedGroup)scene.remove(parkedGroup);
  if(playerCar)scene.remove(playerCar);
  parkedGroup=new THREE.Group();scene.add(parkedGroup);
  CARS.forEach(function(def,i){
    if(i===selected)return;
    const c=makeCar(def,false);
    c.position.set(SLOTS[i].x,0.18,SLOTS[i].z);
    parkedGroup.add(c);
  });
  playerCar=makeCar(CARS[selected],true);
  if(!keepTransform){
    playerPos.set(SLOTS[selected].x,0,SLOTS[selected].z);yaw=0;speed=0;
  }
  playerCar.position.copy(playerPos);playerCar.position.y=0.18;
  playerCar.rotation.y=yaw;
  scene.add(playerCar);
  brakeMats=[playerCar.userData.brakeMat];
  document.querySelectorAll('.carcard').forEach(function(el,i){
    el.classList.toggle('active',i===selected);
  });
}
function selectCar(i){
  selected=i;
  const driving=(mode==='drive');
  rebuildCars(driving);
  msg(CARS[i].name+' ausgewählt ('+CARS[i].type+'). '+(driving?(seat==='driver'?'Du sitzt am Steuer und fährst selbst.':'Du sitzt jetzt in diesem Auto.'):'Laufe hin und drücke E zum Einsteigen.'));
}
function nearestParked(){
  let best=-1,bd=1e9;
  CARS.forEach(function(def,i){
    const p=(i===selected)?playerPos:new THREE.Vector3(SLOTS[i].x,0,SLOTS[i].z);
    const d=p.distanceTo(avatarPos);
    if(d<bd){bd=d;best=i;}
  });
  return bd<5.2?best:-1;
}
function enterCar(newSeat){
  if(mode==='walk'){
    const near=nearestParked();
    if(near>=0&&near!==selected)selectCar(near);
  }
  mode='drive';seat=newSeat||seat||'driver';
  avatar.visible=false;
  if(seat!=='driver'){chauffeur=true;camMode=(seat==='passenger')?'inside':'backseat';}
  else{chauffeur=false;camMode='inside';routeStage=-1;}
  updateButtons();
  const names={driver:'Fahrersitz – du fährst selbst! W = Gas, folge den grünen Pfeilen durchs Tor auf die Straße.',
    passenger:'Beifahrersitz – der Chauffeur fährt für dich.',
    backLeft:'Hinten links eingestiegen – der Chauffeur fährt, genieß die Fahrt!',
    backRight:'Hinten rechts eingestiegen – der Chauffeur fährt, genieß die Fahrt!'};
  msg('🚪 '+names[seat]);
}
function exitCar(){
  if(countdownActive&&!raceReleased){msg('🏁 Warten … erst bei „Los!“ geht es los!');return;}
  if(Math.abs(speed)>2){msg('Erst anhalten, dann aussteigen!');return;}
  mode='walk';chauffeur=false;avatar.visible=true;
  avatarPos.copy(playerPos).add(new THREE.Vector3(-2.4,0,0.6));
  updateButtons();msg('Ausgestiegen. Laufe mit WASD, E = einsteigen.');
}
function toGarage(){
  mode='walk';chauffeur=false;speed=0;avatar.visible=true;
  playerPos.set(SLOTS[selected].x,0,SLOTS[selected].z);yaw=0;
  avatarPos.set(0,0,152);
  updateButtons();msg('🏠 Zurück in der Luxus-Garage.');
}
function resetToTrack(){
  if(countdownActive&&!raceReleased){msg('🏁 Warten … erst bei „Los!“ geht es los!');return;}
  let bi=0,bd=1e18;
  trackPts.forEach(function(p,i){const d=p.distanceToSquared(playerPos);if(d<bd){bd=d;bi=i;}});
  playerPos.copy(trackPts[bi]);lastIdx=bi;
  const t=trackTan[bi];yaw=Math.atan2(-t.x,-t.z);speed=0;
  if(mode==='walk')enterCar('driver');
  msg('↺ Auf die Rennstrecke gesetzt. Gas geben mit W!');
}
function updateGarageDoor(dt){
  const focus=(mode==='drive')?playerPos:avatarPos;
  const front=GARAGE.z-GARAGE.hd;
  const nearDoor=gameStarted&&Math.abs(focus.x-GARAGE.x)<20&&focus.z>front-24&&focus.z<front+34;
  doorTarget=nearDoor?1:0;
  const step=dt*0.62;
  doorOpen+=Math.max(-step,Math.min(step,doorTarget-doorOpen));
  doorOpen=Math.max(0,Math.min(1,doorOpen));
  if(garageDoorLeft&&garageDoorRight){
    const slide=GARAGE.doorHalf/2+doorOpen*(GARAGE.doorHalf-0.25);
    garageDoorLeft.position.x=GARAGE.x-slide;
    garageDoorRight.position.x=GARAGE.x+slide;
  }
  const openEnough=doorOpen>=0.86;
  if(doorLightRed)doorLightRed.emissiveIntensity=openEnough?0.12:2.2;
  if(doorLightGreen)doorLightGreen.emissiveIntensity=openEnough?2.4:0.12;
}
function updateRouteGuide(){
  if(mode!=='drive'||seat!=='driver'||chauffeur)return;
  let stage;
  if(distToTrack(playerPos.x,playerPos.z)<TRACK_WIDTH/2+4&&playerPos.z<105)stage=3;
  else if(playerPos.z<GARAGE.z-GARAGE.hd-1&&playerPos.z>=84)stage=1;
  else if(playerPos.z<84)stage=2;
  else stage=0;
  if(stage===routeStage)return;
  routeStage=stage;
  if(stage===0)msg('🪑 Du sitzt als Fahrer am Steuer. W = Gas, A/D = lenken. Folge den grünen Pfeilen zum Tor.',true);
  else if(stage===1)msg('🟢 Durchs Tor! Jetzt selbst geradeaus über die Straße zur Rennstrecke.',true);
  else if(stage===2)msg('🏁 Rennstrecke voraus! Folge dem Wegweiser geradeaus auf die Strecke.',true);
  else msg('🏁 Auf der Rennstrecke! Jetzt Runden fahren – Kamera wechseln mit C.');
}
function collideGarage(p,r){
  const inX=Math.abs(p.x-GARAGE.x)<GARAGE.hw+2;
  const inZ=p.z>GARAGE.z-GARAGE.hd-2&&p.z<GARAGE.z+GARAGE.hd+2;
  if(inX&&inZ){
    if(p.z>GARAGE.z+GARAGE.hd-r)p.z=GARAGE.z+GARAGE.hd-r;
    if(Math.abs(p.x-GARAGE.x)>GARAGE.hw-r&&p.z>GARAGE.z-GARAGE.hd)p.x=GARAGE.x+Math.sign(p.x-GARAGE.x)*(GARAGE.hw-r);
    if(p.z<GARAGE.z-GARAGE.hd+r&&Math.abs(p.x-GARAGE.x)>GARAGE.doorHalf-r&&p.z>GARAGE.z-GARAGE.hd-1.5)
      p.z=(p.z<GARAGE.z-GARAGE.hd)?GARAGE.z-GARAGE.hd-r:GARAGE.z-GARAGE.hd+r;
    /* Geschlossenes Tor blockiert die Ausfahrt, bis die Ampel grün ist. */
    const front=GARAGE.z-GARAGE.hd;
    if(doorOpen<0.86&&Math.abs(p.x-GARAGE.x)<GARAGE.doorHalf&&Math.abs(p.z-front)<r){
      p.z=(p.z>=front)?front+r:front-r;
    }
  }
  const d=Math.hypot(p.x,p.z);
  if(d>300){p.x*=300/d;p.z*=300/d;}
}
function onRoadOrDriveway(p){
  if(Math.abs(p.x)<8.5&&p.z>68&&p.z<GARAGE.z+GARAGE.hd)return true;
  if(Math.abs(p.x-GARAGE.x)<GARAGE.hw&&Math.abs(p.z-GARAGE.z)<GARAGE.hd)return true;
  return distToTrack(p.x,p.z)<TRACK_WIDTH/2+0.8;
}
function autopilot(){
  let target;
  if(playerPos.z>86&&Math.abs(playerPos.x)<40){
    if(playerPos.z>152&&Math.abs(playerPos.x)>3)target=new THREE.Vector3(0,0,156);
    else target=new THREE.Vector3(0,0,playerPos.z>140?128:76);
  }else{
    let bi=lastIdx,bd=1e18;
    for(let k=-30;k<70;k++){
      const i=(lastIdx+k+400)%400,d=trackPts[i].distanceToSquared(playerPos);
      if(d<bd){bd=d;bi=i;}
    }
    target=trackPts[(bi+26)%400].clone();
  }
  const want=Math.atan2(-(target.x-playerPos.x),-(target.z-playerPos.z));
  let diff=want-yaw;
  while(diff>Math.PI)diff-=Math.PI*2;
  while(diff<-Math.PI)diff+=Math.PI*2;
  return {throttle:Math.abs(diff)>0.85?0.25:0.85,steer:Math.max(-1,Math.min(1,diff*1.7)),brake:0};
}
function updateDrive(dt){
  const def=CARS[selected];
  let throttle=0,brake=0,steer=0;
  if(chauffeur){
    const a=autopilot();throttle=a.throttle;steer=a.steer;brake=a.brake;
  }else{
    if(keys.KeyW||keys.ArrowUp)throttle+=1;
    if(keys.KeyS||keys.ArrowDown)throttle-=0.65;
    if(keys.KeyA||keys.ArrowLeft)steer+=1;
    if(keys.KeyD||keys.ArrowRight)steer-=1;
    if(keys.Space)brake=1;
  }
  const offroad=!onRoadOrDriveway(playerPos);
  const boost=(keys.ShiftLeft||keys.ShiftRight)&&!chauffeur?1.35:1;
  const maxV=def.max*boost*(offroad?0.38:1)*(chauffeur?0.62:1);
  if(throttle>0)speed+=def.accel*throttle*dt*(1-Math.max(0,speed)/ (maxV*1.15));
  else if(throttle<0){
    if(speed>0.6)speed-=34*dt;else speed=Math.max(-13,speed+def.accel*throttle*dt);
  }
  if(brake)speed-=Math.sign(speed)*Math.min(Math.abs(speed),42*dt);
  speed-=speed*(offroad?0.85:0.22)*dt;
  if(Math.abs(speed)<0.04&&!throttle)speed=0;
  speed=Math.max(-14,Math.min(def.max*1.4,speed));
  steerVis+=(steer-steerVis)*Math.min(1,dt*8);
  const grip=def.handling*(offroad?0.65:1);
  yaw+=steerVis*grip*dt*Math.min(1,Math.abs(speed)/9)*1.55*Math.sign(speed||1);
  playerPos.addScaledVector(forwardVec(yaw),speed*dt);
  collideGarage(playerPos,1.7);
  playerCar.position.set(playerPos.x,0.18+Math.sin(performance.now()*0.02)*Math.min(0.02,Math.abs(speed)*0.0004),playerPos.z);
  playerCar.rotation.y=yaw;
  playerCar.rotation.z=-steerVis*Math.min(0.06,Math.abs(speed)*0.0012);
  playerCar.rotation.x=Math.max(-0.03,Math.min(0.03,(throttle*-0.012)));
  const ud=playerCar.userData;
  ud.wheels.forEach(function(w,i){
    w.spin.rotation.x+=speed*dt/0.37;
    if(i<2)w.pivot.rotation.y=steerVis*0.5;
  });
  ud.steeringWheel.rotation.z=-steerVis*2.1;
  brakeMats.forEach(function(m){m.emissiveIntensity=(brake||throttle<0)?2.4:0.55;});
  /* Runden zählen */
  let bi=lastIdx,bd=1e18;
  for(let k=-45;k<45;k++){
    const i=(lastIdx+k+400)%400,d=trackPts[i].distanceToSquared(playerPos);
    if(d<bd){bd=d;bi=i;}
  }
  if(distToTrack(playerPos.x,playerPos.z)<TRACK_WIDTH/2+4){
    raceStarted=true;lapTime+=dt;
    if(lastIdx>350&&bi<50&&lapTime>25){
      if(!bestLap||lapTime<bestLap)bestLap=lapTime;
      lap++;lapTime=0;msg('🏁 Runde '+lap+'! Beste Zeit: '+fmtTime(bestLap));
    }
  }
  lastIdx=bi;
  if(soundOn&&osc)osc.frequency.value=55+Math.abs(speed)*3.4+(throttle>0?18:0);
}
function fmtTime(t){
  if(!t)return '–';
  const m=Math.floor(t/60),s=t-m*60;
  return m+':'+(s<10?'0':'')+s.toFixed(1);
}
function updateWalk(dt){
  let mx=0,mz=0;
  if(keys.KeyW||keys.ArrowUp)mz-=1;
  if(keys.KeyS||keys.ArrowDown)mz+=1;
  if(keys.KeyA||keys.ArrowLeft)mx-=1;
  if(keys.KeyD||keys.ArrowRight)mx+=1;
  if(mx||mz){
    const len=Math.hypot(mx,mz),sp=(keys.ShiftLeft?8.5:5.2);
    avatarPos.x+=mx/len*sp*dt;avatarPos.z+=mz/len*sp*dt;
    avatarYaw=Math.atan2(mx,mz)+Math.PI;
    avatar.position.y=Math.abs(Math.sin(performance.now()*0.012))*0.07;
  }else avatar.position.y=0;
  collideGarage(avatarPos,0.55);
  avatar.position.x=avatarPos.x;avatar.position.z=avatarPos.z;
  avatar.rotation.y=avatarYaw;
}
function seatOffset(){
  const W=CARS[selected].W,cz=playerCar.userData.cabZ;
  const frontY=Math.min(1.22,CARS[selected].H-0.06);
  const backY=Math.min(1.36,CARS[selected].H+0.04);
  if(seat==='driver')return new THREE.Vector3(-W*0.24,frontY,cz-0.15);
  if(seat==='passenger')return new THREE.Vector3(W*0.24,frontY,cz-0.15);
  if(seat==='backLeft')return new THREE.Vector3(-W*0.24,backY,cz+0.85);
  return new THREE.Vector3(W*0.24,backY,cz+0.85);
}
function localToWorld(off){
  return off.clone().applyAxisAngle(new THREE.Vector3(0,1,0),yaw).add(playerPos);
}
function updateCamera(dt){
  let pos,look;
  if(mode==='walk'){
    pos=avatarPos.clone().add(new THREE.Vector3(0,6.4,10.5));
    look=avatarPos.clone().add(new THREE.Vector3(0,1.4,-3));
  }else if(camMode==='inside'||camMode==='backseat'){
    const off=seatOffset();
    if(camMode==='backseat'&&seat.indexOf('back')!==0)off.z+=1.0;
    if(camMode==='inside'&&seat==='driver'){off.z+=0.18;off.y+=0.04;}
    pos=localToWorld(off);
    look=localToWorld(new THREE.Vector3(off.x-steerVis*1.6,1.0,off.z-14));
  }else if(camMode==='hood'){
    pos=localToWorld(new THREE.Vector3(0,1.12,-CARS[selected].L*0.34));
    look=localToWorld(new THREE.Vector3(-steerVis*2,0.9,-24));
  }else if(camMode==='orbit'){
    orbitYaw+=dt*0.35;
    pos=playerPos.clone().add(new THREE.Vector3(Math.sin(orbitYaw)*10.5,3.4,Math.cos(orbitYaw)*10.5));
    look=playerPos.clone().add(new THREE.Vector3(0,0.8,0));
  }else{ /* chase / hinten */
    const back=forwardVec(yaw+orbitYaw*0.35).multiplyScalar(-10.5);
    pos=playerPos.clone().add(back).add(new THREE.Vector3(0,3.6,0));
    look=playerPos.clone().addScaledVector(forwardVec(yaw),7).add(new THREE.Vector3(0,1,0));
  }
  if(pos.y<0.7)pos.y=0.7;
  camera.position.lerp(pos,mode==='drive'&&(camMode==='inside'||camMode==='backseat'||camMode==='hood')?1:Math.min(1,dt*5.5));
  camera.lookAt(look);
}
function updateOpponents(dt){
  opponents.forEach(function(o){
    o.s=(o.s+o.speed*dt/trackLength)%1;
    const f=o.s*400,i=Math.floor(f)%400,j=(i+1)%400,fr=f-Math.floor(f);
    const p=trackPts[i].clone().lerp(trackPts[j],fr);
    const t=trackTan[i],nx=-t.z,nz=t.x;
    o.car.position.set(p.x+nx*o.lane,0.05,p.z+nz*o.lane);
    o.car.rotation.y=Math.atan2(-t.x,-t.z);
    o.car.userData.wheels.forEach(function(w){w.spin.rotation.x+=o.speed*dt/0.37;});
  });
}
function drawMinimap(){
  const c=document.getElementById('minimap'),g=c.getContext('2d');
  g.clearRect(0,0,150,110);
  function xy(p){return [75+p.x*0.42,55+p.z*0.36];}
  g.strokeStyle='#64748b';g.lineWidth=5;g.beginPath();
  trackPts.forEach(function(p,i){const q=xy(p);if(i===0)g.moveTo(q[0],q[1]);else g.lineTo(q[0],q[1]);});
  g.closePath();g.stroke();
  g.fillStyle='#ffb400';const gp=xy({x:GARAGE.x,z:GARAGE.z});g.fillRect(gp[0]-5,gp[1]-4,10,8);
  opponents.forEach(function(o){g.fillStyle='#38bdf8';const q=xy(o.car.position);g.beginPath();g.arc(q[0],q[1],2.4,0,7);g.fill();});
  g.fillStyle='#ef4444';const q=xy(mode==='walk'?avatarPos:playerPos);
  g.beginPath();g.arc(q[0],q[1],3.6,0,7);g.fill();
}
function updateHUD(){
  document.getElementById('speed').textContent=Math.round(Math.abs(speed)*3.6);
  document.getElementById('lap').textContent=lap;
  document.getElementById('time').textContent=fmtTime(lapTime);
  document.getElementById('best').textContent=fmtTime(bestLap);
}
function updateButtons(){
  document.querySelectorAll('#seats button').forEach(function(b){
    b.classList.toggle('active',mode==='drive'&&b.dataset.seat===seat);
  });
  document.querySelectorAll('[data-cam]').forEach(function(b){
    b.classList.toggle('active',b.dataset.cam===camMode);
  });
  document.getElementById('chauffeurBtn').textContent='🧑‍✈️ Chauffeur: '+(chauffeur?'an':'aus');
  document.getElementById('chauffeurBtn').classList.toggle('active',chauffeur);
  document.getElementById('soundBtn').textContent='🔊 Sound: '+(soundOn?'an':'aus');
}

/* ---------- Start ---------- */
function init(){
  scene=new THREE.Scene();
  scene.background=new THREE.Color(0x87bfe8);
  scene.fog=new THREE.Fog(0xa8cdea,220,620);
  camera=new THREE.PerspectiveCamera(62,innerWidth/innerHeight,0.08,1200);
  camera.position.set(0,7,166);
  renderer=new THREE.WebGLRenderer({canvas:document.getElementById('game'),antialias:true});
  renderer.setSize(innerWidth,innerHeight);
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.8));
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  renderer.outputEncoding=THREE.sRGBEncoding;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.08;
  clock=new THREE.Clock();
  scene.add(new THREE.HemisphereLight(0xcfe8ff,0x3d5a34,0.85));
  sun=new THREE.DirectionalLight(0xfff2d8,1.55);
  sun.castShadow=true;
  sun.shadow.mapSize.set(2048,2048);
  sun.shadow.camera.left=-70;sun.shadow.camera.right=70;
  sun.shadow.camera.top=70;sun.shadow.camera.bottom=-70;
  sun.shadow.camera.far=320;
  scene.add(sun);scene.add(sun.target);
  const garageLight=new THREE.PointLight(0xffe6b8,0.9,95);
  garageLight.position.set(GARAGE.x,8,GARAGE.z);scene.add(garageLight);

  buildTrack();
  buildNatureAndCity();
  buildGarage();
  avatar=makePerson();avatar.position.copy(avatarPos);avatar.visible=false;scene.add(avatar);
  rebuildCars(false);
  /* Standardstart: als Fahrer im Auto, mittig vor dem Garagentor. */
  mode='drive';seat='driver';camMode='inside';chauffeur=false;
  playerPos.set(0,0,164);yaw=0;speed=0;
  playerCar.position.set(playerPos.x,0.18,playerPos.z);
  playerCar.rotation.y=yaw;
  /* Gegner auf der Strecke */
  const oppDefs=[1,4,2,5,6,3];
  oppDefs.forEach(function(ci,i){
    const car=makeCar(CARS[ci],false);scene.add(car);
    opponents.push({car:car,s:i/6+0.04,speed:24+i*2.6,lane:[-7.5,-2.5,2.5,7.5,-5,5][i]});
  });
  updateOpponents(0); /* Gegner stehen vor dem Countdown schon auf der Strecke */
  buildUI();
  updateButtons();
  animate();
}
function buildUI(){
  const list=document.getElementById('carlist');
  CARS.forEach(function(def,i){
    const b=document.createElement('button');
    b.className='carcard'+(i===selected?' active':'');
    const hex='#'+def.color.toString(16).padStart(6,'0');
    b.innerHTML='<div class="swatch" style="background:'+hex+'"></div><b>'+def.name+'</b><small>'+
      def.type+' · '+Math.round(def.max*3.6)+' km/h</small>'+
      '<div class="bar"><i style="width:'+Math.round(def.max/84*100)+'%"></i></div>';
    b.addEventListener('click',function(){selectCar(i);});
    list.appendChild(b);
  });
  document.querySelectorAll('#seats button').forEach(function(b){
    b.addEventListener('click',function(){enterCar(b.dataset.seat);});
  });
  document.querySelectorAll('[data-cam]').forEach(function(b){
    b.addEventListener('click',function(){camMode=b.dataset.cam;updateButtons();});
  });
  document.getElementById('enterBtn').addEventListener('click',function(){enterCar(seat);});
  document.getElementById('exitBtn').addEventListener('click',exitCar);
  document.getElementById('resetBtn').addEventListener('click',resetToTrack);
  document.getElementById('garageBtn').addEventListener('click',toGarage);
  document.getElementById('chauffeurBtn').addEventListener('click',function(){
    if(mode!=='drive')enterCar('backLeft');
    chauffeur=!chauffeur;
    if(!chauffeur&&seat!=='driver'){seat='driver';camMode='inside';routeStage=-1;msg('Du übernimmst das Steuer!');}
    updateButtons();
  });
  document.getElementById('soundBtn').addEventListener('click',toggleSound);
  document.getElementById('panelToggle').addEventListener('click',function(){
    document.getElementById('panel').classList.toggle('open');
  });
  document.getElementById('startBtn').addEventListener('click',function(){
    document.getElementById('start').style.display='none';
    gameStarted=true;
    enterCar('driver');
    startCountdown();
  });
  /* Touch-Steuerung */
  [['tGas','KeyW'],['tBrake','Space'],['tLeft','KeyA'],['tRight','KeyD']].forEach(function(pair){
    const el=document.getElementById(pair[0]);
    const on=function(e){e.preventDefault();keys[pair[1]]=true;};
    const off=function(e){e.preventDefault();keys[pair[1]]=false;};
    el.addEventListener('pointerdown',on);
    el.addEventListener('pointerup',off);
    el.addEventListener('pointerleave',off);
    el.addEventListener('pointercancel',off);
  });
  /* Kamera mit Maus ziehen (Rundum/Hinten) */
  let dragging=false,lastX=0;
  const cv=document.getElementById('game');
  cv.addEventListener('pointerdown',function(e){dragging=true;lastX=e.clientX;});
  addEventListener('pointerup',function(){dragging=false;});
  addEventListener('pointermove',function(e){
    if(dragging&&(camMode==='chase'||camMode==='orbit'))orbitYaw+=(e.clientX-lastX)*0.008;
    lastX=e.clientX;
  });
  addEventListener('resize',function(){
    camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();
    renderer.setSize(innerWidth,innerHeight);
  });
  addEventListener('keydown',function(e){
    if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].indexOf(e.code)>=0)e.preventDefault();
    keys[e.code]=true;
    if(e.repeat)return;
    if(e.code==='KeyE'&&mode==='walk')enterCar('driver');
    else if(e.code==='KeyX'&&mode==='drive')exitCar();
    else if(e.code==='KeyR')resetToTrack();
    else if(e.code==='KeyC'){
      const order=['inside','chase','backseat','hood','orbit'];
      camMode=order[(order.indexOf(camMode)+1)%order.length];
      updateButtons();msg('🎥 Kamera: '+camMode);
    }
  });
  addEventListener('keyup',function(e){keys[e.code]=false;});
}
function toggleSound(){
  soundOn=!soundOn;
  if(soundOn&&!audioCtx){
    try{
      audioCtx=new (window.AudioContext||window.webkitAudioContext)();
      osc=audioCtx.createOscillator();osc.type='sawtooth';osc.frequency.value=60;
      const filter=audioCtx.createBiquadFilter();filter.type='lowpass';filter.frequency.value=520;
      gainNode=audioCtx.createGain();gainNode.gain.value=0.045;
      osc.connect(filter);filter.connect(gainNode);gainNode.connect(audioCtx.destination);
      osc.start();
    }catch(err){soundOn=false;}
  }
  if(gainNode)gainNode.gain.value=soundOn?0.045:0;
  if(audioCtx&&audioCtx.state==='suspended')audioCtx.resume();
  updateButtons();
}
function animate(){
  requestAnimationFrame(animate);
  const dt=Math.min(clock.getDelta(),0.05);
  updateGarageDoor(dt);
  if(gameStarted){
    updateCountdown(dt);
    if(!countdownActive||raceReleased){
      if(mode==='drive')updateDrive(dt);else{updateWalk(dt);speed=0;}
      updateRouteGuide();
    }else{
      speed=0; /* Vor „Los!“ stehen bleiben */
    }
  }
  if(raceReleased)updateOpponents(dt);
  updateCamera(dt);
  const focus=mode==='walk'?avatarPos:playerPos;
  sun.position.set(focus.x+90,130,focus.z+55);
  sun.target.position.copy(focus);
  updateHUD();
  drawMinimap();
  renderer.render(scene,camera);
}
init();
