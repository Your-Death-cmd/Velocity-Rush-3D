'use strict';
/* Velocity Rush 3D – Stadt, Marktplatz, Palast, eigenes Haus, Garage, Flughafen.
   Alles prozedural mit Three.js gebaut, keine echten Marken/Bilder. */
const $=id=>document.getElementById(id);
if(typeof THREE==='undefined'){
  if(window.VR_BOOT&&VR_BOOT.showError)VR_BOOT.showError('Three.js konnte nicht geladen werden.');
  throw new Error('Three.js fehlt (CDN nicht erreichbar)');
}
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const lerp=(a,b,t)=>a+(b-a)*t;
const rand=(a,b)=>a+Math.random()*(b-a);
const scene=new THREE.Scene();
scene.background=new THREE.Color(0x8ec9e8);
scene.fog=new THREE.Fog(0xa8cfe8,220,980);
/* Tablet/Handy erkennen: Touch-Gerät bis 1400px Breite ODER schmales Fenster.
   Tablets im Querformat (1024-1366px) bekamen früher das Desktop-Layout ohne Touch-Knöpfe. */
const IS_COARSE=!!(window.matchMedia&&matchMedia('(pointer:coarse)').matches)||navigator.maxTouchPoints>0;
const IS_TOUCH=IS_COARSE&&Math.max(innerWidth,innerHeight)<=1400;
if(IS_TOUCH)document.body.classList.add('touch-device');
const PR_CAP=IS_TOUCH?(innerWidth*innerHeight>1600000?1.35:1.5):2;
let curPR=Math.min(devicePixelRatio||1,PR_CAP);
const camera=new THREE.PerspectiveCamera(innerWidth<innerHeight?72:62,innerWidth/innerHeight,.1,1600);
const renderer=new THREE.WebGLRenderer({canvas:$('game'),antialias:true,powerPreference:'high-performance'});
renderer.setSize(innerWidth,innerHeight);
renderer.setPixelRatio(curPR);
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=THREE.PCFSoftShadowMap;
window.__vrQuality={isTouch:IS_TOUCH,pixelRatio:curPR,cap:PR_CAP};
renderer.outputEncoding=THREE.sRGBEncoding;
/* Realistischeres Licht: ACES-Film-Tonemapping wie in echten Spielen */
renderer.toneMapping=THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure=1.12;
scene.add(new THREE.HemisphereLight(0xcfe8ff,0x5d7a4a,.85));
const sun=new THREE.DirectionalLight(0xffe9c4,1.5);
sun.position.set(180,260,120);sun.castShadow=true;
sun.shadow.mapSize.set(IS_TOUCH?1536:2048,IS_TOUCH?1536:2048);
sun.shadow.camera.left=-185;sun.shadow.camera.right=185;
sun.shadow.camera.top=185;sun.shadow.camera.bottom=-185;sun.shadow.camera.far=750;
sun.shadow.bias=-0.00035;sun.shadow.normalBias=1.1;sun.shadow.radius=2.2;
scene.add(sun);scene.add(sun.target);
/* Himmel: Farbverlauf + Sonnenscheibe (folgt dem Spieler) */
const skyDome=new THREE.Mesh(new THREE.SphereGeometry(1350,24,14),
  new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,
    uniforms:{top:{value:new THREE.Color(0x2f7fd0)},
      mid:{value:new THREE.Color(0x8ec9e8)},bot:{value:new THREE.Color(0xe8f4fb)}},
    vertexShader:'varying vec3 vP;void main(){vP=position;'+
      'gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader:'varying vec3 vP;uniform vec3 top;uniform vec3 mid;uniform vec3 bot;'+
      'void main(){float h=normalize(vP).y;'+
      'vec3 c=h>0.18?mix(mid,top,smoothstep(0.18,0.75,h))'+
      ':mix(bot,mid,smoothstep(-0.08,0.18,h));gl_FragColor=vec4(c,1.0);}'}));
scene.add(skyDome);
const sunGlow=(()=>{const c=document.createElement('canvas');c.width=c.height=256;
  const g=c.getContext('2d');const gr=g.createRadialGradient(128,128,8,128,128,128);
  gr.addColorStop(0,'rgba(255,252,230,1)');gr.addColorStop(.22,'rgba(255,236,170,.9)');
  gr.addColorStop(.55,'rgba(255,214,120,.28)');gr.addColorStop(1,'rgba(255,214,120,0)');
  g.fillStyle=gr;g.fillRect(0,0,256,256);
  const sp=new THREE.Sprite(new THREE.SpriteMaterial(
    {map:new THREE.CanvasTexture(c),transparent:true,depthWrite:false,fog:false}));
  sp.scale.set(430,430,1);scene.add(sp);return sp;})();
/* Umgebungs-Reflexionen (prozedurale Sky-CubeMap): Autos/Glas/Wasser
   spiegeln den Himmel statt matt grau zu wirken. */
(()=>{const faces=[];
  for(let i=0;i<6;i++){const c=document.createElement('canvas');c.width=c.height=128;
    const g=c.getContext('2d');const gr=g.createLinearGradient(0,0,0,128);
    if(i===2){gr.addColorStop(0,'#2f7fd0');gr.addColorStop(1,'#8ec9e8');}
    else if(i===3){gr.addColorStop(0,'#6d8f57');gr.addColorStop(1,'#49663a');}
    else{gr.addColorStop(0,'#3d8bd6');gr.addColorStop(.55,'#a8d4f0');
      gr.addColorStop(.72,'#e8f4fb');gr.addColorStop(.78,'#7fae62');
      gr.addColorStop(1,'#55763f');}
    g.fillStyle=gr;g.fillRect(0,0,128,128);
    if(i===0){const rg=g.createRadialGradient(88,34,2,88,34,42);
      rg.addColorStop(0,'rgba(255,250,220,1)');rg.addColorStop(1,'rgba(255,250,220,0)');
      g.fillStyle=rg;g.fillRect(0,0,128,128);}
    faces.push(c);}
  const env=new THREE.CubeTexture(faces);env.needsUpdate=true;
  env.encoding=THREE.sRGBEncoding;scene.environment=env;})();

/* ---------- prozedurale Texturen ---------- */
const MAX_ANISO=renderer.capabilities&&renderer.capabilities.getMaxAnisotropy
  ?renderer.capabilities.getMaxAnisotropy():4;
function tex(w,h,fn,rx,ry){
  /* Kleine Texturen in doppelter Aufloesung + Feinkorn zeichnen,
     damit Gras/Asphalt/Mauern aus der Naehe nicht matschig wirken. */
  const SS=w<=256?2:1;
  const c=document.createElement('canvas');c.width=w*SS;c.height=h*SS;
  const g=c.getContext('2d');g.scale(SS,SS);fn(g,w,h);
  if(SS>1){g.setTransform(1,0,0,1,0,0);
    for(let i=0;i<3200;i++){const v=Math.random();
      g.fillStyle=v<.5?'rgba(0,0,0,'+(0.04+Math.random()*.09)+')'
        :'rgba(255,255,255,'+(0.03+Math.random()*.07)+')';
      g.fillRect(Math.random()*c.width,Math.random()*c.height,
        1+Math.random()*2.2,1+Math.random()*2.2);}
    g.lineWidth=1;
    for(let i=0;i<420;i++){g.strokeStyle='rgba(0,0,0,'+(0.05+Math.random()*.08)+')';
      const x=Math.random()*c.width,y=Math.random()*c.height;
      g.beginPath();g.moveTo(x,y);g.lineTo(x+(Math.random()-.5)*9,y+(Math.random()-.5)*9);g.stroke();}}
  const t=new THREE.CanvasTexture(c);
  t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(rx||1,ry||1);
  t.encoding=THREE.sRGBEncoding;
  t.anisotropy=Math.min(IS_TOUCH?4:8,MAX_ANISO);return t;
}
function noise(g,w,h,base,cols,n,s){
  g.fillStyle=base;g.fillRect(0,0,w,h);
  for(let i=0;i<n;i++){g.fillStyle=cols[i%cols.length];g.globalAlpha=rand(.12,.4);
    g.fillRect(rand(0,w),rand(0,h),rand(1,s),rand(1,s));}
  g.globalAlpha=1;
}
const TEX={
 grass:tex(256,256,(g,w,h)=>noise(g,w,h,'#5d9b47',['#4c8739','#71b356','#86c468','#3f7531'],9000,3),220,220),
 asphalt:tex(256,256,(g,w,h)=>noise(g,w,h,'#34383e',['#262a30','#454b53','#565d66'],7000,2),16,16),
 concrete:tex(256,256,(g,w,h)=>{noise(g,w,h,'#b8b4aa',['#a49f93','#cbc6ba','#98938a'],3500,3);
   g.strokeStyle='#8f8a80';g.lineWidth=3;g.strokeRect(0,0,w,h);g.beginPath();g.moveTo(w/2,0);g.lineTo(w/2,h);g.moveTo(0,h/2);g.lineTo(w,h/2);g.stroke();},18,18),
 cobble:tex(256,256,(g,w,h)=>{g.fillStyle='#7c766c';g.fillRect(0,0,w,h);
   for(let y=0;y<8;y++)for(let x=0;x<8;x++){g.fillStyle=['#9a9488','#8b857a','#aaa397','#7f796e'][(x+y)%4];
     g.beginPath();g.ellipse(x*32+16+(y%2)*8,y*32+16,14,12,0,0,7);g.fill();}},22,22),
 brick:tex(256,256,(g,w,h)=>{g.fillStyle='#cbb9a6';g.fillRect(0,0,w,h);
   for(let y=0;y<16;y++)for(let x=0;x<6;x++){g.fillStyle=['#a9573f','#b96447','#9c4c36','#c06a4c'][(x+y)%4];
     g.fillRect(x*44+(y%2)*22-22,y*16+1,42,14);}},3,2),
 plaster:tex(256,256,(g,w,h)=>noise(g,w,h,'#e8dcc8',['#dccdb4','#f4ead8','#d2c2a8'],2500,4),2,2),
 roof:tex(256,256,(g,w,h)=>{g.fillStyle='#6e3b32';g.fillRect(0,0,w,h);
   for(let y=0;y<12;y++)for(let x=0;x<12;x++){g.fillStyle=['#8a4a3c','#7a4034','#965244'][(x+y)%3];
     g.beginPath();g.arc(x*22+11,y*22+18,11,Math.PI,0);g.fill();g.strokeStyle='#5b2f28';g.stroke();}},5,3),
 wood:tex(256,256,(g,w,h)=>{g.fillStyle='#9a6a42';g.fillRect(0,0,w,h);
   for(let i=0;i<8;i++){g.fillStyle=i%2?'#a9764b':'#8d5f39';g.fillRect(0,i*32,w,30);
     g.strokeStyle='#6f4827';g.strokeRect(0,i*32,w,32);
     for(let j=0;j<12;j++){g.strokeStyle='rgba(90,55,25,.35)';g.beginPath();
       g.moveTo(0,i*32+rand(3,29));g.bezierCurveTo(80,i*32+rand(3,29),170,i*32+rand(3,29),w,i*32+rand(3,29));g.stroke();}}},4,4),
 marble:tex(256,256,(g,w,h)=>{g.fillStyle='#eef0f2';g.fillRect(0,0,w,h);
   for(let i=0;i<28;i++){g.strokeStyle='rgba(130,145,160,.4)';g.lineWidth=rand(1,3);g.beginPath();
     g.moveTo(rand(0,w),0);g.bezierCurveTo(rand(0,w),80,rand(0,w),170,rand(0,w),h);g.stroke();}
   g.strokeStyle='#b9c0c8';g.lineWidth=4;g.strokeRect(0,0,w,h);},8,8),
 blanket:tex(256,256,(g,w,h)=>{g.fillStyle='#2563eb';g.fillRect(0,0,w,h);
   for(let i=0;i<8;i++)for(let j=0;j<8;j++){g.fillStyle=(i+j)%2?'#3b82f6':'#1d4ed8';
     g.fillRect(i*32,j*32,32,32);g.fillStyle='#fbbf24';g.beginPath();
     g.arc(i*32+16,j*32+16,4,0,7);g.fill();}},2,2),
 sea:tex(256,256,(g,w,h)=>{g.fillStyle='#1479a8';g.fillRect(0,0,w,h);
   for(let i=0;i<90;i++){g.strokeStyle=i%3?'rgba(186,230,253,.55)':'rgba(255,255,255,.75)';
     g.lineWidth=rand(1,3);g.beginPath();const y=rand(0,h),x=rand(-30,w);
     g.moveTo(x,y);g.bezierCurveTo(x+25,y-7,x+55,y+7,x+90,y);g.stroke();}},36,18),
 blanket2:tex(256,256,(g,w,h)=>{for(let i=0;i<10;i++){g.fillStyle=['#dc2626','#f97316','#facc15','#ffffff'][i%4];
     g.fillRect(0,i*26,w,26);}},1,1)
};
function M(color,opt){return new THREE.MeshStandardMaterial(Object.assign({color:color,roughness:.82,metalness:.04,envMapIntensity:.45},opt||{}));}
const MAT={
 grass:M(0xffffff,{map:TEX.grass,roughness:1}),asphalt:M(0xffffff,{map:TEX.asphalt,roughness:.96}),
 concrete:M(0xffffff,{map:TEX.concrete}),cobble:M(0xffffff,{map:TEX.cobble}),
 brick:M(0xffffff,{map:TEX.brick}),plaster:M(0xffffff,{map:TEX.plaster}),
 roof:M(0xffffff,{map:TEX.roof,roughness:.95}),wood:M(0xffffff,{map:TEX.wood,roughness:.75}),
 marble:M(0xffffff,{map:TEX.marble,roughness:.28,metalness:.08}),
 white:M(0xf8fafc),cream:M(0xf3e5cf),dark:M(0x1f2937),black:M(0x111827,{roughness:.55}),
 glass:M(0x9fd8f2,{roughness:.07,metalness:.1,transparent:true,opacity:.66,envMapIntensity:1.15}),
 window:M(0x9fd0ee,{roughness:.08,metalness:.15,emissive:0x1d3448,emissiveIntensity:.3,envMapIntensity:1.2}),
 warmWindow:M(0xffd98a,{emissive:0xffb84d,emissiveIntensity:.75,roughness:.3}),
 gold:M(0xd9a441,{roughness:.28,metalness:.75}),chrome:M(0xd7dde5,{roughness:.18,metalness:.85}),
 tire:M(0x15181c,{roughness:.95}),leaf:M(0x3e7d35,{roughness:1}),leaf2:M(0x579c46,{roughness:1}),
 trunk:M(0x6b4a2f,{roughness:1}),water:M(0x2ea8dd,{transparent:true,opacity:.74,roughness:.06,metalness:.05,envMapIntensity:1.25}),
 red:M(0xdc2626),blue:M(0x2563eb),green:M(0x16a34a),yellow:M(0xfacc15)
};
const colliders=[];
function collide(x,z,w,d,y1,y2){colliders.push({x1:x-w/2,x2:x+w/2,z1:z-d/2,z2:z+d/2,y1:y1,y2:y2});}
function box(parent,w,h,d,mat,x,y,z,ry){
  const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);
  m.position.set(x||0,y||0,z||0);if(ry)m.rotation.y=ry;
  m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;
}
function cyl(parent,rt,rb,h,mat,x,y,z,seg){
  const m=new THREE.Mesh(new THREE.CylinderGeometry(rt,rb,h,seg||18),mat);
  m.position.set(x||0,y||0,z||0);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;
}
function sph(parent,r,mat,x,y,z,sx,sy,sz){
  const m=new THREE.Mesh(new THREE.SphereGeometry(r,17,12),mat);
  m.position.set(x||0,y||0,z||0);m.scale.set(sx||1,sy||1,sz||1);
  m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;
}
function cone(parent,r,h,mat,x,y,z,seg){
  const m=new THREE.Mesh(new THREE.ConeGeometry(r,h,seg||20),mat);
  m.position.set(x||0,y||0,z||0);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;
}
function plane(parent,w,d,mat,x,y,z,ry){
  const m=new THREE.Mesh(new THREE.PlaneGeometry(w,d),mat);
  m.rotation.x=-Math.PI/2;if(ry)m.rotation.z=ry;
  m.position.set(x,y,z);m.receiveShadow=true;parent.add(m);return m;
}
function sign(parent,text,w,h,x,y,z,ry,bg,fg){
  const t=tex(512,128,(g,W,H)=>{g.fillStyle=bg||'#12355b';g.fillRect(0,0,W,H);
    g.strokeStyle=fg||'#fff';g.lineWidth=8;g.strokeRect(6,6,W-12,H-12);
    g.fillStyle=fg||'#fff';g.font='900 52px Arial';g.textAlign='center';g.textBaseline='middle';
    g.fillText(text,W/2,H/2+2);});
  const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),
    new THREE.MeshBasicMaterial({map:t,side:THREE.DoubleSide}));
  m.position.set(x,y,z);if(ry)m.rotation.y=ry;parent.add(m);return m;
}
function gableRoof(parent,w,d,h,mat,x,y,z){
  const geo=new THREE.BufferGeometry();
  const hw=w/2,hd=d/2;
  const v=new Float32Array([
    -hw,0,-hd, hw,0,-hd, 0,h,-hd,  hw,0,hd, -hw,0,hd, 0,h,hd,
    -hw,0,hd, -hw,0,-hd, 0,h,-hd, -hw,0,hd, 0,h,-hd, 0,h,hd,
    hw,0,-hd, hw,0,hd, 0,h,hd,   hw,0,-hd, 0,h,hd, 0,h,-hd]);
  geo.setAttribute('position',new THREE.BufferAttribute(v,3));
  geo.setAttribute('uv',new THREE.BufferAttribute(new Float32Array([
    0,0,1,0,.5,1, 0,0,1,0,.5,1, 0,0,1,0,1,1, 0,0,1,1,0,1,
    0,0,1,0,1,1, 0,0,1,1,0,1]),2));
  geo.computeVertexNormals();
  const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);
  m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;
}

/* ---------- Welt: Boden, Straßen, Natur ---------- */
const world=new THREE.Group();scene.add(world);
plane(world,2600,2000,MAT.grass,40,-.05,0);
const animated={clouds:[],flags:[],aiCars:[],props:[],fountain:null,windsock:null,traffic:[],ships:[],waves:[],gulls:[],crane:null,lighthouseBeam:null,seaTex:null};
const sidewalkRects=[];
function road(x,z,w,d,ry){
  plane(world,w,d,MAT.asphalt,x,.02,z,ry);
  const horiz=w>d,len=Math.max(w,d),thick=horiz?d:w,SW=3.4;
  const curbMat=M(0xd6d3cd,{roughness:.9}),jointMat=M(0x8f8a80);
  // Bürgersteig (erhöht) + Bordstein auf BEIDEN Seiten jeder Straße
  [-1,1].forEach(side=>{
    const off=side*(thick/2+SW/2),curbOff=side*(thick/2+.22);
    if(horiz){
      box(world,len,.15,SW,MAT.concrete,x,.075,z+off);
      box(world,len,.24,.45,curbMat,x,.12,z+curbOff);
      sidewalkRects.push({x1:x-len/2,x2:x+len/2,z1:z+off-SW/2,z2:z+off+SW/2});
      for(let j=-len/2+6;j<len/2-2;j+=12)plane(world,.2,SW,jointMat,x+j,.155,z+off);
    }else{
      box(world,SW,.15,len,MAT.concrete,x+off,.075,z);
      box(world,.45,.24,len,curbMat,x+curbOff,.12,z);
      sidewalkRects.push({x1:x+off-SW/2,x2:x+off+SW/2,z1:z-len/2,z2:z+len/2});
      for(let j=-len/2+6;j<len/2-2;j+=12)plane(world,SW,.2,jointMat,x+off,.155,z+j);
    }
  });
  for(let s=-len/2+4;s<len/2-2;s+=8){
    if(horiz)plane(world,3.4,.28,MAT.white,x+s,.045,z);
    else plane(world,.28,3.4,MAT.white,x,.045,z+s);
  }
  if(horiz){plane(world,w,.22,MAT.white,x,.04,z-d/2+.5);plane(world,w,.22,MAT.white,x,.04,z+d/2-.5);}
  else{plane(world,.22,d,MAT.white,x-w/2+.5,.04,z);plane(world,.22,d,MAT.white,x+w/2-.5,.04,z);}
}
function sidewalk(x,z,w,d){box(world,w,.13,d,MAT.concrete,x,.065,z);
  sidewalkRects.push({x1:x-w/2,x2:x+w/2,z1:z-d/2,z2:z+d/2});}
// Straßennetz Stadt + Verbindung Flughafen
[-120,-60,0,60,120].forEach(z=>road(0,z,300,13));
[-120,-60,0,60,120].forEach(x=>road(x,0,13,300));
road(205,60,190,14);              // Stadt -> Flughafen
road(300,20,14,110);
road(0,164,14,96);                // Stadt -> Seehafen
road(0,190,350,13);               // Hafenstraße
road(-172,-60,64,13);             // Stadt -> Gefängnis (Westen)
sidewalk(0,0,54,54);
// Zebrastreifen an den Haupt-Kreuzungen
[-60,0,60].forEach(cx=>[-60,0,60].forEach(cz=>{
  for(let i=-4;i<=4;i+=2){
    plane(world,1.1,3.6,MAT.white,cx+i,.05,cz-9.5);
    plane(world,1.1,3.6,MAT.white,cx+i,.05,cz+9.5);
    plane(world,3.6,1.1,MAT.white,cx-9.5,.05,cz+i);
    plane(world,3.6,1.1,MAT.white,cx+9.5,.05,cz+i);
  }
}));
const LEAF_MATS=[MAT.leaf,MAT.leaf2,M(0x4c8a3d,{roughness:1}),M(0x679f4a,{roughness:1})];
function tree(x,z,s){
  s=s||1;const g=new THREE.Group();g.position.set(x,0,z);world.add(g);
  cyl(g,.2*s,.36*s,2.8*s,MAT.trunk,0,1.4*s,0,9);
  [[-.65,3.1,.25,.7],[.7,3.25,-.2,-.65],[.1,3.5,.65,.25]].forEach(b=>{
    const br=cyl(g,.07*s,.13*s,1.7*s,MAT.trunk,b[0]*s,b[1]*s,b[2]*s,7);
    br.rotation.z=b[3];br.rotation.x=b[2]*.8;});
  const lm=()=>LEAF_MATS[Math.floor(Math.random()*LEAF_MATS.length)];
  sph(g,1.75*s,lm(),0,4.05*s,0,1,.92,1);
  sph(g,1.3*s,lm(),-1.05*s,3.35*s,.45*s);sph(g,1.2*s,lm(),1.05*s,3.45*s,-.35*s);
  sph(g,.95*s,lm(),.35*s,4.85*s,.3*s);sph(g,.85*s,lm(),-.55*s,3.1*s,-.75*s);
  collide(x,z,.8,.8);return g;
}
function lamp(x,z){
  const g=new THREE.Group();g.position.set(x,0,z);world.add(g);
  cyl(g,.09,.12,5.2,MAT.dark,0,2.6,0,8);
  sph(g,.32,MAT.warmWindow,0,5.35,0);
  const l=new THREE.PointLight(0xffd9a0,.0,18);l.position.set(0,5.3,0);g.add(l);
}
function bench(x,z,ry){
  const g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=ry||0;world.add(g);
  box(g,2.2,.14,.62,MAT.wood,0,.55,0);box(g,2.2,.7,.12,MAT.wood,0,.95,-.3);
  box(g,.14,.55,.55,MAT.dark,-.95,.28,0);box(g,.14,.55,.55,MAT.dark,.95,.28,0);
}
for(let i=0;i<70;i++){
  const x=rand(-190,190),z=rand(-190,190);
  if(Math.abs(x%60)<10||Math.abs(z%60)<10)continue;
  if(Math.hypot(x,z)<38)continue;
  if(z>168||(x>102&&x<162&&z>62&&z<138))continue;
  if(x>-114&&x<-66&&z>70&&z<110)continue;               // Tennisplatz frei halten
  tree(x,z,rand(.8,1.5));
}
for(let x=-150;x<=150;x+=30){lamp(x+8,8);lamp(x-8,-8);lamp(8,x+8);lamp(-8,x-8);}
for(let i=0;i<26;i++){
  const g=new THREE.Group(),x=rand(-420,620),z=rand(-420,420);
  g.position.set(x,rand(85,135),z);
  const cm=M(0xffffff,{roughness:1,transparent:true,opacity:.88});
  sph(g,rand(7,13),cm,0,0,0,1.5,.42,1);sph(g,rand(5,9),cm,8,1,2,1.4,.4,1);
  sph(g,rand(5,8),cm,-8,.5,-2,1.3,.38,1);
  g.traverse(o=>{o.castShadow=false;});world.add(g);animated.clouds.push(g);
}
// ferne Berge + Fluss
for(let i=0;i<12;i++){
  const a=i/12*Math.PI*2,x=120+Math.cos(a)*560,z=Math.sin(a)*560;
  cone(world,rand(90,150),rand(70,130),M(0x6f8f7a,{roughness:1}),x,28,z,7);
}
plane(world,900,34,MAT.water,80,.01,-245,.08);

/* ---------- Häuser / Stadtgebäude ---------- */
const houseColors=[0xf2d8b3,0xe8b4a0,0xcfe0ef,0xf6ead2,0xd9e6c8,0xecc9d8,0xf0c987,0xd7d3ea];
function windowsOn(g,w,h,d,floors,cols,frontZ){
  for(let f=0;f<floors;f++)for(let c=0;c<cols;c++){
    const x=cols===1?0:-w/2+ (c+.5)*(w/cols);
    const y=2.1+f*3;
    if(y>h-1)continue;
    const mat=Math.random()<.28?MAT.warmWindow:MAT.window;
    box(g,1.48,1.78,.07,M(0x334155,{roughness:.6}),x,y,frontZ-Math.sign(frontZ)*.035);
    box(g,1.25,1.55,.1,mat,x,y,frontZ);
    box(g,1.45,.12,.16,MAT.white,x,y-.86,frontZ);
    box(g,.08,1.55,.12,MAT.white,x,y,frontZ+.02);
  }
}
function building(x,z,w,d,h,color,ry,opts){
  opts=opts||{};
  const BS=opts.scale||1.35;w*=BS;d*=BS;h*=(opts.hScale||1.3); // alle Häuser größer
  const g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=ry||0;world.add(g);
  const wall=opts.brick?MAT.brick:M(color,{map:TEX.plaster});
  box(g,w,h,d,wall,0,h/2,0);
  box(g,w+.5,.7,d+.5,M(0x8a7a68),0,.35,0);
  if(opts.flat){
    box(g,w+.7,.55,d+.7,M(0x4b5563),0,h+.27,0);
    box(g,w*.35,1.4,d*.35,M(0x9ca3af),-w*.2,h+1.1,0);
  }else{
    gableRoof(g,w+1.2,d+1.2,opts.roofH||Math.min(5,w*.34),opts.roofMat||MAT.roof,0,h,0);
    box(g,.8,2,.8,MAT.brick,w*.28,h+2.2,0);
  }
  const floors=Math.max(1,Math.floor(h/3)),cols=Math.max(2,Math.floor(w/3.4));
  windowsOn(g,w,h,d,floors,cols,d/2+.06);
  windowsOn(g,w,h,d,floors,cols,-d/2-.06);
  // Tür + Vordach + Stufe
  box(g,1.5,2.6,.16,M(0x5b3a24,{map:TEX.wood}),0,1.3,d/2+.1);
  sph(g,.09,MAT.gold,.5,1.3,d/2+.24);
  box(g,2.6,.18,1.4,M(0x374151),0,2.95,d/2+.65);
  box(g,2.4,.24,1.2,MAT.concrete,0,.12,d/2+.75);
  if(opts.shop){
    box(g,w*.82,2.5,.18,MAT.glass,0,1.55,d/2+.12);
    const awn=box(g,w*.9,.16,2.2,M(opts.shopColor||0xdc2626),0,3.15,d/2+1);
    awn.rotation.x=.28;
    sign(g,opts.shop,w*.72,1.15,0,4.15,d/2+.16,0,opts.signBg||'#12355b','#ffffff');
  }
  /* Realismus-Details: Dachkante, Regenrinnen/Fallrohre, Klima-Geraete,
     Balkone bei hohen Haeusern, Fensterlaeden unten, Eingangs-Lampe */
  box(g,w+.85,.34,d+.85,M(0xe7e5e4,{roughness:.7}),0,h-.12,0);
  [-1,1].forEach(sx=>{cyl(g,.09,.09,h-.4,M(0x9ca3af,{metalness:.5,roughness:.45}),
    sx*(w/2-.25),(h-.4)/2,d/2+.22,8);});
  if(opts.flat&&h>15)for(let f=1;f<floors;f++){
    const y=1.15+f*3;if(y>h-1.4)continue;
    box(g,w*.72,.2,1.5,MAT.concrete,0,y,d/2+.8);
    box(g,w*.72,.75,.09,M(0x475569,{metalness:.55,roughness:.4}),0,y+.55,d/2+1.52);
    [-1,1].forEach(sx=>box(g,.09,.75,1.5,M(0x475569,{metalness:.55,roughness:.4}),
      sx*w*.36,y+.55,d/2+.8));
  }
  for(let i=0;i<3;i++){const ax=rand(-w/2+2,w/2-2),ay=rand(3.4,Math.max(4,h-2));
    box(g,1.05,.8,.42,M(0xd6d3d1,{roughness:.55,metalness:.25}),ax,ay,d/2+.3);
    cyl(g,.26,.26,.08,M(0x78716c),ax,ay,d/2+.53,14).rotation.x=Math.PI/2;}
  [-1.35,1.35].forEach(x=>box(g,.62,1.7,.09,M(opts.shopColor||0x166534,{roughness:.75}),
    x*1.9,2.1,d/2+.1));
  sph(g,.17,MAT.warmWindow,1.25,3.15,d/2+.34);
  box(g,2.9,.14,1.7,MAT.concrete,0,.32,d/2+1.05);
  // Collider grob achsenparallel (Gebäude stehen achsenparallel)
  if(Math.abs(Math.sin(ry||0))>.5)collide(x,z,d,w);else collide(x,z,w,d);
  return g;
}
// Häuserblocks, Lücken für Marktplatz/Palast/Haus/Garage
const shops=['BAKERY','CAFÉ','BOOKS','MARKET','PIZZA','TOYS','FLOWERS','HOTEL'];
let shopI=0;
for(const bx of[-150,-90,-30,30,90,150])for(const bz of[-150,-90,-30,30,90,150]){
  if(Math.abs(bx)<45&&Math.abs(bz)<45)continue;          // Marktplatz
  if(bz===-150&&Math.abs(bx)<=90)continue;               // Palast
  if(bx===90&&bz===90)continue;                          // mein Haus
  if(bx===150&&bz===90)continue;                         // Garage direkt neben Haus
  if(bx===-90&&bz===90)continue;                         // Tennisplatz (Stadt)
  const tall=Math.random()<.3;
  const h=tall?rand(17,30):rand(7,13);
  const isShop=Math.abs(bx)<=90&&Math.abs(bz)<=90&&Math.random()<.55;
  building(bx+rand(-3,3),bz+rand(-3,3),rand(17,24),rand(15,21),h,
    houseColors[Math.floor(rand(0,houseColors.length))],bz>0?Math.PI:0,
    {flat:tall,brick:Math.random()<.25,shop:isShop?shops[shopI++%shops.length]:null,
     shopColor:[0xdc2626,0x2563eb,0x16a34a,0xf59e0b][shopI%4]});
  tree(bx+19,bz+17,rand(.9,1.6));
}


/* ---------- Mehrere Städte + Karte + Haus in jeder Stadt ----------
   Hauptstadt (bestehende Welt) + Bergstadt, Sonnenstadt, Hafenstadt.
   Jede Stadt: Straßennetz, Marktplatz, Häuser/Geschäfte, Park und ein
   begehbares Haus für slingshot_bwai (goldenes Dach, Namensschild).
   Auf der Minimap klicken (oder Taste M) = große Karte, Stadt oder
   🏠-Haus anklicken = dorthin reisen. Multiplayer bleibt gleich:
   alle Städte sind in derselben Welt, man sieht sich überall. */
const CITIES=[
 {id:'hauptstadt',name:'Hauptstadt',icon:'🌆',x:0,z:0,color:'#fbbf24',
  houseX:86,houseZ:90,spawnX:0,spawnZ:17,houseSpawnX:86,houseSpawnZ:118},
 {id:'bergstadt',name:'Bergstadt',icon:'⛰️',x:-560,z:-430,color:'#38bdf8',
  houseX:-500,houseZ:-370,spawnX:-560,spawnZ:-404,houseSpawnX:-500,houseSpawnZ:-348},
 {id:'sonnenstadt',name:'Sonnenstadt',icon:'☀️',x:640,z:-430,color:'#fb923c',
  houseX:700,houseZ:-370,spawnX:640,spawnZ:-404,houseSpawnX:700,houseSpawnZ:-348},
 {id:'hafenstadt',name:'Hafenstadt',icon:'🚢',x:660,z:360,color:'#2dd4bf',
  houseX:720,houseZ:420,spawnX:660,spawnZ:386,houseSpawnX:720,houseSpawnZ:442}
];
window.__vrCities=CITIES;
/* Autobahnen zwischen den Städten (man kann auch hinfahren/fliegen) */
road(40,-430,1240,14);            // Bergstadt <-> Sonnenstadt (Norden)
road(-180,-275,14,324);           // Hauptstadt -> Nord-Autobahn
road(760,-35,14,804);             // Sonnenstadt -> Hafenstadt (Osten)
road(468,190,584,13);             // Seehafen-Straße -> Osten/Hafenstadt
for(let x=-640;x<=720;x+=95){if(Math.abs(x%60)>14)tree(x,-452,1.2);}
for(let z=-360;z<=300;z+=95)tree(782,z,1.2);

/* Begehbares slingshot_bwai-Haus (Tür offen, innen eingerichtet) */
function slingshotHouse(city){
  const hx=city.houseX,hz=city.houseZ;
  const g=new THREE.Group();g.position.set(hx,0,hz);world.add(g);
  const wall=M(0xfdf6e3,{map:TEX.plaster}),trim=M(0xb45309,{roughness:.5,metalness:.35});
  plane(g,27,21,MAT.wood,0,.07,0);                       // Holzboden
  plane(g,10,7,M(0x7c3aed,{roughness:1}),-4,.12,1);     // Teppich
  box(g,26,7.4,.7,wall,0,3.7,-10);                      // Rückwand
  box(g,.7,7.4,20,wall,-13,3.7,0);box(g,.7,7.4,20,wall,13,3.7,0);
  box(g,11.3,7.4,.7,wall,-7.35,3.7,10);                 // Front links/rechts
  box(g,11.3,7.4,.7,wall,7.35,3.7,10);                  // (Türöffnung Mitte)
  box(g,3.4,3.8,.7,wall,0,5.5,10);                      // Sturz über der Tür
  box(g,27,.6,21,trim,0,7.55,0);
  gableRoof(g,28.5,22.5,5.6,M(0xd97706,{map:TEX.roof,roughness:.7}),0,7.8,0);
  box(g,1,2.4,1,MAT.brick,8,11.6,0);                    // Schornstein
  // Fenster (warm leuchtend) + Goldrahmen
  [[-8,2.6],[8,2.6],[-8,5.6],[8,5.6],[0,5.6]].forEach(p=>{
    box(g,2,1.8,.16,MAT.warmWindow,p[0],p[1],10.42);
    box(g,2.25,.16,.2,trim,p[0],p[1]+.98,10.42);});
  [-6,6].forEach(z=>{box(g,.16,1.8,2,MAT.warmWindow,-13.42,3.4,z);
    box(g,.16,1.8,2,MAT.warmWindow,13.42,3.4,z);});
  // Offene Haustür + Veranda + Weg zur Straße
  const door=box(g,3.2,3.5,.18,M(0x92400e,{map:TEX.wood}),-2.6,1.75,8.6);door.rotation.y=.9;
  sph(g,.13,MAT.gold,-1.5,1.75,9.35);
  box(g,7,.35,3.4,MAT.concrete,0,.17,11.8);
  [-3.2,3.2].forEach(x=>cyl(g,.16,.16,3.6,trim,x,1.8,13.2,10));
  box(g,7.6,.3,3.8,trim,0,3.75,11.9);
  plane(g,4.4,13,MAT.cobble,0,.09,18.5);
  sign(g,'👑 slingshot_bwai',17,2.5,0,6.7,10.55,0,'#713f12','#fde68a');
  sign(g,'🏠 '+city.name,10,1.7,0,4.35,10.55,0,'#12355b','#ffffff');
  // Innen: Sofa, TV, Bett, Tisch, Küche, Pflanze, Lampe
  box(g,6.4,1.1,2.4,M(0x2563eb),-6,.75,-6.5);box(g,6.4,1.9,.7,M(0x1d4ed8),-6,1.5,-7.7);
  box(g,7,3.4,.3,MAT.black,-6,2.6,-9.4);
  box(g,6.4,2.9,.12,M(0x38bdf8,{emissive:0x0284c7,emissiveIntensity:.8}),-6,2.6,-9.2);
  box(g,4.6,.9,6.4,MAT.wood,8.6,.55,-5.5);
  const bl=box(g,4.2,.45,5.6,M(0xffffff,{map:TEX.blanket}),8.6,1.15,-5.2);
  box(g,3.4,.5,1.4,MAT.white,8.6,1.25,-8.1);
  cyl(g,1.7,1.7,.22,MAT.wood,2,1.15,3.5,20);cyl(g,.18,.24,1.1,MAT.trunk,2,.55,3.5,10);
  [[-.2,6.2],[4.2,6.2],[2,.9]].forEach(p=>{box(g,1.1,.16,1.1,MAT.wood,p[0],.75,p[1]);
    box(g,1.1,1.3,.14,MAT.wood,p[0],1.45,p[1]+.5);});
  box(g,9,1.5,1.8,M(0xe5e7eb),7.5,.85,8.6);box(g,9,.18,2,M(0x374151),7.5,1.68,8.6);
  box(g,2.2,3.6,1.8,M(0xcbd5e1,{metalness:.4,roughness:.35}),11.4,1.8,8.4);
  cyl(g,.55,.7,1,M(0xb45309),-11,.5,7.5,12);sph(g,1.15,MAT.leaf2,-11,2,7.5);
  cyl(g,.09,.09,3.2,MAT.dark,-11.5,1.6,-8,8);sph(g,.5,MAT.warmWindow,-11.5,3.45,-8);
  // Garten: Zaun, Blumen, Baum, Briefkasten
  [-11,-7.5,7.5,11].forEach(x=>box(g,3.2,1,.16,MAT.white,x,.55,16));
  for(let i=0;i<14;i++)sph(g,.24,M([0xec4899,0xfacc15,0xdc2626,0xa855f7][i%4]),
    rand(-11,11),.35,rand(12.5,15));
  tree(hx-18,hz+13,1.35);tree(hx+18,hz-12,1.15);
  box(g,1.1,.8,.7,MAT.gold,3.4,1.25,15.6);cyl(g,.09,.09,1.1,MAT.dark,3.4,.55,15.6,8);
  // Kollisionen: Wände mit Türlücke in der Mitte (Südseite)
  collide(hx,hz-10,26.6,1);collide(hx-13,hz,1,20.6);collide(hx+13,hz,1,20.6);
  collide(hx-7.35,hz+10,11.6,1);collide(hx+7.35,hz+10,11.6,1);
  return g;
}
function buildCity(city,theme){
  const cx=city.x,cz=city.z;
  [-90,-30,30,90].forEach(o=>{road(cx,cz+o,228,13);road(cx+o,cz,13,228);});
  // Marktplatz in der Mitte: Brunnen, Stände, Schild, Bänke
  const disc=new THREE.Mesh(new THREE.CircleGeometry(24,44),MAT.cobble);
  disc.rotation.x=-Math.PI/2;disc.position.set(cx,.06,cz);disc.receiveShadow=true;world.add(disc);
  cyl(world,4.6,5,1.1,MAT.concrete,cx,.55,cz,32);
  cyl(world,4.1,4.1,.18,MAT.water,cx,1.08,cz,32);
  cyl(world,.45,.65,3.2,MAT.concrete,cx,2.2,cz,14);
  sph(world,.55,MAT.gold,cx,4.3,cz);collide(cx,cz,10,10);
  const stallCols=theme.stalls;
  for(let i=0;i<8;i++){
    const a=i/8*Math.PI*2+.4,x=cx+Math.cos(a)*16.5,z=cz+Math.sin(a)*16.5;
    const s=new THREE.Group();s.position.set(x,0,z);s.rotation.y=-a+Math.PI/2;world.add(s);
    box(s,4.2,1,2,MAT.wood,0,.7,0);
    [[-1.9,-.85],[1.9,-.85],[-1.9,.85],[1.9,.85]].forEach(p=>cyl(s,.07,.07,2.7,MAT.trunk,p[0],1.35,p[1],8));
    for(let k=0;k<6;k++)box(s,.78,.12,2.9,M(k%2?0xffffff:stallCols[i%stallCols.length]),-1.95+k*.78,2.85,0);
    for(let k=0;k<7;k++)sph(s,rand(.22,.34),M([0xf97316,0xdc2626,0xfacc15,0x65a30d][k%4]),rand(-1.7,1.7),1.35,rand(-.6,.6));
  }
  bench(cx-11,cz+11,.7);bench(cx+11,cz+11,-.7);bench(cx-11,cz-11,2.4);bench(cx+11,cz-11,-2.4);
  // Großes Stadtschild am Südeingang + am Marktplatz
  [-9,9].forEach(x=>cyl(world,.35,.45,8.5,MAT.dark,cx+x,4.25,cz+112,10));
  sign(world,city.icon+' '+city.name,19,3,cx,8.2,cz+112,0,theme.signBg,'#ffffff');
  sign(world,city.icon+' '+city.name,13,2.2,cx,6.4,cz+25.5,0,theme.signBg,'#ffffff');
  [-6.5,6.5].forEach(x=>cyl(world,.22,.3,6.4,MAT.dark,cx+x,3.2,cz+25.5,8));
  // Häuserblocks (Mitte=Platz, Südost=slingshot-Haus, Südwest=Park)
  let bi=0;
  for(const bx of[-60,0,60])for(const bz of[-60,0,60]){
    if(bx===0&&bz===0)continue;
    if(bx===60&&bz===60){slingshotHouse(city);continue;}
    if(bx===-60&&bz===60){ // Park mit Teich
      plane(world,44,44,M(0x4c9440,{roughness:1}),cx+bx,.05,cz+bz);
      const pond=new THREE.Mesh(new THREE.CircleGeometry(9,28),MAT.water);
      pond.rotation.x=-Math.PI/2;pond.position.set(cx+bx-6,.09,cz+bz+4);world.add(pond);
      tree(cx+bx-16,cz+bz-14,1.5);tree(cx+bx+15,cz+bz-12,1.3);tree(cx+bx+13,cz+bz+15,1.45);
      bench(cx+bx+4,cz+bz+8,0);bench(cx+bx-14,cz+bz+13,.6);
      sign(world,'🌳 Park',8,1.6,cx+bx,3.4,cz+bz+22,0,'#14532d','#ffffff');
      continue;
    }
    bi++;
    const tall=bi%3===0;
    building(cx+bx,cz+bz,17+(bi%3)*2.4,15+(bi%2)*3,tall?19+bi:8+(bi%4)*1.6,
      theme.colors[bi%theme.colors.length],bz>0?Math.PI:0,
      {flat:tall,brick:bi%4===1,roofMat:M(theme.roof,{map:TEX.roof,roughness:.9}),
       shop:theme.shops[bi%theme.shops.length],
       shopColor:stallCols[bi%stallCols.length],signBg:theme.signBg});
    tree(cx+bx+19,cz+bz+17,1.15);
  }
  for(let o=-90;o<=90;o+=45){lamp(cx+o+8,cz+38);lamp(cx+o-8,cz-38);lamp(cx+38,cz+o+8);lamp(cx-38,cz+o-8);}
  tree(cx-104,cz-104,1.5);tree(cx+104,cz-104,1.4);tree(cx-104,cz+104,1.4);
}
buildCity(CITIES[1],{roof:0x475569,signBg:'#0c4a6e',
  colors:[0xdbeafe,0xe2e8f0,0xfde68a,0xc7d2fe,0xfecaca],
  shops:['BERG BÄCKEREI','SKI SHOP','CAFÉ ALPIN','HOTEL GIPFEL','BUCHLADEN'],
  stalls:[0x0284c7,0xdc2626,0x16a34a,0xf59e0b]});
buildCity(CITIES[2],{roof:0xb45309,signBg:'#7c2d12',
  colors:[0xfde68a,0xfed7aa,0xfef3c7,0xfbcfe8,0xd9f99d],
  shops:['SONNEN CAFÉ','EISDIELEN','PIZZA SOL','BLUMEN','HOTEL SONNE'],
  stalls:[0xf59e0b,0xec4899,0xdc2626,0x16a34a]});
buildCity(CITIES[3],{roof:0x0f766e,signBg:'#134e4a',
  colors:[0xccfbf1,0xe0f2fe,0xfef9c3,0xffffff,0xfde68a],
  shops:['FISCHMARKT','BOOT SHOP','CAFÉ HAFEN','HOTEL MEER','SEGEL LADEN'],
  stalls:[0x0d9488,0x2563eb,0xf59e0b,0xdc2626]});


/* ---------- Marktplatz (Hauptstadt) ---------- */
(function market(){
  const g=new THREE.Group();world.add(g);
  const disc=new THREE.Mesh(new THREE.CircleGeometry(27,48),MAT.cobble);
  disc.rotation.x=-Math.PI/2;disc.position.y=.06;disc.receiveShadow=true;g.add(disc);
  // Brunnen
  cyl(g,5.4,5.8,1.1,MAT.concrete,0,.55,0,36);
  const water=cyl(g,4.9,4.9,.18,MAT.water,0,1.08,0,36);
  cyl(g,.55,.8,3.6,MAT.concrete,0,2.4,0,16);
  cyl(g,2.1,1.5,.45,MAT.concrete,0,4.15,0,28);
  sph(g,.65,MAT.gold,0,5.15,0);
  const drops=new THREE.Group();g.add(drops);
  for(let i=0;i<70;i++){
    const a=rand(0,Math.PI*2),r=rand(.5,3.8);
    sph(drops,rand(.05,.13),MAT.water,Math.cos(a)*r,rand(1.4,4.4),Math.sin(a)*r);
  }
  animated.fountain={water,drops};
  collide(0,0,11.5,11.5);
  // Marktstände
  const stallCols=[0xdc2626,0x2563eb,0x16a34a,0xf59e0b,0x9333ea,0xec4899];
  for(let i=0;i<10;i++){
    const a=i/10*Math.PI*2+0.3,x=Math.cos(a)*19,z=Math.sin(a)*19;
    const s=new THREE.Group();s.position.set(x,0,z);s.rotation.y=-a+Math.PI/2;g.add(s);
    box(s,4.6,1.05,2.1,MAT.wood,0,.75,0);
    [[-2.1,-.9],[2.1,-.9],[-2.1,.9],[2.1,.9]].forEach(p=>cyl(s,.07,.07,2.9,MAT.trunk,p[0],1.45,p[1],8));
    for(let k=0;k<6;k++){
      const stripe=box(s,.86,.12,3.1,M(k%2?0xffffff:stallCols[i%6]),-2.15+k*.86,3.05,0);
      stripe.rotation.z=.1;
    }
    for(let k=0;k<9;k++)sph(s,rand(.24,.38),M([0xf97316,0xdc2626,0xfacc15,0x65a30d][k%4]),
      rand(-1.9,1.9),1.45,rand(-.65,.65));
    box(s,.9,.7,.9,MAT.wood,-2.8,.35,.5);box(s,.9,.7,.9,MAT.wood,2.8,.35,-.4);
    collide(x,z,5,3);
  }
  // Rathaus mit Uhrturm (Nordseite Platz)
  const rh=building(0,-42,34,16,15,0xf0dfc2,0,{brick:false,roofH:6});
  const tower=new THREE.Group();tower.position.set(0,0,-33.5);world.add(tower);
  box(tower,6,27,6,MAT.brick,0,13.5,4);
  cone(tower,5,7,M(0x31556e),0,30.5,4,4).rotation.y=Math.PI/4;
  const clock=cyl(tower,2.05,2.05,.25,MAT.white,0,22.5,7.15,32);clock.rotation.x=Math.PI/2;
  box(tower,.18,1.55,.12,MAT.black,0,23,7.32);
  const hand=box(tower,1.25,.16,.12,MAT.black,.5,22.5,7.32);hand.rotation.z=-.7;
  sign(rh,'RATHAUS',12,1.8,0,12,10.95,0,'#12355b','#ffffff');
  for(let i=0;i<8;i++){const a=i/8*Math.PI*2+.2;bench(Math.cos(a)*13.5,Math.sin(a)*13.5,-a-Math.PI/2);lamp(Math.cos(a)*24,Math.sin(a)*24);}
  // Fahnen
  for(let i=-1;i<=1;i++){
    cyl(g,.07,.07,11,MAT.chrome,i*9,5.5,-25,8);
    const flag=box(g,3.2,1.8,.06,M([0x2563eb,0xf59e0b,0xdc2626][i+1]),i*9+1.65,9.9,-25);
    animated.flags.push(flag);
  }
})();

/* ---------- Palast (innen begehbar: Thronsaal, Bankett, Bibliothek, Schatzkammer) ---------- */
(function palace(){
  const g=new THREE.Group();g.position.set(0,0,-150);world.add(g);
  plane(g,150,58,MAT.concrete,0,.045,12);
  plane(g,16,58,MAT.cobble,0,.07,18);
  const wall=M(0xf3e6cf,{map:TEX.plaster}),wall2=M(0xeeddc0,{map:TEX.plaster});
  const inner=M(0xfdf3dd),innerGold=M(0xf7e3b0);
  // Böden innen (Marmor) Hauptbau + Flügel
  box(g,76,.3,24,MAT.marble,0,.15,0);
  [-52,52].forEach(x=>box(g,28,.3,20,MAT.marble,x,.15,2));
  // Hauptbau als Hülle: Rückwand, Seitenwände (Tür zu den Flügeln), Front mit großer Türlücke
  box(g,76,20,.7,wall,0,10,-12);                       // hinten
  [-38,38].forEach(x=>{                                // Seiten mit Durchgang z=-2..3
    box(g,.7,20,10,wall,x,10,-7);box(g,.7,20,9,wall,x,10,7.5);
    box(g,.7,13,5,wall,x,13.5,.5);                    // Sturz über Durchgang
  });
  box(g,34.5,20,.7,wall,-20.75,10,12);                // Front links
  box(g,34.5,20,.7,wall,20.75,10,12);                 // Front rechts
  box(g,7,11,.7,wall,0,14.5,12);                      // Sturz über Haupttür (9 hoch)
  box(g,80,1.6,27,MAT.white,0,20.6,0);
  gableRoof(g,79,27,7,M(0x496a7d),0,21.3,0);
  // Flügel als Hülle (links Bibliothek, rechts Schatzkammer/Königszimmer)
  [-52,52].forEach(cx=>{
    box(g,28,14,.7,wall2,cx,7,-8);                    // hinten
    box(g,28,14,.7,wall2,cx,7,12);                    // vorne
    const outer=cx<0?cx-14:cx+14,innerX=cx<0?cx+14:cx-14;
    box(g,.7,14,20,wall2,outer,7,2);                  // Außenwand
    box(g,.7,14,6,wall2,innerX,7,-5);                 // Innenwand zum Hauptbau, Tür z=-2..3 (wie Hauptbau)
    box(g,.7,14,9,wall2,innerX,7,7.5);
    box(g,.7,8,5,wall2,innerX,10,.5);
    gableRoof(g,30,22,5,M(0x496a7d),cx,14,2);
    // Fenster vorne/hinten Flügel
    for(let i=0;i<4;i++){box(g,2.2,3.2,.18,MAT.warmWindow,cx-9+i*6,5,12.4);
      box(g,2.2,3.2,.18,MAT.window,cx-9+i*6,5,-8.4);}
  });
  // Innenwände Hauptbau: Thronsaal Mitte, Bankett links, Königszimmer rechts
  [-14,14].forEach(x=>{
    box(g,.5,12,10,inner,x,6,-7);box(g,.5,12,9,inner,x,6,7.5);
    box(g,.5,5,5,inner,x,9.5,.5);                     // Sturz über Raumtür (7 hoch)
    sign(g,x<0?'🍽️ BANKETT':'👑 KÖNIGSZIMMER',7.5,1.25,x+(x<0?.45:-.45),8.1,.5,x<0?Math.PI/2:-Math.PI/2,'#6d4c12','#fff7d6');
  });
  // Säulenfront, Treppe, Balkon
  for(let i=0;i<11;i++){
    const x=-35+i*7;
    cyl(g,.85,1,17,MAT.white,x,9.5,14.5,18);
    box(g,2.2,.8,2.2,MAT.white,x,18.4,14.5);
    box(g,2.2,.8,2.2,MAT.white,x,.7,14.5);
  }
  box(g,78,1.5,4,MAT.white,0,19.2,14.5);
  for(let i=0;i<4;i++)box(g,26-i*3,.22,2.4,MAT.marble,0,.11+i*.1,20.5-i*1.9); // flache Eingangsstufen zur offenen Tür
  // Große Haupttür OFFEN (zwei Flügel nach innen geklappt) + Schild
  const doorL=box(g,3.4,9,.35,M(0x4a2f1d,{map:TEX.wood}),-4.6,4.5,10.4);doorL.rotation.y=.85;
  const doorR=box(g,3.4,9,.35,M(0x4a2f1d,{map:TEX.wood}),4.6,4.5,10.4);doorR.rotation.y=-.85;
  sph(g,.22,MAT.gold,-3.2,4.5,11.2);sph(g,.22,MAT.gold,3.2,4.5,11.2);
  sign(g,'🚪 PALAST – REINGEHEN!',13,1.7,0,10.6,12.6,0,'#6d4c12','#fff7d6');
  for(let f=0;f<3;f++)for(let i=0;i<10;i++){
    if(f===0&&i>=4&&i<=5)continue;
    box(g,2.4,3.6,.18,f===1?MAT.warmWindow:MAT.window,-32+i*7.1,4.5+f*5.6,12.45);
    const arch=cyl(g,1.2,1.2,.18,MAT.white,-32+i*7.1,6.35+f*5.6,12.45,20);arch.rotation.x=Math.PI/2;
  }
  // Kuppel + Goldspitze
  cyl(g,9,10,5,MAT.white,0,25,0,28);
  sph(g,9,M(0x3d6e8c,{roughness:.35,metalness:.35}),0,27,0,1,.82,1);
  cone(g,1.2,6,MAT.gold,0,37,0,14);sph(g,.75,MAT.gold,0,40.3,0);

  /* ----- Innen: Thronsaal ----- */
  plane(g,7,23,M(0x991b1b,{roughness:1}),0,.34,.5);                 // roter Teppich
  plane(g,5.6,23,M(0xb91c1c,{roughness:1}),0,.36,.5);
  for(let i=0;i<3;i++)box(g,14-i*2.4,.55,3.2-i*.7,MAT.marble,0,.55+i*.5,-8.6+i*.35); // Thron-Podest
  const throne=new THREE.Group();throne.position.set(0,1.65,-9.4);g.add(throne);
  box(throne,3.4,.8,2.6,MAT.gold,0,.4,0);
  box(throne,2.7,.55,2,M(0x991b1b),0,1,.1);
  box(throne,3.4,6.4,.55,MAT.gold,0,3.6,-1.05);
  box(throne,2.5,5.2,.3,M(0xb91c1c),0,3.4,-.72);
  [-1.85,1.85].forEach(x=>{box(throne,.55,1.5,2.4,MAT.gold,x,1.25,0);sph(throne,.42,MAT.gold,x,2.25,1.05);});
  cone(throne,.85,1.6,MAT.gold,0,7.6,-1.05,12);sph(throne,.5,M(0xdc2626,{emissive:0x991b1b,emissiveIntensity:.7}),0,8.65,-1.05);
  sign(g,'👑 THRONSAAL',9,1.6,0,11.5,-11.55,0,'#6d4c12','#fff7d6');
  // Säulen + Fahnen + Bilder im Saal
  [-10,10].forEach(x=>[-7,0,7].forEach(z=>{
    cyl(g,.62,.75,11,MAT.white,x,5.8,z,16);
    box(g,1.7,.6,1.7,MAT.gold,x,11.55,z);box(g,1.7,.6,1.7,MAT.white,x,.6,z);
    collide(x,-150+z,1.6,1.6);
  }));
  [-12.8,12.8].forEach((x,i)=>{
    const flag=box(g,.12,6.5,3,M(i?0x2563eb:0xdc2626),x,7.5,-4);animated.flags.push(flag);
    sign(g,i?'✈️':'♞',3.4,2.6,x+(i?-.35:.35),7,4,i?-Math.PI/2:Math.PI/2,i?'#dbeafe':'#111827',i?'#1d4ed8':'#fbbf24');
  });
  // Kronleuchter
  [-5,3].forEach(z=>{
    cyl(g,.07,.07,4.5,MAT.gold,0,15.5,z,8);
    const ring=new THREE.Mesh(new THREE.TorusGeometry(2.1,.14,10,32),MAT.gold);
    ring.position.set(0,13.2,z);ring.rotation.x=Math.PI/2;g.add(ring);
    for(let i=0;i<10;i++){const a=i/10*Math.PI*2;
      sph(g,.3,MAT.warmWindow,Math.cos(a)*2.1,13.65,z+Math.sin(a)*2.1);}
    const l=new THREE.PointLight(0xffd9a8,.95,42);l.position.set(0,12.6,z);g.add(l);
  });
  // Wachen-Statuen am Teppich
  [-5.2,5.2].forEach(x=>[6,-2].forEach(z=>{
    box(g,1.3,1.1,1.3,MAT.concrete,x,.85,z);
    cyl(g,.42,.58,2.1,M(0x9ca3af,{metalness:.55,roughness:.4}),x,2.45,z,12);
    sph(g,.46,M(0xd7dde5,{metalness:.6,roughness:.35}),x,3.9,z);
    cone(g,.52,.8,MAT.gold,x,4.55,z,12);
    const spear=cyl(g,.05,.05,4.4,MAT.wood,x+.75,2.8,z,8);cone(g,.16,.7,MAT.chrome,x+.75,5.3,z,8);
    collide(x,-150+z,1.5,1.5);
  }));

  /* ----- Innen links: Bankettsaal ----- */
  plane(g,21,20,M(0x7c2d12,{roughness:1}),-26,.33,0);
  box(g,5.2,.35,15,MAT.wood,-26,1.55,0);                            // lange Tafel
  [[-28.2,-6.5],[-23.8,-6.5],[-28.2,6.5],[-23.8,6.5]].forEach(p=>box(g,.35,1.45,.35,MAT.dark,p[0],.85,p[1]));
  box(g,4.4,.1,14.2,M(0xffffff,{roughness:1}),-26,1.78,0);         // Tischdecke
  for(let i=0;i<8;i++){
    const z=-6.3+i*1.8;
    [-29.6,-22.4].forEach(x=>{
      box(g,1.05,.16,1.05,M(0x8a5a3b),x,1.05,z);
      box(g,1.05,1.7,.16,M(0x8a5a3b),x+(x<-26?-.5:.5),1.85,z);
      cyl(g,.34,.26,.12,MAT.white,x+(x<-26?1.55:-1.55),1.9,z,14); // Teller
    });
    if(i%2===0){cyl(g,.09,.13,.85,MAT.gold,-26,2.25,z,10);
      cone(g,.16,.5,M(0xfacc15,{emissive:0xeab308,emissiveIntensity:1.2}),-26,2.95,z,10);}
    sph(g,.3,M([0xf97316,0xdc2626,0xfacc15][i%3]),-26+(i%2?.8:-.8),2.05,z+.7);
  }
  sign(g,'🍽️ BANKETTSAAL',10,1.6,-26,8.5,-11.55,0,'#6d4c12','#fff7d6');
  const bl=new THREE.PointLight(0xffd9a8,.8,36);bl.position.set(-26,9,0);g.add(bl);
  collide(-26,-150,6,16);

  /* ----- Innen rechts: Königszimmer ----- */
  plane(g,21,20,M(0x312e81,{roughness:1}),26,.33,0);
  box(g,6.4,.9,9,MAT.wood,30,.75,-5);
  box(g,6.4,3,.5,MAT.gold,30,2.4,-9.4);
  box(g,5.9,.7,8.4,M(0xffffff,{roughness:1}),30,1.5,-4.9);
  box(g,6,.45,5.6,M(0x7c3aed,{roughness:1}),30,1.95,-3.4);          // lila Decke
  [-1.6,1.6].forEach(dx=>sph(g,.85,MAT.white,30+dx,2.15,-8.2,1.25,.45,.8));
  // Baldachin über dem Königsbett
  [[27.2,-9.2],[32.8,-9.2],[27.2,-.8],[32.8,-.8]].forEach(p=>cyl(g,.13,.13,6.4,MAT.gold,p[0],3.5,p[1],10));
  box(g,6.6,.35,9.4,M(0x7c3aed),30,6.85,-5);
  box(g,5,4.8,1.3,MAT.wood,20,2.7,-10.8);                           // Kleiderschrank
  box(g,4.4,.25,1.8,MAT.wood,20,1.35,6);                            // Schreibtisch
  box(g,2,1.35,.12,MAT.black,20,2.25,6.7);
  sign(g,'👑 KÖNIG',1.7,.8,20,2.25,6.62,Math.PI,'#111827','#fbbf24');
  sign(g,'👑 KÖNIGSZIMMER',10.5,1.6,26,8.5,-11.55,0,'#312e81','#e0e7ff');
  const kl=new THREE.PointLight(0xffe4b5,.8,36);kl.position.set(26,9,0);g.add(kl);
  collide(30,-155,7,9.6);collide(20,-160.8,5.4,1.8);

  /* ----- Flügel links: Bibliothek ----- */
  sign(g,'📚 BIBLIOTHEK',10,1.6,-52,9.5,-7.55,0,'#14532d','#ffffff');
  plane(g,25,17,M(0x14532d,{roughness:1}),-52,.33,2);
  [-62,-57,-47,-42].forEach(x=>{
    box(g,4.2,7.5,.9,MAT.wood,x,4.05,-6.9);
    for(let sh=0;sh<5;sh++)for(let b=0;b<8;b++)
      box(g,.36,rand(.8,1.05),.55,M([0xdc2626,0x2563eb,0x16a34a,0xf59e0b,0x9333ea][b%5]),
        x-1.55+b*.44,1.35+sh*1.42,-6.35);
    collide(x,-156.9,4.5,1.4);
  });
  box(g,7,.3,3.2,MAT.wood,-52,1.45,3);
  [-55,-52,-49].forEach(x=>{box(g,1.1,.16,1.1,M(0x8a5a3b),x,1,5.6);
    box(g,.85,.12,.6,M(0x2563eb),x,1.68,3);});
  const ll=new THREE.PointLight(0xffd9a8,.75,34);ll.position.set(-52,8.5,2);g.add(ll);
  collide(-52,-147,7.6,3.8);

  /* ----- Flügel rechts: Schatzkammer ----- */
  sign(g,'💰 SCHATZKAMMER',11,1.6,52,9.5,-7.55,0,'#713f12','#fef08a');
  plane(g,25,17,M(0x451a03,{roughness:1}),52,.33,2);
  [[44,-3],[52,-4],[60,-3],[47,6],[57,6]].forEach((p,i)=>{
    cone(g,2.5,1.9,M(0xfbbf24,{emissive:0xb45309,emissiveIntensity:.35,metalness:.7,roughness:.3}),p[0],1.2,p[1],20);
    for(let k=0;k<9;k++)cyl(g,.34,.34,.12,MAT.gold,p[0]+rand(-1.7,1.7),.45+rand(0,.9),p[1]+rand(-1.7,1.7),14);
    collide(p[0],-150+p[1],4.6,4.6);
  });
  [[42,8],[62,8]].forEach(p=>{                                       // Schatztruhen
    box(g,3,1.5,2,M(0x6b3f22,{map:TEX.wood}),p[0],1.05,p[1]);
    const lid=cyl(g,1.02,1.02,3,M(0x7c4a26,{map:TEX.wood}),p[0],1.85,p[1],16);
    lid.rotation.z=Math.PI/2;
    box(g,.5,.7,.16,MAT.gold,p[0],1.35,p[1]+1.05);
    sph(g,.34,M(0xdc2626,{emissive:0x991b1b,emissiveIntensity:.8}),p[0]-.8,2.15,p[1]);
    sph(g,.3,M(0x2563eb,{emissive:0x1d4ed8,emissiveIntensity:.8}),p[0]+.7,2.2,p[1]+.3);
    collide(p[0],-150+p[1],3.5,2.6);
  });
  // Krone auf Podest in der Mitte
  cyl(g,1.15,1.4,2.2,MAT.marble,52,1.4,1,20);
  const crown=cyl(g,.95,1.15,.85,MAT.gold,52,3,1,14);
  for(let i=0;i<7;i++){const a=i/7*Math.PI*2;
    cone(g,.2,.75,MAT.gold,52+Math.cos(a)*.95,3.75,1+Math.sin(a)*.95,8);}
  sph(g,.3,M(0xdc2626,{emissive:0x991b1b,emissiveIntensity:1}),52,3.15,2.05);
  const tl=new THREE.PointLight(0xffe9a8,.9,36);tl.position.set(52,8.5,2);g.add(tl);
  collide(52,-149,3,3);

  // Garten, Statuen, Hecken, Springbrunnen klein
  [-24,24].forEach(x=>{
    plane(g,34,30,MAT.grass,x,.08,34);
    for(let i=0;i<8;i++)sph(g,1.15,MAT.leaf,x-14+i*4,1,22,1,.8,1);
    for(let i=0;i<8;i++)sph(g,1.15,MAT.leaf,x-14+i*4,1,46,1,.8,1);
    cyl(g,3.2,3.5,.8,MAT.concrete,x,.4,34,24);
    cyl(g,2.8,2.8,.15,MAT.water,x,.85,34,24);
    cone(g,.8,3.2,MAT.white,x,2.4,34,12);
  });
  [-13,13].forEach(x=>{
    box(g,1.6,2.2,1.6,MAT.concrete,x,1.1,25);
    sph(g,.55,MAT.white,x,3.1,25);cyl(g,.42,.62,1.7,MAT.white,x,2.15,25,12);
    const arm=cyl(g,.13,.13,1.7,MAT.white,x+.75,2.7,25,8);arm.rotation.z=-.8;
  });
  sign(g,'PALAST',13,2,0,22.8,13.9,0,'#6d4c12','#fff7d6');
  /* Collider: Wände mit Türlücken (Weltkoordinaten, Palast z=-150) */
  collide(-20.75,-138,35,1.2);collide(20.75,-138,35,1.2);      // Front, Tür x=-3.5..3.5 offen
  collide(0,-162,77,1.2);                                       // hinten
  [-38,38].forEach(x=>{collide(x,-157,1.2,10);collide(x,-142.5,1.2,9);}); // Seiten, Durchgang z=-152..-147
  [-14,14].forEach(x=>{collide(x,-157,1,10);collide(x,-142.5,1,9);});     // Raumwände, Tür z=-152..-147
  [-52,52].forEach(cx=>{
    collide(cx,-158,29,1.2);collide(cx,-138,29,1.2);
    collide(cx<0?cx-14:cx+14,-148,1.2,21);
    const ix=cx<0?cx+14:cx-14;
    collide(ix,-155,1.2,6);collide(ix,-142.5,1.2,9);           // Tür zum Hauptbau z=-152..-147
  });
  collide(0,-159.4,13,4.5);                                     // Thron-Podest
  for(let x=-60;x<=60;x+=15){tree(x,-112,1.25);lamp(x+5,-118);}
})();

/* ---------- Autos ---------- */
const cars=[];
function makeCar(color,opts){
  opts=opts||{};
  const g=new THREE.Group();
  const paint=new THREE.MeshPhysicalMaterial({color:color,roughness:.3,metalness:.35,
    clearcoat:.85,clearcoatRoughness:.22,envMapIntensity:1.05});
  const L=opts.suv?4.9:4.65,W=opts.suv?2.05:1.9,H=opts.suv?.95:.72;
  const body=box(g,W,H,L,paint,0,.58,0);
  box(g,W*.96,.34,L*.96,paint,0,.98,0);
  // Kabine / Glas / Innenraum
  const cabZ=opts.suv?-.15:.05;
  box(g,W*.84,.68,L*.48,MAT.glass,0,1.42,cabZ);
  box(g,W*.88,.13,L*.5,paint,0,1.8,cabZ);
  box(g,W*.76,.16,.55,MAT.dark,0,1.08,cabZ+L*.2); // Armaturenbrett
  [-.42,.42].forEach(x=>{
    box(g,.62,.75,.18,M(0x5b3a2a),x,.95,cabZ+.35);
    box(g,.62,.18,.62,M(0x6b4632),x,.68,cabZ+.05);
    box(g,.62,.75,.18,M(0x5b3a2a),x,.95,cabZ-.85);
    box(g,.62,.18,.62,M(0x6b4632),x,.68,cabZ-1.12);
  });
  const wheelT=new THREE.Mesh(new THREE.TorusGeometry(.27,.045,10,24),MAT.black);
  wheelT.position.set(-.42,1.18,cabZ+.72);wheelT.rotation.x=-.45;g.add(wheelT);
  // Front/Heck, Lichter, Grill, Spiegel, Auspuff
  box(g,W*.72,.34,.14,MAT.dark,0,.66,L/2+.03);
  [-W*.34,W*.34].forEach(x=>{
    box(g,.48,.2,.12,MAT.warmWindow,x,.82,L/2+.05);
    box(g,.52,.18,.12,M(0xff2d2d,{emissive:0xaa0000,emissiveIntensity:.7}),x,.86,-L/2-.05);
    box(g,.1,.22,.42,paint,x*1.18,1.28,cabZ+L*.2);
    cyl(g,.09,.09,.28,MAT.chrome,x*.72,.34,-L/2-.1,10).rotation.x=Math.PI/2;
  });
  box(g,.86,.24,.05,MAT.white,0,.45,L/2+.09);
  box(g,.86,.24,.05,MAT.white,0,.5,-L/2-.09);
  if(opts.spoiler){
    box(g,W*.95,.1,.48,MAT.black,0,1.42,-L/2+.25);
    box(g,.12,.5,.3,MAT.black,-W*.36,1.12,-L/2+.25);
    box(g,.12,.5,.3,MAT.black,W*.36,1.12,-L/2+.25);
    box(g,.34,.06,L*.72,MAT.white,0,1.18,0);
  }
  const wheels=[];
  [[-W/2+.12,L/2-.82],[W/2-.12,L/2-.82],[-W/2+.12,-L/2+.82],[W/2-.12,-L/2+.82]].forEach(p=>{
    const wg=new THREE.Group();wg.position.set(p[0],.42,p[1]);g.add(wg);
    const tire=cyl(wg,.42,.42,.3,MAT.tire,0,0,0,24);tire.rotation.z=Math.PI/2;
    const rim=cyl(wg,.25,.25,.32,MAT.chrome,0,0,0,18);rim.rotation.z=Math.PI/2;
    for(let i=0;i<5;i++){const sp=box(wg,.34,.07,.07,MAT.dark,0,0,0);sp.rotation.x=i*Math.PI/5;}
    wheels.push(wg);
  });
  let policeLights=null;
  if(opts.police){
    box(g,W+.04,.42,L*.98,M(0x1d4ed8,{roughness:.3,metalness:.4}),0,.72,0); // blauer Streifen
    sign(g,'POLIZEI',2.6,.62,W/2+.06,1.02,0,Math.PI/2,'#ffffff','#1d4ed8');
    sign(g,'POLIZEI',2.6,.62,-W/2-.06,1.02,0,-Math.PI/2,'#ffffff','#1d4ed8');
    box(g,1.5,.16,.55,MAT.dark,0,1.95,cabZ);
    const redMat=M(0xef4444,{emissive:0xdc2626,emissiveIntensity:1.6});
    const blueMat=M(0x3b82f6,{emissive:0x2563eb,emissiveIntensity:.25});
    box(g,.62,.3,.5,redMat,-.4,2.16,cabZ);box(g,.62,.3,.5,blueMat,.4,2.16,cabZ);
    policeLights=[redMat,blueMat];
  }
  g.userData={kind:'car',name:opts.name||'Auto',speed:0,heading:opts.heading||0,
    wheels,steerWheel:wheelT,color,owner:opts.owner||'foreign',police:!!opts.police,
    stolen:false,claimed:false,policeLights};
  g.rotation.y=g.userData.heading;
  world.add(g);cars.push(g);return g;
}
function placeCar(car,x,z,heading){car.position.set(x,0,z);car.userData.heading=heading;car.rotation.y=heading;}
/* ---------- Luxus-Garage ---------- */
const garagePos=new THREE.Vector3(132,0,90); // direkt östlich neben dem Haus (x=90), Weg dazwischen
(function garage(){
  const g=new THREE.Group();g.position.copy(garagePos);world.add(g);
  plane(g,46,38,MAT.marble,0,.07,0);
  plane(g,13,25,MAT.asphalt,0,.045,31); // Zufahrt zur Straße (Süden)
  box(g,46,9,1,M(0x2b3442),0,4.5,-19);
  box(g,1,9,33,M(0x39465a),-23,4.5,-2.5);box(g,1,9,2,M(0x39465a),-23,4.5,18);
  box(g,1,9,38,M(0x39465a),23,4.5,0);
  box(g,.25,4.6,3.4,MAT.gold,-23.1,6.7,15.5); // Türsturz zum Weg
  sign(g,'EINGANG',5,1.1,-23.65,5.6,15.5,-Math.PI/2,'#111827','#fbbf24');
  box(g,46,1,39,M(0x1c2534),0,9.3,0);
  box(g,46,2.2,1,M(0x1c2534),0,8,19);
  for(let i=0;i<6;i++){
    box(g,.7,7,.7,MAT.gold,-20+i*8,3.5,18.6);
    const strip=box(g,5,.14,.14,MAT.warmWindow,-16+i*8,8.65,10);
    const pl=new THREE.PointLight(0xffe2ae,.55,28);pl.position.set(-16+i*8,7.8,4);g.add(pl);
  }
  sign(g,'VELOCITY GARAGE',20,2.6,0,10.8,19.7,0,'#111827','#fbbf24');
  // Lounge, Pokale, Pflanzen, Bilder
  box(g,6,.9,2.2,M(0x7c2d3e),-18,.65,-15);box(g,6,1.4,.5,M(0x7c2d3e),-18,1.3,-16);
  box(g,3,.16,1.4,MAT.wood,-18,.55,-12.5);
  for(let i=0;i<5;i++){cyl(g,.32,.45,.9,MAT.gold,14+i*1.5,1.4,-17.8,12);sph(g,.34,MAT.gold,14+i*1.5,2.1,-17.8);}
  box(g,9,.18,1,MAT.wood,17,.9,-17.8);
  [-20,20].forEach(x=>{cyl(g,.65,.8,1,M(0x8a5a3b),x,.5,-15,14);sph(g,1.15,MAT.leaf,x,2,-15);});
  sign(g,'LUXUS  •  SPORT  •  GT',13,1.7,0,6.4,-18.35,0,'#1e3a5f','#ffffff');
  collide(132,71,47,2);collide(109,73.5,2,33);collide(109,108,2,2);collide(155,90,2,39);
  const cols=[0xdc2626,0x2563eb,0xf59e0b,0x111827,0x16a34a,0xe5e7eb];
  const names=['Roter Sportwagen','Blauer GT','Goldenes Luxusauto','Schwarze Limousine','Grüner Rennwagen','Weißer SUV'];
  for(let i=0;i<6;i++){
    const x=garagePos.x-15+(i%3)*15,z=i<3?82:98;
    const ring=new THREE.Mesh(new THREE.RingGeometry(3.1,3.45,40),
      new THREE.MeshBasicMaterial({color:0xfbbf24,side:THREE.DoubleSide}));
    ring.rotation.x=-Math.PI/2;ring.position.set(x,.1,z);world.add(ring);
    placeCar(makeCar(cols[i],{name:names[i],spoiler:i===0||i===4,suv:i===5,owner:'mine'}),x,z,0);
  }
})();
/* Weg zwischen Haus (Ostwand x=105) und Garage (Westwand x=109) */
(function houseGaragePath(){
  plane(world,4.4,42,MAT.cobble,107,.09,96);
  for(let z=78;z<=114;z+=4)plane(world,3.2,2.2,MAT.concrete,107,.115,z);
  sign(world,'HAUS ↔ GARAGE',7,1.15,107,3.6,116.5,0,'#14532d','#ffffff');
  [-1,1].forEach(side=>{for(let i=0;i<9;i++)
    sph(world,.3,M([0xef4444,0xf59e0b,0xec4899,0xffffff][i%4]),107+side*1.85,.38,80+i*4);});
  lamp(105.7,82);lamp(108.3,100);lamp(105.7,113);
  bench(107,120,Math.PI);
})();
// Straßenautos (fahrend + geparkt)
const aiRoutes=[];
for(let i=0;i<7;i++){
  const c=makeCar([0x64748b,0x0ea5e9,0xf97316,0xa855f7,0x14b8a6,0xeab308,0xec4899][i],
    {name:'Stadt-Auto',suv:i%3===0});
  const horizontal=i%2===0,line=[-60,0,60][i%3],off=rand(-110,110);
  aiRoutes.push({car:c,horizontal,line,pos:off,speed:rand(7,12)*(i%4<2?1:-1)});
  animated.aiCars.push(c);
}
[[24,53.5,Math.PI/2],[-36,66.5,-Math.PI/2],[66.5,-24,0],[53.5,36,Math.PI],
 [-66.5,24,0],[114,53.5,Math.PI/2]].forEach((p,i)=>{
  placeCar(makeCar([0x334155,0x991b1b,0x1d4ed8,0x365314,0x713f12,0x581c87][i],
    {name:'Geparktes Auto'}),p[0],p[1],p[2]);
});
/* Polizeiautos (Verfolgung bei geklautem Auto, gewaltfrei) */
const policeCars=[];
for(let i=0;i<5;i++){
  const pc=makeCar(0xf8fafc,{name:'Polizeiauto',police:true,owner:'police',suv:i===4});
  pc.position.set(-320+i*8,0,-320);pc.visible=false;
  pc.userData.active=false;policeCars.push(pc);
}

/* ---------- TV im Haus: Programme + Fernbedienung ---------- */
const TV_CHANNELS=[
 {name:'Schach TV',icon:'♞'},{name:'Fußball Live',icon:'⚽'},
 {name:'Nachrichten',icon:'🌍'},{name:'Wetter',icon:'☀️'},
 {name:'Flugzeug TV',icon:'✈️'},{name:'Musik',icon:'🎵'}];
const tvState={on:true,channel:1,volume:5,muted:false,showUntil:0,lastDraw:0,lastNote:0};
const tvCanvas=document.createElement('canvas');tvCanvas.width=640;tvCanvas.height=360;
const tvCtx=tvCanvas.getContext('2d');
const tvTexture=new THREE.CanvasTexture(tvCanvas);
tvTexture.encoding=THREE.sRGBEncoding;
let tvLed=null,tvAudio=null;
function tvRoundRect(g,x,y,w,h,r){g.beginPath();g.moveTo(x+r,y);g.arcTo(x+w,y,x+w,y+h,r);
  g.arcTo(x+w,y+h,x,y+h,r);g.arcTo(x,y+h,x,y,r);g.arcTo(x,y,x+w,y,r);g.closePath();}
function drawTV(now){
  const g=tvCtx,W=640,H=360,t=now/1000,ch=tvState.channel;
  g.clearRect(0,0,W,H);
  if(!tvState.on){
    const gr=g.createLinearGradient(0,0,W,H);gr.addColorStop(0,'#1e293b');
    gr.addColorStop(.45,'#020617');gr.addColorStop(1,'#111827');
    g.fillStyle=gr;g.fillRect(0,0,W,H);
    g.fillStyle='rgba(255,255,255,.07)';g.beginPath();
    g.moveTo(70,360);g.lineTo(330,0);g.lineTo(470,0);g.lineTo(210,360);g.fill();
    g.fillStyle='#ef4444';g.beginPath();g.arc(596,326,7,0,7);g.fill();
    g.fillStyle='#94a3b8';g.font='700 24px Arial';g.textAlign='center';
    g.fillText('TV ist aus – Fernbedienung: Power ⏻',W/2,190);
  }else if(ch===1){ // Schach
    g.fillStyle='#1c1917';g.fillRect(0,0,W,H);
    g.fillStyle='#fbbf24';g.font='900 38px Arial';g.textAlign='left';
    g.fillText('♞ SCHACH TV',28,48);
    const bx=150,by=70,s=34;
    for(let y=0;y<8;y++)for(let x=0;x<8;x++){
      g.fillStyle=(x+y)%2?'#92400e':'#fde68a';g.fillRect(bx+x*s,by+y*s,s,s);}
    g.font='30px Arial';g.textAlign='center';
    const pieces=[['♜',0,0],['♞',1,0],['♝',2,0],['♛',3,0],['♚',4,0],['♟',0,1],['♟',1,1],['♟',3,1],
      ['♙',4,6],['♙',3,6],['♘',5,5],['♗',2,4],['♕',3,7],['♔',4,7]];
    pieces.forEach((p,i)=>{g.fillStyle=i<8?'#111827':'#ffffff';
      g.fillText(p[0],bx+p[1]*s+17,by+p[2]*s+27);});
    const hop=Math.abs(Math.sin(t*2.2))*10;
    g.fillStyle='#ffffff';g.fillText('♘',bx+6*s+17,by+5*s+27-hop);
    g.fillStyle='#fff';g.font='800 25px Arial';g.textAlign='left';
    g.fillText('Matt in 2?',28,150);g.fillText('Weiß am Zug!',28,190);
    g.fillStyle='#fbbf24';g.fillText('⏱ '+String(5-Math.floor(t)%6)+':'+String(59-Math.floor(t*7)%60).padStart(2,'0'),500,150);
  }else if(ch===2){ // Fußball
    g.fillStyle='#15803d';g.fillRect(0,0,W,H);
    for(let i=0;i<8;i++){g.fillStyle=i%2?'#16a34a':'#15803d';g.fillRect(i*80,0,80,H);}
    g.strokeStyle='#fff';g.lineWidth=5;g.strokeRect(35,45,570,275);
    g.beginPath();g.moveTo(320,45);g.lineTo(320,320);g.stroke();
    g.beginPath();g.arc(320,182,58,0,7);g.stroke();
    g.strokeRect(35,105,85,155);g.strokeRect(520,105,85,155);
    const bx=320+Math.sin(t*1.7)*225,by=182+Math.sin(t*2.9)*88;
    for(let i=0;i<10;i++){const px=90+i*52+Math.sin(t*2+i)*18,py=95+(i%3)*82+Math.cos(t*1.6+i)*16;
      g.fillStyle=i<5?'#dc2626':'#2563eb';g.beginPath();g.arc(px,py,15,0,7);g.fill();
      g.fillStyle='#fff';g.font='900 15px Arial';g.textAlign='center';g.fillText(i+1,px,py+5);}
    g.fillStyle='#fff';g.beginPath();g.arc(bx,by,15,0,7);g.fill();
    g.fillStyle='#111827';g.beginPath();g.arc(bx,by,6,0,7);g.fill();
    g.fillStyle='rgba(2,6,23,.82)';tvRoundRect(g,190,8,260,42,12);g.fill();
    g.fillStyle='#fff';g.font='900 27px Arial';g.fillText('ROT 2 : 1 BLAU',320,38);
  }else if(ch===3){ // Nachrichten
    const gr=g.createLinearGradient(0,0,0,H);gr.addColorStop(0,'#075985');gr.addColorStop(1,'#0c4a6e');
    g.fillStyle=gr;g.fillRect(0,0,W,H);
    g.fillStyle='#38bdf8';g.beginPath();g.arc(455,150,105,0,7);g.fill();
    g.fillStyle='#22c55e';[[405,105,58,34],[480,145,72,42],[430,205,52,30]].forEach(a=>{
      g.beginPath();g.ellipse(a[0],a[1],a[2],a[3],.4,0,7);g.fill();});
    g.strokeStyle='rgba(255,255,255,.55)';g.lineWidth=3;
    for(let i=-2;i<3;i++){g.beginPath();g.ellipse(455,150,105,Math.abs(i)*34+12,0,0,7);g.stroke();}
    g.fillStyle='#fff';g.font='900 43px Arial';g.textAlign='left';
    g.fillText('NACHRICHTEN',28,62);g.font='800 27px Arial';
    g.fillText('Neue Schiffe im',28,125);g.fillText('Seehafen angekommen!',28,162);
    g.fillText('☀️ Sonne über der Stadt',28,222);
    g.fillStyle='#dc2626';g.fillRect(0,300,W,60);
    g.fillStyle='#fff';g.font='900 27px Arial';
    const ticker='+++ SEEHAFEN ERÖFFNET +++ FLUGHAFEN: VIELE FLUGZEUGE +++ PALAST FEST +++ ';
    const off=(t*95)%640;g.fillText(ticker,640-off,340);g.fillText(ticker,-off,340);
  }else if(ch===4){ // Wetter
    const gr=g.createLinearGradient(0,0,0,H);gr.addColorStop(0,'#38bdf8');gr.addColorStop(1,'#bae6fd');
    g.fillStyle=gr;g.fillRect(0,0,W,H);
    g.fillStyle='#facc15';g.beginPath();g.arc(105,92,52,0,7);g.fill();
    g.strokeStyle='#f59e0b';g.lineWidth=7;
    for(let i=0;i<8;i++){const a=t*.25+i*Math.PI/4;
      g.beginPath();g.moveTo(105+Math.cos(a)*66,92+Math.sin(a)*66);
      g.lineTo(105+Math.cos(a)*88,92+Math.sin(a)*88);g.stroke();}
    g.fillStyle='#fff';[[330,88],[455,130],[545,72]].forEach((c,i)=>{
      const x=c[0]+Math.sin(t*.6+i)*18;
      g.beginPath();g.ellipse(x,c[1],62,30,0,0,7);g.ellipse(x+42,c[1]+8,48,25,0,0,7);g.fill();});
    g.fillStyle='#166534';g.beginPath();g.moveTo(0,360);g.lineTo(150,245);g.lineTo(300,360);
    g.lineTo(455,260);g.lineTo(640,360);g.fill();
    g.fillStyle='#075985';g.font='900 44px Arial';g.textAlign='left';g.fillText('WETTER',28,225);
    g.font='900 58px Arial';g.fillText('24° ☀️',360,245);
    g.font='800 26px Arial';g.fillText('Seehafen: leichter Wind 🌊',28,318);
  }else if(ch===5){ // Flugzeug
    const gr=g.createLinearGradient(0,0,0,H);gr.addColorStop(0,'#0ea5e9');gr.addColorStop(1,'#e0f2fe');
    g.fillStyle=gr;g.fillRect(0,0,W,H);
    g.fillStyle='#fff';
    for(let i=0;i<7;i++){const x=((i*137-t*55)%760+760)%760-60,y=55+(i%4)*62;
      g.beginPath();g.ellipse(x,y,58,24,0,0,7);g.ellipse(x+38,y+7,42,20,0,0,7);g.fill();}
    g.fillStyle='#64748b';g.beginPath();g.moveTo(0,360);g.lineTo(170,275);g.lineTo(330,360);
    g.lineTo(500,285);g.lineTo(640,360);g.fill();
    const px=120+((t*85)%430),py=165+Math.sin(t*2)*22;
    g.font='92px Arial';g.textAlign='center';g.fillText('✈️',px,py);
    g.fillStyle='#082f49';g.font='900 40px Arial';g.textAlign='left';
    g.fillText('FLUGZEUG TV',28,52);
    g.font='800 25px Arial';g.fillText('Start am Flughafen!',28,318);
  }else{ // Musik
    const gr=g.createLinearGradient(0,0,W,H);gr.addColorStop(0,'#581c87');gr.addColorStop(1,'#be185d');
    g.fillStyle=gr;g.fillRect(0,0,W,H);
    for(let i=0;i<18;i++){const h=45+Math.abs(Math.sin(t*4+i*.75))*165;
      g.fillStyle=['#facc15','#38bdf8','#4ade80','#fb7185'][i%4];
      tvRoundRect(g,28+i*34,315-h,24,h,8);g.fill();}
    g.fillStyle='#fff';g.font='900 44px Arial';g.textAlign='left';g.fillText('🎵 MUSIK',28,58);
    g.font='54px Arial';
    for(let i=0;i<5;i++)g.fillText(i%2?'♪':'♫',120+i*105,135+Math.sin(t*3+i)*24);
  }
  if(tvState.on){
    const info=TV_CHANNELS[ch-1];
    g.fillStyle='rgba(2,6,23,.72)';tvRoundRect(g,492,14,132,38,12);g.fill();
    g.fillStyle='#fff';g.font='900 22px Arial';g.textAlign='center';
    g.fillText(ch+' · '+info.icon,558,40);
    if(now<tvState.showUntil){
      g.fillStyle='rgba(2,6,23,.82)';tvRoundRect(g,150,282,340,58,16);g.fill();
      g.fillStyle='#fff';g.font='900 27px Arial';
      g.fillText(info.icon+' '+info.name,320,319);
      g.fillStyle='#334155';tvRoundRect(g,205,326,230,9,5);g.fill();
      g.fillStyle='#facc15';tvRoundRect(g,205,326,23*(tvState.muted?0:tvState.volume),9,5);g.fill();
    }
  }
  tvTexture.needsUpdate=true;
  if(tvLed)tvLed.material=tvState.on?MAT.green:MAT.red;
}
function tvBeep(freq){
  try{
    if(!tvAudio)tvAudio=new (window.AudioContext||window.webkitAudioContext)();
    if(tvAudio.state==='suspended')tvAudio.resume();
    const o=tvAudio.createOscillator(),gn=tvAudio.createGain();
    o.type='sine';o.frequency.value=freq||660;
    gn.gain.setValueAtTime(.035,tvAudio.currentTime);
    gn.gain.exponentialRampToValueAtTime(.0001,tvAudio.currentTime+.14);
    o.connect(gn);gn.connect(tvAudio.destination);o.start();o.stop(tvAudio.currentTime+.15);
  }catch(e){}
}
function tvNote(now){
  if(!tvState.on||tvState.muted||tvState.volume===0||!tvAudio)return;
  if(now-tvState.lastNote<520)return;tvState.lastNote=now;
  const scales=[[262,330,392,523],[330,392,440,392],[220,262,330,262],
    [392,440,523,440],[262,392,523,659],[523,587,659,784]];
  const notes=scales[tvState.channel-1];
  const freq=notes[Math.floor(now/520)%notes.length];
  try{
    const o=tvAudio.createOscillator(),gn=tvAudio.createGain();
    o.type=tvState.channel===6?'triangle':'sine';o.frequency.value=freq;
    gn.gain.setValueAtTime(tvState.volume/10*.028,tvAudio.currentTime);
    gn.gain.exponentialRampToValueAtTime(.0001,tvAudio.currentTime+.42);
    o.connect(gn);gn.connect(tvAudio.destination);o.start();o.stop(tvAudio.currentTime+.45);
  }catch(e){}
}
function updateTVUI(){
  const d=$('tvDisplay');if(!d)return;
  const info=TV_CHANNELS[tvState.channel-1];
  d.innerHTML=tvState.on
    ?('<b>'+tvState.channel+' · '+info.icon+' '+info.name+'</b><br>Lautstärke '+
      (tvState.muted?'🔇 stumm':'🔊 '+'▰'.repeat(tvState.volume)+'▱'.repeat(10-tvState.volume)))
    :'<b>TV aus</b><br>Power drücken ⏻';
  $('tvPower').classList.toggle('off',!tvState.on);
  document.querySelectorAll('[data-tv-channel]').forEach(b=>
    b.classList.toggle('active',tvState.on&&+b.dataset.tvChannel===tvState.channel));
}
function tvAction(action,value){if(window.__vrOnTv)window.__vrOnTv();
  tvBeep(action==='power'?440:660);
  if(action==='power')tvState.on=!tvState.on;
  else if(!tvState.on){message('TV ist aus. Drücke Power auf der Fernbedienung.');updateTVUI();return;}
  else if(action==='channel'){tvState.channel=value;tvState.muted=false;}
  else if(action==='chUp')tvState.channel=tvState.channel%6+1;
  else if(action==='chDown')tvState.channel=(tvState.channel+4)%6+1;
  else if(action==='volUp'){tvState.volume=clamp(tvState.volume+1,0,10);tvState.muted=false;}
  else if(action==='volDown'){tvState.volume=clamp(tvState.volume-1,0,10);tvState.muted=false;}
  else if(action==='mute')tvState.muted=!tvState.muted;
  tvState.showUntil=performance.now()+2600;
  drawTV(performance.now());updateTVUI();
  const info=TV_CHANNELS[tvState.channel-1];
  message(tvState.on?('📺 '+tvState.channel+' · '+info.name+' · Lautstärke '+
    (tvState.muted?'stumm':tvState.volume+'/10')):'📺 TV ausgeschaltet.');
}
function toggleRemote(show){
  const r=$('tvRemote');if(!r)return;
  const open=show===undefined?!r.classList.contains('open'):show;
  r.classList.toggle('open',open);
  if(open){updateTVUI();message('📺 Fernbedienung: Power, Programme 1–6, CH +/−, Lautstärke +/−.');}
}

/* ---------- Mein Haus (innen eingerichtet) ---------- */
const homePos=new THREE.Vector3(86,0,90); // Ostwand x=105, Garage direkt daneben
let shopFurniture={};
let homeDoor=null;
function cushion(parent,w,h,d,color,x,y,z,ry){
  const m=sph(parent,.5,M(color,{roughness:.95}),x,y,z,w,h,d);
  if(ry)m.rotation.y=ry;return m;
}
(function home(){
  const g=new THREE.Group();g.position.copy(homePos);world.add(g);
  const W=38,D=30,H=10.4; // größer + 2 Stockwerke (Erdgeschoss + Obergeschoss)
  plane(g,52,44,MAT.grass,-2,.055,5);
  plane(g,5,20,MAT.concrete,0,.08,23);
  box(g,W,.28,D,MAT.wood,0,.14,0);                       // Holzboden
  const wall=M(0xf6ead6,{map:TEX.plaster});
  const inner=M(0xfdf6e9);
  // Außenwände, Südwand mit Türlücke unten + Balkontür oben (z=+15)
  box(g,W,H,.45,wall,0,H/2,-D/2);
  box(g,.45,H,D,wall,-W/2,H/2,0);box(g,.45,H,D,wall,W/2,H/2,0);
  box(g,16.8,5,.45,wall,-10.6,2.5,D/2);box(g,16.8,5,.45,wall,10.6,2.5,D/2);
  box(g,4.4,1,.45,wall,0,4.5,D/2);
  box(g,24,5.4,.45,wall,-7,7.7,D/2);box(g,8,5.4,.45,wall,15,7.7,D/2);
  box(g,6,1.4,.45,wall,8,9.7,D/2);
  box(g,.16,3.6,1.8,MAT.glass,5.4,6.9,D/2);box(g,.16,3.6,1.8,MAT.glass,10.6,6.9,D/2);
  // Zwischendecke Obergeschoss (mit Treppenöffnung links)
  box(g,33.5,.35,D,MAT.wood,2.25,5,0);
  box(g,4.5,.35,12,MAT.wood,-16.75,5,9);
  box(g,4.5,.35,2,MAT.wood,-16.75,5,-14);
  plane(g,33,29,M(0xe8dcc4,{roughness:1}),2.25,5.19,0);
  // Treppe links: unten bei z=+3, oben bei z=-11 (2. Stock)
  for(let i=0;i<14;i++)
    box(g,4,.36,1.15,MAT.wood,-16.7,.2+i*.36,2.6-i*1.02);
  for(let i=0;i<7;i++)cyl(g,.07,.07,1.15,MAT.dark,-14.65,.75+i*.72,2.4-i*2.04,8);
  const rail=box(g,.14,.14,15.6,MAT.wood,-14.65,3.55,-4.2);rail.rotation.x=-.345;
  sign(g,'⬆ 2. STOCK',4.6,1,-16.7,3.1,4.6,0,'#14532d','#ffffff');
  // Balkon oben Süd
  box(g,7.5,.3,3.6,MAT.wood,8,5.02,D/2+1.8);
  box(g,7.5,1,.16,MAT.dark,8,5.75,D/2+3.55);
  box(g,.16,1,3.6,MAT.dark,4.3,5.75,D/2+1.8);box(g,.16,1,3.6,MAT.dark,11.7,5.75,D/2+1.8);
  // Innenwände Erdgeschoss: Schlafzimmer links, Bad rechts hinten (mit Türlücken für Q-Türen)
  box(g,.35,4.8,13,inner,-4,2.4,-5.5);
  box(g,9,4.8,.35,inner,-10.5,2.4,1);
  box(g,2,1.1,.35,inner,-5,4.25,1); // Sturz über Schlafzimmertür
  box(g,.35,4.8,9,inner,6,2.4,-7.5);
  box(g,2.9,4.8,.35,inner,7.45,2.4,-3);box(g,4.2,4.8,.35,inner,12.9,2.4,-3);
  box(g,1.8,1.1,.35,inner,9.9,4.25,-3); // Sturz über Badtür
  /* Innenwände Obergeschoss: Zimmer unterteilt
     Schlafzimmer (Ost/Nord) · Bad 2 (Ost/Süd) · Spielzimmer (Mitte/Nord)
     Billardzimmer (Mitte/Süd) · Gästezimmer (West/Süd) · Flur an der Treppe */
  // Ostwand x=4 mit Türen zu Schlafzimmer (z=-7..-5.2) und Bad 2 (z=7..8.8)
  box(g,.35,4.8,8,inner,4,7.6,-11);box(g,.35,4.8,7.7,inner,4,7.6,-1.35);
  box(g,.35,4.8,4.5,inner,4,7.6,4.75);box(g,.35,4.8,6.2,inner,4,7.6,11.9);
  box(g,.35,1.1,1.8,inner,4,9.45,-6.1);box(g,.35,1.1,1.8,inner,4,9.45,7.9);
  box(g,15,4.8,.35,inner,11.5,7.6,2.5); // Schlafzimmer | Bad 2
  // Wand Spielzimmer | Billardzimmer z=2.5, Tür x=-2..-.2
  box(g,12.5,4.8,.35,inner,-8.25,7.6,2.5);box(g,4.2,4.8,.35,inner,1.9,7.6,2.5);
  box(g,1.8,1.1,.35,inner,-1.1,9.45,2.5);
  // Wand Gästezimmer | Billardzimmer x=-7, Tür z=8..9.8
  box(g,.35,4.8,5.5,inner,-7,7.6,5.25);box(g,.35,4.8,5.2,inner,-7,7.6,12.4);
  box(g,.35,1.1,1.8,inner,-7,9.45,8.9);
  // Zimmer-Schilder oben
  sign(g,'🎱 BILLARDZIMMER',6.4,1.05,-5,9.55,2.28,Math.PI,'#14532d','#ffffff');
  sign(g,'🛏️ GÄSTEZIMMER',6,1.05,-13,9.55,4.2,0,'#7c2d12','#ffffff');
  sign(g,'🚪 FLUR',3.6,.95,-16.7,9.55,4.2,0,'#334155','#ffffff');
  collide(86,75,39,1);collide(67,90,1,31);collide(105,90,1,31);
  collide(75.4,105,17,1);collide(96.6,105,17,1);
  collide(82,84.5,1,13);collide(75.5,91,9,1);
  collide(92,82.5,1,9);collide(93.45,87,2.9,1);collide(98.9,87,4.2,1);
  // Obergeschoss-Wände (Türlücken frei, Türen blockieren selbst wenn zu)
  collide(90,79,1,8,5,10);collide(90,88.65,1,7.7,5,10);
  collide(90,94.75,1,4.5,5,10);collide(90,101.9,1,6.2,5,10);
  collide(97.5,92.5,15,1,5,10);
  collide(77.75,92.5,12.5,1,5,10);collide(87.9,92.5,4.2,1,5,10);
  collide(79,95.25,1,5.5,5,10);collide(79,102.4,1,5.2,5,10);
  collide(94,108.6,7.6,1,5,6.4);collide(90.3,106.8,1,3.8,5,6.4);collide(97.7,106.8,1,3.8,5,6.4);
  collide(71.35,87,.5,13,0,6); // Treppengeländer-Seite
  // Dach, Fenster, Tür, Terrasse
  gableRoof(g,W+3.4,D+3.4,7.2,M(0x7c3f35,{map:TEX.roof}),0,H,0);
  [-11,0,11].forEach(x=>{box(g,3.2,2.6,2.6,M(0xf6ead6,{map:TEX.plaster}),x,H+2.2,D/2-1.2);
    box(g,2.1,1.7,.16,MAT.warmWindow,x,H+2.3,D/2+.15);
    gableRoof(g,3.9,3.2,1.5,M(0x7c3f35,{map:TEX.roof}),x,H+3.5,D/2-1.2);});
  box(g,1,2.4,1,MAT.brick,9,H+3.4,-4);
  box(g,W+.6,.5,D+.6,M(0x8a7a68),0,5.05,0); // Stockwerk-Band außen
  [[-10,3.4,D/2+.28],[10,3.4,D/2+.28],[-W/2-.28,3.4,-5],[-W/2-.28,3.4,6],
   [W/2+.28,3.4,-7],[W/2+.28,3.4,5],
   [-12,8,D/2+.28],[-4,8,D/2+.28],[15,8,D/2+.28],[-12,8,-D/2-.28],[0,8,-D/2-.28],[12,8,-D/2-.28],
   [-W/2-.28,8,-6],[-W/2-.28,8,7],[W/2+.28,8,-6],[W/2+.28,8,6]].forEach(p=>{
    const side=Math.abs(p[0])>14;
    box(g,side?.16:3.2,2.5,side?3.2:.16,MAT.window,p[0],p[1],p[2]);
    box(g,side?.2:3.5,.18,side?3.5:.2,MAT.white,p[0],p[1]-1.35,p[2]);
    // Vorhänge
    if(!side){box(g,.55,2.5,.1,M(0x93c5fd),p[0]-1.35,p[1],p[2]-.18);
              box(g,.55,2.5,.1,M(0x93c5fd),p[0]+1.35,p[1],p[2]-.18);}
  });
  homeDoor=box(g,2.1,3.9,.18,M(0x6b3f22,{map:TEX.wood}),0,1.95,D/2);
  sph(g,.11,MAT.gold,.75,1.95,D/2+.2);
  sign(g,'MEIN HAUS',7,1.25,0,5.55,D/2+.35,0,'#7c2d12','#ffffff');
  box(g,12,.35,5,MAT.wood,0,.18,D/2+2.7);
  [-5,5].forEach(x=>cyl(g,.16,.16,3.6,MAT.white,x,1.8,D/2+4.8,10));
  box(g,12,.22,5.4,M(0x8a4a3c),0,3.75,D/2+2.7);
  bench(82,108.5,0);tree(63,110,1.25);tree(63,76,1);
  for(let i=0;i<14;i++)sph(g,.32,M([0xef4444,0xf59e0b,0xec4899,0xffffff][i%4]),
    rand(-17,17),.45,17.5+rand(-.6,.6));
  const warm=new THREE.PointLight(0xffd9a8,.85,34);warm.position.set(0,4.8,2);g.add(warm);
  const warm2=new THREE.PointLight(0xffd9a8,.55,24);warm2.position.set(-9,4.4,-6);g.add(warm2);
  const warm3=new THREE.PointLight(0xffd9a8,.8,36);warm3.position.set(2,9.4,0);g.add(warm3);

  /* Wohnzimmer */
  plane(g,11,8,M(0x7f1d3a,{roughness:1}),1,.31,6);
  plane(g,10.2,7.2,M(0x9f2748,{roughness:1}),1,.325,6);
  const sofa=new THREE.Group();sofa.position.set(1,0,8.8);g.add(sofa);
  box(sofa,6.4,1,2.3,M(0x31556e,{roughness:.95}),0,.75,0);
  box(sofa,6.4,1.7,.55,M(0x2a4a61),0,1.45,1.05);
  box(sofa,.8,1.35,2.3,M(0x2a4a61),-3.35,1.05,0);box(sofa,.8,1.35,2.3,M(0x2a4a61),3.35,1.05,0);
  [-2,0,2].forEach(x=>cushion(sofa,1.85,.42,1.8,0x3d6a87,x,1.28,-.1));
  cushion(sofa,1,.95,.35,0xf59e0b,-2.45,1.75,.72);cushion(sofa,1,.95,.35,0xef4444,2.45,1.75,.72);
  // Decke über Sofa (gemustert, drapiert)
  const throw1=box(sofa,2.3,.16,2.5,M(0xffffff,{map:TEX.blanket2,roughness:1}),-1.7,1.55,-.15);
  throw1.rotation.z=.05;
  box(g,3.2,.18,1.6,MAT.wood,1,.72,5.4);
  [[-.65,-.4],[.65,-.4],[-.65,.4],[.65,.4]].forEach(p=>box(g,.14,.7,.14,MAT.dark,1+p[0]*2,.36,5.4+p[1]*1.6));
  box(g,1.1,.08,.75,M(0x2563eb),.2,.86,5.3);cyl(g,.22,.18,.32,M(0xffffff),2,.98,5.5,14);
  // TV-Wand + Kamin
  box(g,6.8,.65,1,MAT.wood,1,.55,1.7);
  box(g,5.8,3.2,.18,MAT.black,1,2.75,1.55);
  const tvScreen=new THREE.Mesh(new THREE.PlaneGeometry(5.45,2.9),
    new THREE.MeshBasicMaterial({map:tvTexture}));
  tvScreen.position.set(1,2.75,1.66);g.add(tvScreen);
  tvLed=box(g,.18,.1,.06,MAT.green,3.55,1.28,1.67);
  drawTV(performance.now());
  // Fernbedienung auf dem Couchtisch
  const remote=new THREE.Group();remote.position.set(2.05,.86,5.55);remote.rotation.y=-.42;g.add(remote);
  box(remote,.42,.09,1.25,MAT.black,0,0,0);
  cyl(remote,.11,.11,.07,MAT.red,0,.07,-.43,14);
  for(let r=0;r<4;r++)for(let c=0;c<3;c++)
    cyl(remote,.065,.065,.06,M([0x334155,0xf59e0b,0x2563eb][c]),-.13+c*.13,.07,-.18+r*.2,10);
  box(g,2.6,2.8,1,MAT.brick,11.8,1.4,8);
  box(g,1.5,1.25,.25,MAT.black,11.8,.95,8.55);
  cone(g,.48,1.15,M(0xf97316,{emissive:0xea580c,emissiveIntensity:1.4}),11.8,.95,8.72,12);
  cone(g,.3,.8,M(0xfacc15,{emissive:0xeab308,emissiveIntensity:1.4}),11.45,.8,8.72,12);
  // Bücherregal + Lampe + Bilder
  box(g,3.4,4.4,.65,MAT.wood,-2.8,2.2,1.7);
  for(let s=0;s<4;s++){box(g,3.1,.12,.55,MAT.wood,-2.8,.75+s*1.05,2.05);
    for(let b=0;b<7;b++)box(g,.3,rand(.65,.9),.42,
      M([0xdc2626,0x2563eb,0x16a34a,0xf59e0b,0x9333ea][b%5]),-4.05+b*.42,1.25+s*1.05,2.05);}
  cyl(g,.09,.14,2.5,MAT.dark,5.6,1.25,9.8,10);
  cone(g,.75,.85,MAT.warmWindow,5.6,2.85,9.8,18);
  sign(g,'🏔️',2.2,1.6,8,3.7,1.35,0,'#bae6fd','#075985');
  sign(g,'✈️',2.2,1.6,-6,3.7,11.65,Math.PI,'#dbeafe','#1d4ed8');

  /* Küche + Esstisch */
  box(g,8,1.15,1.5,M(0xe2e8f0),10,.72,-10.8);
  box(g,8.3,.16,1.75,M(0x334155),10,1.37,-10.8);
  box(g,8,1.5,1,M(0xcbd5e1),10,4.5,-11.2);
  box(g,1.9,3.6,1.7,M(0xd7dde5,{metalness:.45,roughness:.3}),13.7,1.8,-9.8);
  box(g,1.7,.08,1.25,MAT.black,8.2,1.49,-10.8);
  [[-.45,-.32],[.45,-.32],[-.45,.32],[.45,.32]].forEach(p=>
    cyl(g,.27,.27,.05,M(0x374151),8.2+p[0],1.55,-10.8+p[1],18));
  box(g,1.5,.22,1,MAT.chrome,11.6,1.42,-10.8);
  cyl(g,.07,.07,.75,MAT.chrome,11.6,1.85,-11.25,10);
  box(g,4.6,.2,2.5,MAT.wood,9,1.05,-5.5);
  [[-2,-1],[2,-1],[-2,1],[2,1]].forEach(p=>box(g,.18,1,.18,MAT.dark,9+p[0],.5,-5.5+p[1]));
  [[6.4,-5.5,Math.PI/2],[11.6,-5.5,-Math.PI/2],[8,-3.8,Math.PI],[10,-3.8,Math.PI],
   [8,-7.2,0],[10,-7.2,0]].forEach(p=>{
    const ch=new THREE.Group();ch.position.set(p[0],0,p[1]);ch.rotation.y=p[2];g.add(ch);
    box(ch,.95,.14,.95,M(0x8a5a3b),0,.72,0);box(ch,.95,1.25,.14,M(0x8a5a3b),0,1.35,-.42);
    [[-.38,-.38],[.38,-.38],[-.38,.38],[.38,.38]].forEach(q=>box(ch,.1,.72,.1,MAT.dark,q[0],.36,q[1]));
    cushion(ch,.8,.16,.8,0xdc2626,0,.84,0);
  });
  cyl(g,.75,.9,.25,M(0xffffff),9,1.28,-5.5,18);
  for(let i=0;i<7;i++)sph(g,.24,M([0xf97316,0xdc2626,0xfacc15][i%3]),9+rand(-.45,.45),1.55,-5.5+rand(-.45,.45));

  /* Schlafzimmer: Bett, Decke, Kissen, Schreibtisch */
  plane(g,8,9,M(0x334155,{roughness:1}),-9.5,.31,-6);
  box(g,4.6,.75,6.4,MAT.wood,-10.5,.55,-6.5);
  box(g,4.6,2,.35,MAT.wood,-10.5,1.5,-9.65);
  box(g,4.3,.55,6,M(0xffffff,{roughness:1}),-10.5,1.12,-6.4);
  // große gemusterte Decke + Falten
  const blanket=box(g,4.45,.34,4.25,M(0xffffff,{map:TEX.blanket,roughness:1}),-10.5,1.48,-5.35);
  for(let i=0;i<5;i++){
    const fold=cyl(g,.17,.17,4.35,M(0x3b82f6,{roughness:1}),-10.5,1.66,-7+i*.85,12);
    fold.rotation.z=Math.PI/2;
  }
  cushion(g,1.65,.42,1,0xffffff,-11.55,1.58,-8.75);
  cushion(g,1.65,.42,1,0xffffff,-9.45,1.58,-8.75);
  cushion(g,.95,.75,.32,0xf59e0b,-10.5,1.75,-8.15);
  // zusammengefaltete Zusatzdecke
  box(g,2.2,.42,1.15,M(0xffffff,{map:TEX.blanket2,roughness:1}),-10.5,1.78,-3.65);
  [-13.6,-7.4].forEach(x=>{
    box(g,1.25,1.05,1.1,MAT.wood,x,.68,-9.2);
    cyl(g,.07,.1,.8,MAT.dark,x,1.6,-9.2,8);cone(g,.48,.6,MAT.warmWindow,x,2.2,-9.2,16);
  });
  box(g,4.8,4.8,1.15,MAT.wood,-12.2,2.4,-1.8);
  box(g,.08,4.3,.08,MAT.gold,-12.2,2.4,-1.18);
  // Schreibtisch + PC + Stuhl
  box(g,3.6,.18,1.5,MAT.wood,-6.2,1.08,-10.9);
  box(g,1.7,1.15,.1,MAT.black,-6.2,2,-11.35);
  sign(g,'CODE',1.35,.65,-6.2,2,-11.28,0,'#111827','#4ade80');
  box(g,1.45,.08,.55,MAT.dark,-6.2,1.22,-10.75);
  box(g,1.05,.16,1,M(0x2563eb),-6.2,.78,-9.9);
  box(g,1.05,1.35,.18,M(0x1d4ed8),-6.2,1.55,-9.48);
  cyl(g,.08,.08,.7,MAT.chrome,-6.2,.38,-9.9,10);

  /* Bad */
  plane(g,8,8,M(0xbfe3ef),10.5,.32,-7.5);
  box(g,3.8,1.05,1.9,MAT.white,11.8,.68,-10.6);
  box(g,3.35,.18,1.45,MAT.water,11.8,1.18,-10.6);
  cyl(g,.09,.09,.8,MAT.chrome,13.45,1.55,-10.6,10);
  cyl(g,.62,.48,.85,MAT.white,7.6,.58,-10.7,18);
  box(g,1.25,1.35,.45,MAT.white,7.6,1.45,-11.45);
  box(g,2.6,1.15,1.25,M(0xe2e8f0),13.2,.72,-6);
  cyl(g,.52,.4,.22,MAT.white,13.2,1.38,-6,18);
  box(g,1.7,2,.1,MAT.chrome,14.55,2.8,-6);
  box(g,.16,2.2,2.4,M(0x38bdf8,{transparent:true,opacity:.45}),8.2,2,-4.2);
  box(g,1.5,.14,.8,M(0xffffff,{map:TEX.blanket2}),10.8,.4,-4.2); // Badematte/Handtuch
  box(g,.12,1.7,1.05,M(0xf59e0b,{roughness:1}),14.55,2.2,-8.5); // Handtuch

  /* Obergeschoss: 2. Schlafzimmer, Spielzimmer, Bad 2 */
  const F=5.2;
  plane(g,13,15,M(0x475569,{roughness:1}),11.5,F+.02,-6);
  box(g,4.6,.75,6.4,MAT.wood,14,F+.35,-9);
  box(g,4.6,2,.35,MAT.wood,14,F+1.3,-12.15);
  box(g,4.3,.55,6,M(0xffffff,{roughness:1}),14,F+.92,-8.9);
  box(g,4.45,.34,4.25,M(0xffffff,{map:TEX.blanket2,roughness:1}),14,F+1.28,-7.85);
  cushion(g,1.65,.42,1,0xffffff,12.95,F+1.38,-11.25);
  cushion(g,1.65,.42,1,0xffffff,15.05,F+1.38,-11.25);
  box(g,4.8,4.6,1.15,MAT.wood,7.5,F+2.3,-13.8);
  box(g,3.6,.18,1.5,MAT.wood,15.5,F+.9,-2);
  box(g,1.7,1.15,.1,MAT.black,15.5,F+1.85,-2.45);
  sign(g,'SCHACH',1.35,.65,15.5,F+1.85,-2.38,0,'#111827','#fbbf24');
  // Spielzimmer links/oben: Sofa, TV, Regal
  plane(g,15,11,M(0x14532d,{roughness:1}),-6,F+.02,-7);
  box(g,6.4,1,2.3,M(0x7c2d3e,{roughness:.95}),-6,F+.55,-3.5);
  box(g,6.4,1.7,.55,M(0x662534),-6,F+1.25,-2.45);
  cushion(g,1,.95,.35,0xf59e0b,-8.4,F+1.55,-2.8);cushion(g,1,.95,.35,0x38bdf8,-3.6,F+1.55,-2.8);
  box(g,5.8,3,.18,MAT.black,-6,F+2.4,-12.6);
  sign(g,'🎮 SPIELZIMMER',5.4,1.5,-6,F+2.4,-12.48,0,'#111827','#4ade80');
  box(g,3.4,4.2,.65,MAT.wood,-12.5,F+2.1,-12.8);
  for(let s2=0;s2<4;s2++)for(let b=0;b<7;b++)
    box(g,.3,rand(.6,.85),.42,M([0xdc2626,0x2563eb,0x16a34a,0xf59e0b,0x9333ea][b%5]),
      -13.75+b*.42,F+1.05+s2*1.0,-12.45);
  // Bad 2 oben rechts vorne
  plane(g,11,10,M(0xbfe3ef),12,F+.02,8);
  box(g,3.8,1.05,1.9,MAT.white,15,F+.5,12.6);
  box(g,3.35,.18,1.45,MAT.water,15,F+1,12.6);
  cyl(g,.62,.48,.85,MAT.white,8,F+.42,12.8,18);
  box(g,2.6,1.15,1.25,M(0xe2e8f0),17,F+.55,6);
  box(g,1.7,2,.1,MAT.chrome,18.55,F+2.4,6);
  // Balkon-Möbel
  box(g,2.2,.14,.62,MAT.wood,5.6,5.75,17.6);box(g,2.2,.7,.12,MAT.wood,5.6,6.15,17.95);
  cyl(g,.5,.65,.9,M(0x8a5a3b),10.8,5.65,17.6,12);sph(g,.85,MAT.leaf,10.8,6.7,17.6);

  /* ----- 2. Stock extra schön: Teppiche, Lampen, Bilder, Deko ----- */
  // Flur-Läufer + Treppen-Teppich + Bilder an der Treppe
  plane(g,4.6,17,M(0x991b1b,{roughness:1}),-1.5,F+.035,5);
  plane(g,3.6,16,M(0xb91c1c,{roughness:1}),-1.5,F+.045,5);
  for(let i=0;i<7;i++)box(g,3.4,.09,.95,M(0x991b1b,{roughness:1}),-16.7,.48+i*.72,2.6-i*2.04);
  sign(g,'🏔️',2,1.5,-18.65,6.6,-2,Math.PI/2,'#bae6fd','#075985');
  sign(g,'✈️',2,1.5,-18.65,7.6,-7,Math.PI/2,'#dbeafe','#1d4ed8');
  sign(g,'♞ SCHACH',2.6,1.1,-1.5,F+3.6,14.68,Math.PI,'#111827','#fbbf24');
  // Deckenlampen oben (sichtbar + Licht)
  [[11.5,-6],[-6,-7],[12,8],[-1.5,5]].forEach(p=>{
    cyl(g,.05,.05,.9,MAT.dark,p[0],F+4.55,p[1],8);
    cone(g,.95,1,MAT.warmWindow,p[0],F+3.85,p[1],20);
    sph(g,.3,MAT.warmWindow,p[0],F+3.55,p[1]);
  });
  // Schlafzimmer oben: Teppich, Nachttische+Lampen, Decken-Falten, Kissen, Vorhänge, Pflanze
  plane(g,9,10,M(0x5b21b6,{roughness:1}),12.5,F+.04,-6.5);
  plane(g,7.6,8.6,M(0x7c3aed,{roughness:1}),12.5,F+.05,-6.5);
  for(let i=0;i<4;i++){const fold=cyl(g,.16,.16,5.8,M(0xf97316,{roughness:1}),14,F+1.62,-9.2+i*1.15,12);fold.rotation.z=Math.PI/2;}
  cushion(g,1.05,.8,.35,0xf59e0b,14,F+1.95,-10.6);
  [10.9,17.1].forEach(x=>{
    box(g,1.25,1.05,1.1,MAT.wood,x,F+.72,-11.6);
    cyl(g,.07,.1,.8,MAT.dark,x,F+1.65,-11.6,8);cone(g,.48,.6,MAT.warmWindow,x,F+2.25,-11.6,16);
  });
  box(g,.1,4.2,.12,MAT.gold,7.5,F+2.3,-13.15);
  sign(g,'🌙 SCHLAFZIMMER',5.2,1.05,11.5,F+3.9,-14.68,0,'#312e81','#e0e7ff');
  cyl(g,.55,.72,1,M(0x8a5a3b),17.2,F+.7,-13.2,14);sph(g,1.05,MAT.leaf,17.2,F+2.1,-13.2);
  // Spielzimmer: Teppich, Sofa-Decke/Kissen, Sitzsäcke, Schach-Tisch, Arcade, Poster, Pflanze
  plane(g,13,9,M(0x065f46,{roughness:1}),-6,F+.04,-7);
  plane(g,11.6,7.6,M(0x059669,{roughness:1}),-6,F+.05,-7);
  box(g,2.4,.16,2.4,M(0xffffff,{map:TEX.blanket,roughness:1}),-8.2,F+1.18,-3.6);
  cushion(g,1.7,.5,1.7,0x2563eb,-10.5,F+.45,-6.5);cushion(g,1.7,.5,1.7,0xdc2626,-1.5,F+.45,-6.5);
  box(g,2.6,.18,2.6,MAT.wood,-6,F+1.05,-7.2);
  [[-7,-8.2],[-5,-8.2],[-7,-6.2],[-5,-6.2]].forEach(p=>box(g,.16,1,.16,MAT.dark,p[0],F+.55,p[1]));
  for(let r=0;r<4;r++)for(let c=0;c<4;c++)
    plane(g,.52,.52,M((r+c)%2?0x111827:0xffffff),-6.82+c*.55,F+1.16,-8.02+r*.55);
  sph(g,.2,MAT.white,-6.8,F+1.35,-7.4);cone(g,.2,.55,MAT.black,-5.2,F+1.45,-7,10);
  box(g,1.7,3.6,1.3,M(0x7c3aed),-16.8,F+1.8,-6);
  sign(g,'🕹️ ARCADE',1.55,.95,-16.8,F+2.9,-5.32,0,'#111827','#4ade80');
  box(g,1.25,.12,.7,MAT.dark,-16.8,F+1.55,-5.25);
  sign(g,'🏎️',2.3,1.7,-11,F+3.2,-14.68,0,'#fee2e2','#991b1b');
  sign(g,'⚽',2.3,1.7,-1,F+3.2,-14.68,0,'#dcfce7','#14532d');
  cyl(g,.55,.72,1,M(0x8a5a3b),1.8,F+.7,-13.2,14);sph(g,1.05,MAT.leaf2,1.8,F+2.1,-13.2);
  // Bad 2: Fliesen-Teppich, Handtücher, Spiegel-Licht, Pflanze, Wannen-Deko
  plane(g,6,3.4,M(0xffffff,{map:TEX.blanket2,roughness:1}),12,F+.04,9.5);
  box(g,.14,1.9,1.15,M(0xf59e0b,{roughness:1}),18.55,F+2.1,9.2);
  box(g,.14,1.6,1,M(0x38bdf8,{roughness:1}),18.55,F+2,10.7);
  box(g,1.9,.16,.14,MAT.warmWindow,18.5,F+3.55,6);
  cyl(g,.42,.3,.2,MAT.white,17,F+1.22,6,18);
  sph(g,.3,M(0xfbbf24),14.2,F+1.25,12.3);sph(g,.24,M(0xffffff),15.6,F+1.22,12.9);
  sign(g,'🛁 BAD',3.4,.95,12,F+3.9,14.68,Math.PI,'#075985','#e0f2fe');
  // Balkon schöner: Tisch, Stühle, Sonnenschirm, Blumenkästen
  cyl(g,.95,.95,.14,MAT.white,6.2,5.95,17.4,20);cyl(g,.09,.09,.75,MAT.chrome,6.2,5.55,17.4,10);
  [[4.9,17.4],[7.5,17.4]].forEach(p=>{box(g,.95,.14,.95,M(0x0ea5e9),p[0],5.75,p[1]);
    box(g,.95,1.1,.14,M(0x0284c7),p[0],6.35,p[1]+.45);});
  cyl(g,.06,.06,3,MAT.chrome,6.2,6.7,17.4,8);
  cone(g,2.1,.85,M(0xf59e0b),6.2,8.35,17.4,18);
  box(g,6.8,.55,.7,M(0x8a5a3b),8,6.05,18.55);
  for(let i=0;i<9;i++)sph(g,.3,M([0xef4444,0xec4899,0xfacc15,0xffffff][i%4]),5.2+i*.7,6.5,18.55);
  // Raum-Schilder an den Türen oben
  sign(g,'🎮 SPIELEN',3.6,.9,-6,F+3.9,2.28,Math.PI,'#14532d','#ffffff');
  sign(g,'🌙 SCHLAFEN',3.6,.9,11.5,F+3.9,2.28,Math.PI,'#312e81','#e0e7ff');
  /* Gästezimmer (West/Süd oben): Bett, Decke, Schreibtisch, Teppich */
  plane(g,10,9,M(0x9a3412,{roughness:1}),-13,F+.04,9.5);
  plane(g,8.6,7.6,M(0xc2410c,{roughness:1}),-13,F+.05,9.5);
  box(g,4.2,.75,6,MAT.wood,-15.5,F+.55,10.5);
  box(g,4.2,1.9,.35,MAT.wood,-15.5,F+1.45,13.35);
  box(g,3.9,.55,5.6,M(0xffffff,{roughness:1}),-15.5,F+1.1,10.4);
  box(g,4.05,.34,3.9,M(0xffffff,{map:TEX.blanket,roughness:1}),-15.5,F+1.45,9.3);
  cushion(g,1.5,.42,.95,0xffffff,-16.4,F+1.6,12.5);cushion(g,1.5,.42,.95,0xffffff,-14.6,F+1.6,12.5);
  box(g,3.4,.18,1.4,MAT.wood,-9.5,F+1.05,13.6);
  box(g,1.6,1.05,.1,MAT.black,-9.5,F+1.9,14.05);
  sign(g,'GAST',1.25,.6,-9.5,F+1.9,13.98,Math.PI,'#111827','#fbbf24');
  box(g,1,.16,.95,M(0x16a34a),-9.5,F+.7,12.6);
  cyl(g,.5,.68,.95,M(0x8a5a3b),-17.6,F+.68,5.6,14);sph(g,1,MAT.leaf,-17.6,F+2,5.6);
  sign(g,'🖼️',2.1,1.6,-13,F+3.2,14.68,Math.PI,'#ffedd5','#9a3412');

  /* Kaufbare Möbel (Shop) – erst sichtbar, wenn gekauft */
  function shopGroup(id){const gr=new THREE.Group();gr.visible=false;g.add(gr);
    shopFurniture[id]=gr;return gr;}
  {const gr=shopGroup('gaming'); // Gaming-Setup im Spielzimmer
   box(gr,4.6,.2,1.8,MAT.dark,-6,F+.95,-9.5);
   [-1.35,0,1.35].forEach((x,i)=>{box(gr,1.45,.95,.1,MAT.black,-6+x,F+1.85,-10.05);
     sign(gr,['♞','🎮','🏎️'][i],1.1,.7,-6+x,F+1.85,-9.98,0,'#0f172a','#4ade80');});
   box(gr,1.9,.08,.65,M(0x9333ea,{emissive:0x7e22ce,emissiveIntensity:.8}),-6,F+1.1,-9.2);
   box(gr,1.15,.18,1.05,M(0xdc2626),-6,F+.65,-8.1);
   box(gr,1.15,1.6,.2,M(0x991b1b),-6,F+1.5,-7.65);
   cyl(gr,.09,.09,.65,MAT.chrome,-6,F+.32,-8.1,10);}
  {const gr=shopGroup('aquarium'); // Aquarium im Wohnzimmer
   box(gr,3.6,.9,1.3,MAT.wood,12.6,.75,2.5);
   box(gr,3.4,1.9,1.15,M(0x38bdf8,{transparent:true,opacity:.55,roughness:.1}),12.6,2.15,2.5);
   for(let i=0;i<6;i++)sph(gr,.22,M([0xf97316,0xfacc15,0xef4444][i%3]),
     11.4+i*.48,1.7+(i%3)*.45,2.5,1.5,.7,.6);
   sph(gr,.5,MAT.leaf,11.3,1.55,2.5,1,1.6,1);sph(gr,.4,MAT.leaf2,13.9,1.5,2.5,1,1.4,1);}
  {const gr=shopGroup('billard');gr.visible=true; // Billardtisch oben – immer spielbar mit E
   box(gr,5.8,.5,3.3,MAT.wood,-5,F+.82,7);
   box(gr,5.4,.35,2.9,M(0x166534,{roughness:1}),-5,F+1.05,7);
   // Banden + Taschen
   box(gr,5.9,.34,.28,M(0x14532d),-5,F+1.28,5.42);box(gr,5.9,.34,.28,M(0x14532d),-5,F+1.28,8.58);
   box(gr,.28,.34,3.3,M(0x14532d),-7.82,F+1.28,7);box(gr,.28,.34,3.3,M(0x14532d),-2.18,F+1.28,7);
   [[-7.7,5.55],[-5,5.5],[-2.3,5.55],[-7.7,8.45],[-5,8.5],[-2.3,8.45]].forEach(p=>
     cyl(gr,.3,.24,.3,MAT.black,p[0],F+1.3,p[1],16));
   [[-2.5,-1.35],[2.5,-1.35],[-2.5,1.35],[2.5,1.35]].forEach(p=>
     box(gr,.3,.85,.3,MAT.dark,-5+p[0],F+.42,7+p[1]));
   sign(gr,'🎱 BILLARD · E',4.6,1,-5,F+3.4,5.28,0,'#14532d','#ffffff');
   // Queue-Ständer an der Wand
   box(gr,.18,2.6,.18,MAT.wood,-8.6,F+1.3,7);
   for(let i=0;i<3;i++){const q=cyl(gr,.045,.06,3,M(0xd6a35c),-8.35,F+1.55,6.2+i*.8,8);q.rotation.z=.18;}
   collide(81,97,6.2,3.7,5,7);}
  {const gr=shopGroup('pflanzen'); // Große Pflanzen
   [[-13,12],[13,12],[-13,-13]].forEach(p=>{
     cyl(gr,.65,.85,1.1,M(0x8a5a3b),p[0],.85,p[1],14);
     sph(gr,1.25,MAT.leaf,p[0],2.5,p[1]);sph(gr,.9,MAT.leaf2,p[0]+.7,2,p[1]+.4);});}
  {const gr=shopGroup('whirlpool'); // Whirlpool auf dem Balkon
   cyl(gr,1.55,1.7,1,MAT.white,8,5.7,16.8,24);
   cyl(gr,1.35,1.35,.18,MAT.water,8,6.22,16.8,24);
   for(let i=0;i<7;i++)sph(gr,.16,MAT.white,8+rand(-.9,.9),6.38,16.8+rand(-.9,.9));}
})();

/* ---------- Seehafen: Meer, Berge, Schiffe, Kräne, Leuchtturm ---------- */
function makeShip(x,z,ry,color,type){
  const g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=ry;world.add(g);
  const hullMat=M(color,{roughness:.45,metalness:.25});
  if(type==='sail'){
    box(g,3.4,1.5,11,MAT.white,0,.85,0);
    const bow=cone(g,1.65,4.2,MAT.white,0,.85,7.2,4);bow.rotation.x=Math.PI/2;bow.rotation.y=Math.PI/4;
    box(g,3.7,.28,11.4,M(0x0ea5e9),0,1.72,0);
    box(g,2.2,1.1,3.4,MAT.wood,0,2.25,-.6);
    cyl(g,.09,.12,10.5,MAT.dark,0,6.6,.8,10);
    const sailGeo=new THREE.BufferGeometry();
    sailGeo.setAttribute('position',new THREE.BufferAttribute(new Float32Array([
      0,2.2,1, 0,11.2,1, 0,2.5,-4.4]),3));
    sailGeo.computeVertexNormals();
    const sail=new THREE.Mesh(sailGeo,new THREE.MeshStandardMaterial({
      color:0xffffff,side:THREE.DoubleSide,roughness:.9}));
    sail.castShadow=true;g.add(sail);
    const sail2=sail.clone();sail2.scale.set(1,.72,-.72);sail2.position.z=1.4;g.add(sail2);
    sign(g,'SEGEL',2.6,.8,0,1.05,-5.62,Math.PI,'#075985','#ffffff');
  }else if(type==='tug'){
    box(g,6.5,2.8,15,hullMat,0,1.35,0);
    const bow=cone(g,3.1,5.5,hullMat,0,1.35,9.8,4);bow.rotation.x=Math.PI/2;bow.rotation.y=Math.PI/4;
    box(g,6.9,.45,15.4,MAT.black,0,2.9,0);
    box(g,4.6,3.4,5.4,MAT.white,0,4.7,-.6);
    box(g,4.8,1.25,5.6,MAT.window,0,5.7,-.6);
    cyl(g,.75,.9,4.6,MAT.black,0,7.6,-3.6,16);
    cyl(g,.82,.82,.7,MAT.red,0,9.55,-3.6,16);
    for(let i=0;i<5;i++){[-3.45,3.45].forEach(xx=>{
      const tire=new THREE.Mesh(new THREE.TorusGeometry(.62,.2,10,20),MAT.tire);
      tire.position.set(xx,1.55,-5+i*2.6);tire.rotation.y=Math.PI/2;g.add(tire);});}
    sign(g,'SCHLEPPER',4.4,1,0,2.15,-7.62,Math.PI,'#7f1d1d','#ffffff');
  }else{ // Frachtschiff / Containerschiff
    box(g,13,5,46,hullMat,0,2.2,0);
    const bow=cone(g,6.2,13,hullMat,0,2.2,29,4);bow.rotation.x=Math.PI/2;bow.rotation.y=Math.PI/4;
    box(g,13.5,.7,46.5,M(0x334155),0,4.95,0);
    box(g,13.2,1.1,46.2,MAT.red,0,.35,0);
    // Brücke hinten
    box(g,10.5,9,7,MAT.white,0,9.4,-17.5);
    box(g,10.8,1.8,7.3,MAT.window,0,12.6,-17.5);
    box(g,11.4,.5,8,M(0x1e3a5f),0,14.15,-17.5);
    cyl(g,1.25,1.45,6.5,M(0x1d4ed8),0,16.5,-20,18);
    cyl(g,1.32,1.32,1,MAT.white,0,19.4,-20,18);
    cyl(g,.12,.16,7,MAT.dark,0,17.5,-14.8,8);
    sph(g,.42,MAT.warmWindow,0,21.1,-14.8);
    // Containerstapel
    const cols=[0xdc2626,0x2563eb,0x16a34a,0xf59e0b,0x9333ea,0x0ea5e9];
    for(let row=0;row<4;row++)for(let col=0;col<2;col++){
      const levels=2+((row+col)%2);
      for(let lv=0;lv<levels;lv++){
        const c=box(g,5.2,2.55,8.6,M(cols[(row*2+col+lv)%6],{roughness:.55}),
          -3.05+col*6.1,6.55+lv*2.65,-7+row*9.4);
        for(let rib=-2;rib<=2;rib++)
          box(g,.14,2.35,.14,MAT.dark,c.position.x+rib*1.05,c.position.y,c.position.z+4.36);
      }
    }
    // Rettungsboot + Ankerwinde + Reling
    const life=sph(g,1,M(0xf97316),5.9,8.6,-17.5,1,1,2.6);
    cyl(g,1.1,1.1,4.5,MAT.dark,0,5.9,19.5,14).rotation.z=Math.PI/2;
    [-6.55,6.55].forEach(xx=>box(g,.16,1,45,MAT.chrome,xx,5.8,0));
    sign(g,type==='cargo2'?'SEE STERN':'VELOCITY',8.5,1.7,0,3.1,-23.15,Math.PI,'#082f49','#ffffff');
  }
  g.userData={baseY:0,phase:rand(0,6.28),amp:type==='sail'?.16:.07};
  animated.ships.push(g);return g;
}
function harborCrane(x,z,ry,color){
  const g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=ry;world.add(g);
  const mat=M(color,{roughness:.45,metalness:.45});
  [[-7,-5],[7,-5],[-7,5],[7,5]].forEach(p=>{
    box(g,1.15,27,1.15,mat,p[0],13.5,p[1]);
    box(g,2.4,1,2.4,MAT.dark,p[0],.5,p[1]);
  });
  box(g,16.5,1.5,1.2,mat,0,20,-5);box(g,16.5,1.5,1.2,mat,0,20,5);
  box(g,1.2,1.5,11.5,mat,-7,20,0);box(g,1.2,1.5,11.5,mat,7,20,0);
  // Ausleger über das Wasser (+z lokal) + Gegenausleger
  box(g,1.7,1.7,46,mat,0,28.5,10);
  box(g,1.3,1.3,18,mat,0,28.5,-13);
  box(g,6,5,6,M(0x334155),0,25.5,-19); // Gegengewicht/Maschinenhaus
  const tower=box(g,1.2,11,1.2,mat,0,33,-3);
  const cableMat=M(0x111827);
  const stay1=cyl(g,.07,.07,39,cableMat,0,33.5,13,6);stay1.rotation.x=1.18;
  const stay2=cyl(g,.07,.07,24,cableMat,0,33,-12,6);stay2.rotation.x=-1.05;
  // Führerhaus
  box(g,3.6,3,3.6,MAT.white,3.4,25.6,4);
  box(g,3.8,1.35,3.8,MAT.window,3.4,26.2,4);
  // Laufkatze + Seil + Container (animiert)
  const trolley=new THREE.Group();trolley.position.set(0,27.4,18);g.add(trolley);
  box(trolley,3.2,1.15,3.6,MAT.dark,0,0,0);
  const cable=box(trolley,.14,13,.14,MAT.black,0,-6.5,0);
  const hook=box(trolley,5.4,2.6,8.4,M(0xf59e0b,{roughness:.55}),0,-14.4,0);
  box(trolley,5.7,.35,8.7,MAT.dark,0,-12.95,0);
  collide(x,z,17,13);
  return{g,trolley,cable,hook,phase:rand(0,6)};
}
(function harbor(){
  // Meer (Süden) mit animierter Wassertextur
  animated.seaTex=TEX.sea;
  const seaMat=M(0xffffff,{map:TEX.sea,roughness:.18,metalness:.08});
  plane(world,980,390,seaMat,0,.01,428);
  // Sandstrand links/rechts + Wellenlinien
  plane(world,190,26,M(0xe7cf9f,{roughness:1}),-255,.02,244,.06);
  plane(world,190,26,M(0xe7cf9f,{roughness:1}),255,.02,244,-.06);
  for(let i=0;i<26;i++){
    const w=plane(world,rand(7,16),.32,M(0xffffff,{transparent:true,opacity:.72}),
      rand(-330,330),.055,rand(240,430));
    w.userData={x:w.position.x,phase:rand(0,6)};animated.waves.push(w);
  }
  // Berge rund ums Meer + Schnee
  [[-300,355,125,105],[-175,445,155,135],[-25,500,175,150],[140,455,150,128],
   [300,360,128,108],[-355,235,105,88],[355,235,105,88]].forEach(m=>{
    cone(world,m[2],m[3],M(0x5f7f6d,{roughness:1}),m[0],m[3]/2-8,m[1],8);
    cone(world,m[2]*.34,m[3]*.34,MAT.white,m[0],m[3]-8-m[3]*.17,m[1],8);
  });
  // Kai / Hafenbecken
  plane(world,370,58,MAT.concrete,0,.07,204);
  plane(world,370,5,M(0x475569),0,.11,230.5);
  for(let x=-176;x<=176;x+=16){
    cyl(world,.42,.52,1.15,MAT.dark,x,.58,229.5,12);
    sph(world,.34,MAT.gold,x,1.25,229.5);
  }
  sign(world,'⚓ SEEHAFEN',24,3.4,0,8.6,181.5,0,'#082f49','#7dd3fc');
  box(world,1,8.6,1,MAT.dark,-11,4.3,181.8);box(world,1,8.6,1,MAT.dark,11,4.3,181.8);
  // Lagerhäuser + Hafenbüro + Café
  building(-120,193,42,24,15,0xdbeafe,0,{flat:true,scale:1.18,shop:'HAFEN LAGER',shopColor:0x2563eb});
  building(120,193,42,24,15,0xfde68a,0,{flat:true,scale:1.18,shop:'CONTAINER',shopColor:0xf59e0b});
  building(-58,187,28,18,13,0xffffff,0,{scale:1.18,shop:'HAFEN CAFÉ',shopColor:0x16a34a});
  building(58,187,28,18,14,0xe0e7ff,0,{flat:true,scale:1.18,shop:'HAFEN BÜRO',shopColor:0x9333ea});
  // Containerstapel am Kai
  const cols=[0xdc2626,0x2563eb,0x16a34a,0xf59e0b,0x9333ea,0x0ea5e9,0xec4899];
  [[-150,218],[-136,218],[-150,206],[136,218],[150,218],[150,206],[-82,220],[82,220]].forEach((p,i)=>{
    const levels=2+(i%3);
    for(let lv=0;lv<levels;lv++){
      box(world,12,2.7,5.4,M(cols[(i+lv)%7],{roughness:.55}),p[0],1.45+lv*2.8,p[1]);
      for(let rib=-5;rib<=5;rib+=2)
        box(world,.18,2.45,.18,MAT.dark,p[0]+rib,1.45+lv*2.8,p[1]+2.78);
    }
    collide(p[0],p[1],12.5,6);
  });
  // Kräne (Ausleger über Schiffe)
  animated.crane=harborCrane(-38,219,0,0xf59e0b);
  harborCrane(42,219,0,0x2563eb);
  // Schiffe am Kai + Segelboote + Schlepper
  makeShip(-38,262,Math.PI/2,0x1e40af,'cargo');
  makeShip(48,264,Math.PI/2,0x991b1b,'cargo2');
  makeShip(-112,258,Math.PI/2,0xdc2626,'tug');
  makeShip(118,256,-Math.PI/2,0xffffff,'sail');
  makeShip(140,278,-Math.PI/2,0xffffff,'sail');
  makeShip(-150,292,.5,0xffffff,'sail');
  makeShip(185,330,-.7,0xffffff,'sail');
  // Pier in der Mitte + Leuchtturm
  plane(world,17,62,MAT.concrete,0,.14,261);
  plane(world,1,62,MAT.yellow,-7.8,.18,261);plane(world,1,62,MAT.yellow,7.8,.18,261);
  for(let z=238;z<=286;z+=12){lamp(-7,z);lamp(7,z);
    cyl(world,.38,.48,1.1,MAT.dark,-8,.55,z+5,10);cyl(world,.38,.48,1.1,MAT.dark,8,.55,z+5,10);}
  bench(-4.5,252,Math.PI/2);bench(4.5,268,-Math.PI/2);
  sign(world,'PIER · LEUCHTTURM →',13,1.7,0,4.4,236,0,'#075985','#ffffff');
  box(world,.7,4.4,.7,MAT.dark,-5.8,2.2,236.3);box(world,.7,4.4,.7,MAT.dark,5.8,2.2,236.3);
  // Felsen + Leuchtturm rot/weiß
  [[13,286],[18,292],[10,294],[20,284]].forEach(p=>
    sph(world,rand(2.2,3.6),M(0x64748b,{roughness:1}),p[0],.4,p[1],1,.55,1));
  const lh=new THREE.Group();lh.position.set(15,0,289);world.add(lh);
  cyl(lh,3.6,4.3,2,MAT.concrete,0,1,0,24);
  for(let i=0;i<5;i++)
    cyl(lh,2.55-i*.18,2.85-i*.18,4.4,i%2?MAT.white:MAT.red,0,4.2+i*4.4,0,24);
  cyl(lh,3.15,3.15,.55,MAT.dark,0,24.55,0,24);
  for(let i=0;i<10;i++){const a=i/10*Math.PI*2;
    cyl(lh,.07,.07,1.25,MAT.dark,Math.cos(a)*2.95,25.4,Math.sin(a)*2.95,6);}
  cyl(lh,1.85,1.85,2.7,MAT.warmWindow,0,26.2,0,20);
  cone(lh,2.65,2.6,M(0x1e3a5f),0,28.8,0,22);
  sph(lh,.42,MAT.gold,0,30.35,0);
  box(lh,1.25,2.5,.18,M(0x5b3a24,{map:TEX.wood}),0,3.1,-3.05);
  sign(lh,'LEUCHTTURM',6.5,1.25,0,7.4,-3.35,Math.PI,'#7f1d1d','#ffffff');
  const beamGroup=new THREE.Group();beamGroup.position.set(15,26.2,289);world.add(beamGroup);
  const beam=new THREE.Mesh(new THREE.ConeGeometry(7,72,24,1,true),
    new THREE.MeshBasicMaterial({color:0xfff3b0,transparent:true,opacity:.24,
      side:THREE.DoubleSide,depthWrite:false}));
  beam.rotation.z=Math.PI/2;beam.position.x=36;beamGroup.add(beam);
  const beamLight=new THREE.PointLight(0xffe9a8,1.15,85);
  beamLight.position.set(15,26.2,289);world.add(beamLight);
  animated.lighthouseBeam=beamGroup;
  collide(15,289,8.5,8.5);
  // Wasser-Kanten: Kai-Ende sperren, Pier offen lassen
  collide(-96,233.5,176,2);collide(96,233.5,176,2);
  collide(-9.2,261,1.6,62);collide(9.2,261,1.6,62);collide(0,293,19,2);
  // Möwen
  for(let i=0;i<9;i++){
    const gull=new THREE.Group();
    sph(gull,.42,MAT.white,0,0,0,1,.72,1.7);
    sph(gull,.3,MAT.white,0,.22,.72);
    cone(gull,.13,.55,M(0xf59e0b),0,.2,1.18,8).rotation.x=Math.PI/2;
    const wl=box(gull,2.4,.08,.75,MAT.white,-1.25,.18,0);
    const wr=box(gull,2.4,.08,.75,MAT.white,1.25,.18,0);
    gull.userData={cx:rand(-130,130),cz:rand(245,330),r:rand(18,55),
      h:rand(17,34),speed:rand(.18,.34)*(i%2?1:-1),phase:rand(0,6),wl,wr};
    world.add(gull);animated.gulls.push(gull);
  }
  // Palmen / Bäume + Fahnen am Kai
  [-165,-92,92,165].forEach(x=>tree(x,184,1.15));
  [-70,-24,24,70].forEach((x,i)=>{
    cyl(world,.09,.13,8.5,MAT.dark,x,4.25,184,8);
    const flag=box(world,3.2,1.7,.08,M(cols[i%7]),x+1.65,7.55,184);
    animated.flags.push(flag);
  });
  for(let x=-150;x<=150;x+=30)if(Math.abs(x)>18)lamp(x,198);
})();

/* ---------- Boot fahren im Seehafen ---------- */
const boats=[];
function makeBoat(x,z,heading,color,name){
  const g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=heading;world.add(g);
  const paint=M(color,{roughness:.3,metalness:.3});
  box(g,3.2,1.15,8.6,paint,0,.75,0);
  const bow=cone(g,1.55,3.6,paint,0,.75,5.9,4);bow.rotation.x=Math.PI/2;bow.rotation.y=Math.PI/4;
  box(g,3.45,.3,8.9,MAT.white,0,1.42,0);
  box(g,2.7,.22,6.8,MAT.wood,0,1.55,-.4);              // Deck
  box(g,2.5,1.5,2.6,MAT.white,0,2.35,.9);              // Kabine
  box(g,2.65,.75,2.75,MAT.window,0,2.75,.9);
  box(g,2.8,.18,3,MAT.dark,0,3.2,.9);
  box(g,1.7,.9,.35,MAT.dark,0,1.95,-1.15);             // Steuerstand
  const wheel=new THREE.Mesh(new THREE.TorusGeometry(.34,.05,10,24),MAT.black);
  wheel.position.set(0,2.35,-.9);wheel.rotation.x=-.5;g.add(wheel);
  [-.75,.75].forEach(xx=>{box(g,.95,.55,1.7,M(0x7c2d3e),xx,1.9,-2.6);
    box(g,.95,.8,.22,M(0x662534),xx,2.25,-3.35);});    // Sitze hinten
  box(g,2.2,.5,1.1,M(0x31556e),0,1.85,-4.15);          // Heckbank
  cyl(g,.07,.09,3.4,MAT.chrome,0,3.4,-3.9,8);          // Mast
  const flag=box(g,1.15,.65,.06,M(0xf59e0b),.62,4.75,-3.9);animated.flags.push(flag);
  [-1.35,1.35].forEach(xx=>{                            // Rettungsringe + Fender
    const ring=new THREE.Mesh(new THREE.TorusGeometry(.42,.14,10,22),M(0xf97316));
    ring.position.set(xx,2.1,.9);ring.rotation.y=Math.PI/2;g.add(ring);
    cyl(g,.24,.24,1,MAT.tire,xx*1.28,.85,2.6,12);cyl(g,.24,.24,1,MAT.tire,xx*1.28,.85,-2.4,12);});
  box(g,.75,1.15,.5,MAT.dark,0,.75,-4.75);              // Außenbordmotor
  box(g,.85,.22,.6,MAT.red,0,1.42,-4.75);
  sph(g,.2,MAT.warmWindow,0,3.45,2.1);
  sign(g,name.toUpperCase(),3,.75,0,1.02,-4.42,Math.PI,'#082f49','#ffffff');
  const wake=plane(g,3.6,7,M(0xffffff,{transparent:true,opacity:0}),0,.06,-8);
  g.userData={kind:'boat',name:name,color:color,speed:0,heading:heading,wheel:wheel,wake:wake,
    baseY:0,phase:rand(0,6.28)};
  boats.push(g);return g;
}
(function boatsAtPier(){
  // Steg östlich vom Pier + zwei fahrbare Boote
  plane(world,9,34,MAT.wood,13.5,.16,256);
  plane(world,9,26,MAT.wood,-13.5,.16,260);
  for(let z=242;z<=272;z+=6){cyl(world,.24,.3,1.2,MAT.trunk,17.6,.3,z,8);
    cyl(world,.24,.3,1.2,MAT.trunk,-17.6,.3,z+2,8);}
  sign(world,'⛵ BOOT FAHREN · E',11,1.6,13.5,3.8,238.5,0,'#075985','#ffffff');
  box(world,.6,3.8,.6,MAT.dark,8.8,1.9,238.8);box(world,.6,3.8,.6,MAT.dark,18.2,1.9,238.8);
  makeBoat(20.5,252,0,0x0ea5e9,'Mein Boot');
  makeBoat(-20.5,258,0,0xdc2626,'Rotes Boot');
})();

/* ---------- Flugzeuge ---------- */
const planes=[];
function makePlane(type,color,name){
  const g=new THREE.Group();
  const big=type==='jet',fighter=type==='fighter',prop=type==='prop';
  const L=big?30:fighter?15:11, R=big?2.15:fighter?1.05:1.0;
  const bodyMat=M(color,{roughness:.32,metalness:.35});
  const fus=cyl(g,R,R*.92,L,bodyMat,0,0,0,26);fus.rotation.x=Math.PI/2;
  const nose=sph(g,R,bodyMat,0,0,L/2,1,1,1.55);
  const tailCone=cone(g,R*.82,L*.28,bodyMat,0,.25,-L/2-L*.1,22);
  tailCone.rotation.x=-Math.PI/2;
  // Cockpitfenster + Passagierfenster + Streifen
  box(g,R*1.25,R*.55,.18,MAT.window,0,R*.42,L/2+R*.72);
  box(g,R*2.03,R*.32,L*.72,M(0x1d4ed8,{roughness:.4}),0,-R*.12,0);
  if(big)for(let i=0;i<16;i++)[-1,1].forEach(s=>
    box(g,.08,.42,.62,MAT.window,s*(R+.02),R*.38,L*.34-i*1.55));
  // Flügel
  const wingSpan=big?29:fighter?11:13,wingZ=big?-1:fighter?-2.2:.4;
  const wing=box(g,wingSpan,.22,big?4.6:2.5,bodyMat,0,-R*.28,wingZ);
  wing.rotation.z=0;
  [-1,1].forEach(s=>{
    const tip=box(g,.22,1.25,1.6,M(0x1d4ed8),s*wingSpan/2,.35,wingZ-.4);
    tip.rotation.z=s*-.18;
    // Höhenleitwerk
    box(g,big?5.2:2.6,.16,big?1.8:1.25,bodyMat,s*(big?2.8:1.5),R*.75,-L/2-L*.16);
  });
  const fin=box(g,.24,big?5.6:2.8,big?4.2:2.4,M(0x1d4ed8),0,R+ (big?2.2:1.15),-L/2-L*.14);
  fin.rotation.x=-.22;
  sign(g,big?'VR AIR':fighter?'VR JET':'VR FLY',big?5:2.6,big?1.25:.7,
    R+.06,R*.25,L*.18,Math.PI/2,'#ffffff','#1d4ed8');
  // Triebwerke / Propeller
  const props=[];
  if(prop){
    const hub=cone(g,.34,.8,MAT.dark,0,0,L/2+R*1.55,14);hub.rotation.x=Math.PI/2;
    const pg=new THREE.Group();pg.position.set(0,0,L/2+R*1.48);g.add(pg);
    box(pg,.24,4.7,.09,MAT.dark,0,0,0);box(pg,4.7,.24,.09,MAT.dark,0,0,0);
    props.push(pg);
  }else{
    const engines=big?[-8.5,8.5]:[0];
    engines.forEach(x=>{
      const e=cyl(g,big?1.05:.72,big?.92:.6,big?4.6:3.2,MAT.dark,x,big?-1.65:0,
        big?wingZ+1.2:-L/2-1.2,22);e.rotation.x=Math.PI/2;
      const intake=cyl(g,big?.88:.55,big?.88:.55,.18,M(0x38bdf8,{emissive:0x0369a1,emissiveIntensity:.5}),
        x,big?-1.65:0,(big?wingZ+1.2:-L/2-1.2)+(big?2.35:1.65),22);
      intake.rotation.x=Math.PI/2;
    });
  }
  // Fahrwerk
  const gear=new THREE.Group();g.add(gear);
  const gearY=-(R+ (big?1.55:1.05));
  [[0,L*.34],[-R*1.15,-L*.08],[R*1.15,-L*.08]].forEach(p=>{
    cyl(gear,.11,.11,Math.abs(gearY)+.4,MAT.chrome,p[0],gearY/2-.2,p[1],8);
    const wh=cyl(gear,big?.62:.42,big?.62:.42,big?.42:.3,MAT.tire,p[0],gearY,p[1],20);
    wh.rotation.z=Math.PI/2;
    const hub=cyl(gear,big?.3:.2,big?.3:.2,big?.45:.33,MAT.chrome,p[0],gearY,p[1],14);
    hub.rotation.z=Math.PI/2;
  });
  /* Cockpit-Innenraum (GeoFS-Gefühl): Panel, Instrumente, Steuerhorn, Sitze */
  const cockpit=new THREE.Group();cockpit.position.set(0,R*.18,L/2-R*.55);g.add(cockpit);
  box(cockpit,R*1.72,R*1.05,.32,M(0x1f2937),0,-R*.12,.72);
  const gaugeCols=[0x38bdf8,0x4ade80,0xfacc15,0xffffff,0xf97316,0x38bdf8];
  for(let i=0;i<6;i++){
    const gx=-R*.62+(i%3)*R*.62,gy=R*.22-Math.floor(i/3)*R*.58;
    const dial=cyl(cockpit,R*.24,R*.24,.07,M(0x0b1220,{emissive:gaugeCols[i],emissiveIntensity:.28}),
      gx,gy,.52,24);dial.rotation.x=Math.PI/2;
    const needle=box(cockpit,.045,R*.34,.04,MAT.white,gx,gy,.47);
    needle.rotation.z=rand(-1,1);
  }
  box(cockpit,R*.72,R*.48,.08,M(0x082f49,{emissive:0x0284c7,emissiveIntensity:.8}),0,-R*.48,.5);
  [-R*.48,R*.48].forEach(x=>{
    const yoke=new THREE.Group();yoke.position.set(x,-R*.48,.28);cockpit.add(yoke);
    cyl(yoke,.055,.055,.65,MAT.dark,0,0,-.2,8).rotation.x=Math.PI/2;
    const rim=new THREE.Mesh(new THREE.TorusGeometry(R*.27,.05,10,24),MAT.black);
    rim.position.z=.18;yoke.add(rim);
    box(cockpit,R*.62,R*.95,.28,M(0x334155),x,-R*.62,-R*1.05);
    box(cockpit,R*.62,.24,R*.75,M(0x475569),x,-R*1.05,-R*.72);
  });
  box(cockpit,R*.34,.5,R*1.15,M(0x111827),0,-R*.82,-R*.35);
  const lever=cyl(cockpit,.045,.045,.75,MAT.chrome,0,-R*.42,-R*.2,8);lever.rotation.x=-.5;
  sph(cockpit,.11,MAT.red,0,-R*.18,-R*.38);
  g.userData={kind:'plane',type,name,color:color,speed:0,throttle:0,pitch:0,roll:0,heading:0,
    gearDown:true,gear,props,cockpit,groundY:Math.abs(gearY)+(big?.62:.42),R,L};
  world.add(g);planes.push(g);return g;
}
function placePlane(p,x,z,heading){
  p.position.set(x,p.userData.groundY,z);
  p.userData.heading=heading;p.rotation.set(0,heading,0);
}

/* ---------- Flughafen ---------- */
const airportPos=new THREE.Vector3(330,0,0);
(function airport(){
  const g=new THREE.Group();world.add(g);
  plane(g,250,470,M(0x6f9e57,{map:TEX.grass}),345,.015,0);
  plane(g,120,300,MAT.concrete,292,.04,0);       // Vorfeld
  // Startbahn (Nord-Süd, x=390)
  plane(g,30,430,MAT.asphalt,390,.06,0);
  for(let z=-205;z<=205;z+=16)plane(g,.65,8,MAT.white,390,.09,z);
  plane(g,.55,430,MAT.white,376,.085,0);plane(g,.55,430,MAT.white,404,.085,0);
  for(const end of[-1,1])for(let i=-2;i<=2;i++)
    plane(g,2.2,15,MAT.white,390+i*5,.09,end*198);
  sign(g,'36',9,5,390,.12,-182,0,'#222222','#ffffff').rotation.x=-Math.PI/2;
  sign(g,'18',9,5,390,.12,182,Math.PI,'#222222','#ffffff').rotation.x=-Math.PI/2;
  // Rollwege + Lichter
  plane(g,105,15,MAT.asphalt,338,.055,-105);plane(g,105,15,MAT.asphalt,338,.055,105);
  for(let z=-210;z<=210;z+=18)[373,407].forEach(x=>sph(g,.34,MAT.warmWindow,x,.45,z));
  for(let x=292;x<=382;x+=18){sph(g,.3,M(0x38bdf8,{emissive:0x0284c7,emissiveIntensity:1}),x,.4,-96);
    sph(g,.3,M(0x38bdf8,{emissive:0x0284c7,emissiveIntensity:1}),x,.4,114);}
  // Terminal mit Glasfront
  const term=new THREE.Group();term.position.set(258,0,-55);g.add(term);
  box(term,28,13,78,M(0xdbe7f0),0,6.5,0);
  box(term,30,1.2,82,M(0x31556e),0,13.5,0);
  box(term,1,8.5,70,MAT.glass,14.2,5.2,0);
  for(let i=0;i<9;i++)box(term,.25,8.5,.35,MAT.chrome,14.8,5.2,-32+i*8);
  sign(term,'FLUGHAFEN',24,3.4,14.9,11.4,0,Math.PI/2,'#12355b','#ffffff');
  sign(term,'TERMINAL 1',15,2.2,14.9,8.9,0,Math.PI/2,'#0ea5e9','#ffffff');
  collide(258,-55,30,80);
  // Tower
  const tw=new THREE.Group();tw.position.set(272,0,42);g.add(tw);
  cyl(tw,3.2,4.4,30,M(0xe5edf4),0,15,0,18);
  cyl(tw,6.4,5.2,4.6,MAT.glass,0,32,0,8);
  cyl(tw,7,7,.8,M(0x31556e),0,34.7,0,8);
  cyl(tw,.12,.12,7,MAT.chrome,0,38.5,0,8);sph(tw,.42,MAT.red,0,42.2,0);
  collide(272,42,9,9);
  // Hangars / Flugzeug-Garagen
  [-128,128].forEach((z,hi)=>{
    const hg=new THREE.Group();hg.position.set(262,0,z);g.add(hg);
    box(hg,42,15,54,M(0x8fa6b8),0,7.5,0);
    const roof=cyl(hg,21,21,54,M(0x5f7d94),0,15,0,24);
    roof.rotation.x=Math.PI/2;roof.scale.y=1;roof.scale.x=1;
    box(hg,1,11,42,M(0x334155),21.2,5.5,0);
    for(let i=0;i<7;i++)box(hg,.25,11,.5,MAT.chrome,21.8,5.5,-18+i*6);
    sign(hg,hi?'HANGAR 2':'HANGAR 1',17,2.8,21.9,13,0,Math.PI/2,'#12355b','#ffffff');
    collide(262,z,44,56);
  });
  // Windsack, Radar, Tankwagen, Gepäckwagen
  cyl(g,.09,.12,8,MAT.chrome,352,4,-145,8);
  const sock=cone(g,.85,4.2,M(0xf97316),354.2,7.7,-145,14);sock.rotation.z=Math.PI/2;
  animated.windsock=sock;
  cyl(g,1.1,1.5,9,MAT.concrete,282,4.5,82,14);
  sph(g,3.4,MAT.white,282,11,82,1,.78,1);
  placeCar(makeCar(0xf8fafc,{name:'Flughafen-Auto',suv:true}),300,58,Math.PI/2);
  // Flugzeug-Haufen: viele geparkte Flugzeuge auf dem Vorfeld
  placePlane(makePlane('jet',0xf8fafc,'Großes Verkehrsflugzeug'),318,-72,Math.PI/2);
  placePlane(makePlane('jet',0xdbeafe,'Blaues Verkehrsflugzeug'),318,72,Math.PI/2);
  placePlane(makePlane('prop',0xf59e0b,'Propellerflugzeug'),306,-18,Math.PI/2);
  placePlane(makePlane('prop',0xdc2626,'Rotes Kleinflugzeug'),306,18,Math.PI/2);
  placePlane(makePlane('fighter',0x64748b,'Düsenjäger'),326,-132,Math.PI/2);
  placePlane(makePlane('fighter',0x334155,'Schneller Jet'),326,132,Math.PI/2);
  placePlane(makePlane('prop',0x16a34a,'Grünes Sportflugzeug'),292,-132,0);
  placePlane(makePlane('jet',0xfde68a,'Goldenes Flugzeug'),292,142,0);
  // Startbereites Flugzeug auf der Bahn (Nase nach Norden = -z)
  placePlane(makePlane('prop',0xffffff,'Startflugzeug'),390,150,Math.PI);
  for(let i=0;i<18;i++)tree(rand(235,455),rand(-225,225),rand(.8,1.3));
})();

/* Geparkte Autos in den neuen Staedten (fremd = klauen geht, Polizei kommt) */
CITIES.slice(1).forEach((city,ci)=>{
  const cols=[0x334155,0x991b1b,0x1d4ed8,0x365314,0x713f12,0x581c87,0x0f766e,0xb45309];
  [[-72,34.6,Math.PI/2],[-8,25.4,-Math.PI/2],[42,34.6,Math.PI/2],
   [-34.6,-48,0],[25.4,8,Math.PI],[-72,-25.4,-Math.PI/2]].forEach((p,i)=>{
    placeCar(makeCar(cols[(ci*3+i)%cols.length],
      {name:'Auto in der '+city.name,suv:i%3===2}),
      city.x+p[0],city.z+p[1],p[2]);});
});
/* Grasbueschel + Blumen als InstancedMesh (tausende, fast keine CPU) */
(function grassAndFlowers(){
  const spots=[];
  const roadOff=[-90,-30,30,90];
  CITIES.forEach(city=>{
    let tries=0;
    while(spots.length<(IS_TOUCH?1500:3400)*(CITIES.indexOf(city)+1)/CITIES.length&&tries<9000){
      tries++;
      const x=city.x+rand(-108,108),z=city.z+rand(-108,108);
      const lx=x-city.x,lz=z-city.z;
      if(roadOff.some(o=>Math.abs(lx-o)<8.5||Math.abs(lz-o)<8.5))continue;
      if(Math.hypot(lx,lz)<27)continue;
      if(Math.hypot(x-city.houseX,z-city.houseZ)<19)continue;
      spots.push([x,z]);
    }
  });
  const dummy=new THREE.Object3D();
  const grass=new THREE.InstancedMesh(
    new THREE.ConeGeometry(.34,.85,6),M(0x4e9440,{roughness:1}),spots.length);
  spots.forEach((p,i)=>{
    dummy.position.set(p[0],.4,p[1]);
    dummy.rotation.set(rand(-.14,.14),rand(0,6.28),rand(-.14,.14));
    const s=rand(.7,1.7);dummy.scale.set(s,s*rand(.8,1.5),s);
    dummy.updateMatrix();grass.setMatrixAt(i,dummy.matrix);
    if(grass.setColorAt)grass.setColorAt(i,
      new THREE.Color().setHSL(.29+Math.random()*.05,.55,.3+Math.random()*.16));
  });
  grass.instanceMatrix.needsUpdate=true;
  if(grass.instanceColor)grass.instanceColor.needsUpdate=true;
  world.add(grass);
  const flowerSpots=spots.filter((p,i)=>i%5===0);
  const flowers=new THREE.InstancedMesh(
    new THREE.SphereGeometry(.17,8,6),M(0xffffff,{roughness:.7}),flowerSpots.length);
  const fcols=[0xec4899,0xfacc15,0xffffff,0xa855f7,0xef4444];
  flowerSpots.forEach((p,i)=>{
    dummy.position.set(p[0]+rand(-.5,.5),.42,p[1]+rand(-.5,.5));
    dummy.rotation.set(0,0,0);dummy.scale.set(1,1,1);dummy.updateMatrix();
    flowers.setMatrixAt(i,dummy.matrix);
    if(flowers.setColorAt)flowers.setColorAt(i,new THREE.Color(fcols[i%fcols.length]));
  });
  flowers.instanceMatrix.needsUpdate=true;
  if(flowers.instanceColor)flowers.instanceColor.needsUpdate=true;
  world.add(flowers);
})();

/* ---------- Spieler & Steuerung ---------- */
const player=new THREE.Group();scene.add(player);
const playerMats={shirt:M(0x2563eb),cap:M(0xdc2626),pants:M(0x1f2937),skin:M(0xf2c49b),hair:M(0x4a2c14),shoes:M(0xffffff)};
(function buildPlayer(){
  cyl(player,.34,.42,1.05,playerMats.shirt,0,1.05,0,14);
  sph(player,.34,playerMats.skin,0,1.92,0);
  player.userData.hairStyles={};
  const capG=new THREE.Group();player.add(capG);player.userData.hairStyles.cap=capG;
  sph(capG,.37,playerMats.cap,0,2.03,0,1,.55,1);
  box(capG,.55,.08,.5,playerMats.cap,0,1.98,.38);
  const spikeG=new THREE.Group();player.add(spikeG);player.userData.hairStyles.spiky=spikeG;
  sph(spikeG,.36,playerMats.hair,0,2.05,-.03,1,.6,1);
  for(let i=0;i<7;i++){const c=cone(spikeG,.11,.42,playerMats.hair,-.27+i*.09,2.38,(i%2?.08:-.08),8);c.rotation.z=(i-3)*.14;}
  const longG=new THREE.Group();player.add(longG);player.userData.hairStyles.long=longG;
  sph(longG,.37,playerMats.hair,0,2.04,-.04,1,.62,1);
  box(longG,.68,1.05,.22,playerMats.hair,0,1.55,-.3);
  box(longG,.18,.85,.18,playerMats.hair,-.36,1.62,.05);box(longG,.18,.85,.18,playerMats.hair,.36,1.62,.05);
  const mohG=new THREE.Group();player.add(mohG);player.userData.hairStyles.mohawk=mohG;
  box(mohG,.16,.55,.78,playerMats.hair,0,2.38,0);
  player.userData.hairStyles.bald=new THREE.Group();player.add(player.userData.hairStyles.bald);
  player.userData.arms=[];
  [-.48,.48].forEach(x=>{
    const arm=cyl(player,.13,.13,.95,playerMats.shirt,x,1.12,0,10);arm.rotation.z=x>0?-.18:.18;player.userData.arms.push(arm);
    sph(player,.15,playerMats.skin,x*1.18,.62,0);
  });
  player.userData.legs=[];
  [-.2,.2].forEach(x=>{
    const leg=new THREE.Group();leg.position.set(x,.62,0);player.add(leg);
    cyl(leg,.16,.14,.62,playerMats.pants,0,-.3,0,10);
    box(leg,.3,.16,.55,playerMats.shoes,0,-.62,.1);
    player.userData.legs.push(leg);
  });
})();
const state={
  started:false,mode:'walk',vehicle:null,cameraMode:0,
  pos:new THREE.Vector3(0,0,17),velY:0,onGround:true,
  yaw:0,pitch:.32,zoom:11,heading:Math.PI,walkPhase:0
};
player.position.copy(state.pos);
const keys={};
addEventListener('keydown',e=>{
  if(e.target&&(e.target.tagName==='INPUT'||e.target.tagName==='TEXTAREA'))return;
  if(state.timeLocked)return;
  if(window.__vrPcOpen||window.__vrLookOpen){if(e.code==='Escape'&&window.__vrClosePanels)window.__vrClosePanels();return;}
  keys[e.code]=true;
  if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code))e.preventDefault();
  if(e.code==='KeyE')tryEnter();
  if(e.code==='Space'&&state.mode==='basketball'&&window.__vrBasketballShoot)window.__vrBasketballShoot();
  if(e.code==='Space'&&state.mode==='tennis'&&window.__vrTennisHit)window.__vrTennisHit();
  if(e.code==='KeyF'&&window.__vrFamilyFollow)window.__vrFamilyFollow();
  if(e.code==='KeyQ'&&window.__vrToggleDoor)window.__vrToggleDoor();
  if(e.code==='KeyR'&&state.mode==='billard'&&window.__vrBillardReset)window.__vrBillardReset();
  if(e.code==='KeyX')exitVehicle();
  if(e.code==='KeyC')cycleCamera();
  if(e.code==='KeyT')toggleRemote();
  if(e.code==='KeyB')toggleShop();
  if(e.code==='KeyV')toggleFirstPerson();
  if(e.code==='KeyP'&&window.__vrOpenPC)window.__vrOpenPC();
  if(e.code==='KeyL'&&window.__vrToggleChat)window.__vrToggleChat();
  if(e.code==='KeyO'&&window.__vrOpenLook)window.__vrOpenLook();
  if(e.code==='KeyH'&&window.__vrToggleHelp)window.__vrToggleHelp();
  if(e.code==='KeyM'&&window.__vrToggleMap)window.__vrToggleMap();
  if(e.code==='Escape'){if(window.__vrToggleMap)window.__vrToggleMap(false);if(window.__vrToggleChat)window.__vrToggleChat(false);toggleShop(false);toggleTasks(false);if(window.__vrToggleHelp)window.__vrToggleHelp(false);if(window.__vrToggleProfiles)window.__vrToggleProfiles(false);}
  if(e.code==='KeyG'&&state.mode==='plane'&&state.vehicle){
    const u=state.vehicle.userData;u.gearDown=!u.gearDown;u.gear.visible=u.gearDown;
    message(u.gearDown?'Fahrwerk ausgefahren.':'Fahrwerk eingefahren.');
  }
});
addEventListener('keyup',e=>keys[e.code]=false);
const canvas=$('game');
/* 1 Finger/Maus ziehen = umsehen, 2 Finger = Pinch-Zoom (Tablet) */
const activePointers=new Map();let pinchDist=0;
canvas.addEventListener('pointerdown',e=>{
  activePointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  try{canvas.setPointerCapture(e.pointerId);}catch(err){}
  if(activePointers.size===2){const p=[...activePointers.values()];
    pinchDist=Math.hypot(p[0].x-p[1].x,p[0].y-p[1].y);}
});
canvas.addEventListener('pointermove',e=>{
  const prev=activePointers.get(e.pointerId);if(!prev)return;
  activePointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(activePointers.size===2){
    const p=[...activePointers.values()];
    const d=Math.hypot(p[0].x-p[1].x,p[0].y-p[1].y);
    if(pinchDist>0&&d>0)state.zoom=clamp(state.zoom*(pinchDist/d),4,42);
    pinchDist=d;return;
  }
  state.yaw-=(e.clientX-prev.x)*.005;
  state.pitch=clamp(state.pitch+(e.clientY-prev.y)*.004,-.25,1.25);
});
const endPointer=e=>{activePointers.delete(e.pointerId);if(activePointers.size<2)pinchDist=0;};
canvas.addEventListener('pointerup',endPointer);
canvas.addEventListener('pointercancel',endPointer);
canvas.addEventListener('wheel',e=>{state.zoom=clamp(state.zoom+e.deltaY*.02,4,42);},{passive:true});
document.addEventListener('gesturestart',e=>e.preventDefault());
function bindTouch(id,code,onDown){
  const el=$(id);if(!el)return;
  const on=e=>{e.preventDefault();try{el.setPointerCapture(e.pointerId);}catch(err){}
    el.classList.add('pressed');if(code)keys[code]=true;if(onDown)onDown();};
  const off=e=>{e.preventDefault();el.classList.remove('pressed');if(code)keys[code]=false;};
  el.addEventListener('pointerdown',on);el.addEventListener('pointerup',off);
  el.addEventListener('pointercancel',off);el.addEventListener('contextmenu',e=>e.preventDefault());
}
bindTouch('tUp','KeyW');bindTouch('tDown','KeyS');bindTouch('tLeft','KeyA');bindTouch('tRight','KeyD');
bindTouch('tRun','ShiftLeft');
bindTouch('tPitchUp','ArrowUp');bindTouch('tPitchDown','ArrowDown');
bindTouch('tJump','Space',()=>{
  if(state.mode==='basketball'&&window.__vrBasketballShoot)window.__vrBasketballShoot();
  if(state.mode==='tennis'&&window.__vrTennisHit)window.__vrTennisHit();});
bindTouch('tAction',null,()=>tryEnter());
bindTouch('tExit',null,()=>exitVehicle());
bindTouch('tCamera',null,()=>cycleCamera());
bindTouch('tDoor',null,()=>{if(window.__vrToggleDoor)window.__vrToggleDoor();});
bindTouch('tGear',null,()=>{
  if(state.mode==='plane'&&state.vehicle){const u=state.vehicle.userData;
    u.gearDown=!u.gearDown;u.gear.visible=u.gearDown;
    message(u.gearDown?'Fahrwerk ausgefahren.':'Fahrwerk eingefahren.');}});
$('panelToggle').addEventListener('click',()=>$('panel').classList.toggle('open'));
let msgTimer=null;
function message(t){
  $('message').textContent=t;$('message').style.opacity=1;
  clearTimeout(msgTimer);msgTimer=setTimeout(()=>$('message').style.opacity=.92,5000);
}
function nearestVehicle(){
  let best=null,bd=1e9;
  [...cars,...boats,...planes].forEach(v=>{
    const d=v.position.distanceTo(state.pos);
    if(v.userData.police)return;
    const limit=v.userData.kind==='plane'?(v.userData.type==='jet'?24:13):v.userData.kind==='boat'?8:7.5;
    if(d<limit&&d<bd){bd=d;best=v;}
  });
  return best;
}
function tryEnter(){
  if(state.mode==='billard'){if(window.__vrBillardShoot)window.__vrBillardShoot();return;}
  if(state.mode==='basketball'){if(window.__vrBasketballShoot)window.__vrBasketballShoot();return;}
  if(state.mode==='tennis'){if(window.__vrTennisHit)window.__vrTennisHit();return;}
  if(state.mode!=='walk')return;
  if(window.__vrTryInteract&&window.__vrTryInteract())return;
  if(window.__vrHandcuffed){message('🔒 Mit Handschellen kannst du kein Fahrzeug fahren!');return;}
  if(window.__vrNearPC&&window.__vrNearPC()){window.__vrOpenPC();return;}
  const v=nearestVehicle();if(!v){message('Kein Auto oder Flugzeug in der Nähe.');return;}
  state.vehicle=v;state.mode=v.userData.kind;state.cameraMode=0;
  if(state.mode==='car'&&v.userData.owner==='foreign'&&!v.userData.stolen)stealCar(v);
  player.visible=false;
  if(state.mode==='car'){
    message(v.userData.stolen?('🚨 Geklautes Auto! Polizei kommt – fahr weg und versteck dich, bis die Sterne weg sind! Ist sie nah und du langsam/stehend, wirst du verhaftet → Gefängnis! W Gas, A/D lenken, X aussteigen.')
      :(v.userData.owner==='mine'?(v.userData.name+' – dein eigenes Auto, keine Polizei. Für Sterne/Gefängnis ein fremdes Stadt-Auto klauen (E, da steht KLAUEN). W Gas, A/D lenken, X aussteigen.')
      :(v.userData.name+' – W Gas, A/D lenken, C Innenkamera, X aussteigen.')));
  }else if(state.mode==='boat'){
    message(v.userData.name+' ⛵ – W Gas, S bremsen/rückwärts, A/D lenken, C Steuerstand-Kamera, X am Pier aussteigen.');
  }else{
    message(v.userData.name+' – W Schub geben, bei Tempo ↑ Nase hoch. C Cockpit, G Fahrwerk, X aussteigen.');
    if(Math.abs(v.position.x-390)>8)message(v.userData.name+' – rolle mit W zur Startbahn (x=390) oder nutze Schnellreise Flughafen und das Startflugzeug.');
  }
  updateModeLabel();
}
function exitVehicle(){
  if(state.mode==='arrest'){message('🚔 Du sitzt mit Handschellen auf der Rückbank. Aussteigen geht nicht! C = Innenansicht.');return;}
  if(state.mode==='basketball'){if(window.__vrExitBasketball)window.__vrExitBasketball();return;}
  if(state.mode==='tennis'){if(window.__vrExitTennis)window.__vrExitTennis();return;}
  if(state.mode==='billard'||state.mode==='swim'){
    if(window.__vrExitActivity)window.__vrExitActivity();return;}
  if(state.mode==='walk'||!state.vehicle)return;
  const v=state.vehicle;
  if(state.mode==='boat'){
    const nearPier=Math.abs(v.position.x)<30&&v.position.z>228&&v.position.z<298;
    const nearKai=v.position.z<248;
    if(!nearPier&&!nearKai){message('Zum Aussteigen erst zurück zum Pier oder Kai fahren.');return;}
    if(nearKai&&Math.abs(v.position.x)>=30)state.pos.set(v.position.x,0,228);
    else state.pos.set(v.position.x>0?5:-5,0,clamp(v.position.z,240,288));
    state.mode='walk';state.vehicle=null;player.visible=true;
    message('Am Pier ausgestiegen. Boot steht bereit für die nächste Fahrt.');
    updateModeLabel();return;
  }
  if(state.mode==='plane'&&v.position.y>v.userData.groundY+2){
    message('Du kannst nur am Boden aussteigen. Lande zuerst sanft.');return;
  }
  const side=new THREE.Vector3(3.2,0,0).applyAxisAngle(new THREE.Vector3(0,1,0),v.userData.heading);
  state.pos.copy(v.position).add(side);state.pos.y=0;
  state.mode='walk';state.vehicle=null;player.visible=true;
  message('Ausgestiegen. Erkunde weiter mit WASD.');
  updateModeLabel();
}
function cycleCamera(){
  state.cameraMode=(state.cameraMode+1)%3;
  const names=state.mode==='arrest'?['🚔 Polizeiauto von außen','👀 Rückbank-Ansicht (Handschellen)','Verfolger weit']:state.mode==='plane'?['Außenkamera','Cockpit wie GeoFS','Verfolger weit']:
    state.mode==='car'?['Außenkamera','Innenkamera Fahrersitz','Verfolger weit']:
    state.mode==='boat'?['Außenkamera','Steuerstand-Kamera','Verfolger weit']:
    ['Verfolgerkamera','👀 1.-Person-Ansicht','Weitansicht'];
  message(names[state.cameraMode]);updateModeLabel();
}
$('cameraBtn').addEventListener('click',cycleCamera);
$('enterBtn').addEventListener('click',tryEnter);
$('exitBtn').addEventListener('click',exitVehicle);
function updateModeLabel(){
  document.body.dataset.mode=state.mode;
  $('mode').textContent=state.mode==='arrest'?'🚔 Rückbank':window.__vrPrisoner?'🔒 Gefängnis':state.mode==='walk'?(state.cameraMode===1?'1. Person':'Zu Fuß'):state.mode==='car'?'Auto':state.mode==='boat'?'Boot':state.mode==='billard'?'🎱 Billard':state.mode==='basketball'?'🏀 Basketball':state.mode==='tennis'?'🎾 Tennis':state.mode==='swim'?'🏊 Baden':'Flugzeug';
}
const places={
 market:[0,17,0,'Marktplatz: Brunnen, Stände und Rathaus.'],
 palace:[0,-118,0,'Palast: Durch die große Tür reingehen – Thronsaal, Bankett, Bibliothek, Schatzkammer!'],
 home:[86,118,0,'Dein großes Haus mit 2 Stockwerken: Treppe links hoch. Garage direkt daneben, TV mit Fernbedienung (T).'],
 garage:[132,118,0,'Luxus-Garage direkt neben deinem Haus – Weg dazwischen. Steige mit E in ein Auto ein.'],
 harbor:[13,240,Math.PI,'Seehafen: Am Pier steht dein Boot – mit E einsteigen und mit WASD fahren!'],
 pool:[218,226,0,'🏊 Schwimmbad am Seehafen: Mit E ins Wasser, WASD schwimmen, X raus. Daneben ist das Meer zum Baden!'],
 family:[86,112,0,'👨‍👩‍👧‍👦 Deine Familie ist im Haus: E = reden, F = sie folgen dir / bleiben hier.'],
 airport:[372,168,-Math.PI/4,'Flughafen: Das Startflugzeug steht auf der Bahn. E einsteigen, W Schub, ↑ abheben.'],
 tennis:[-90,107,Math.PI,'🎾 Tennisplatz in der Stadt! E am Eingang = gegen den Tennis-Bot spielen. 🌐 Multiplayer: L = Chat & Sprechen!'],
 prison:[-196,-60,-Math.PI/2,'🔒 Gefängnis: Zellen, Wächter und ein großes Tor. Wer ein Auto klaut und erwischt wird, landet hier – lebenslang!'],
 city:[34,34,Math.PI/4,'Stadt: Häuser, Geschäfte, Straßen und Autos.']
};
/* Reisen (Schnellreise + Städte-Karte): ein Weg für alle Ziele.
   Im Gefängnis/auf der Rückbank geht Reisen nicht. Multiplayer sieht
   die neue Position automatisch (Position wird laufend gesendet). */
function travelTo(x,z,yaw,msg){
  if(window.__vrPrisoner||state.mode==='arrest'){
    message('🔒 Reisen geht nicht: Du bist im Gefängnis (lebenslang)! Nimm dem Wächter den Schlüssel und brich aus!');return false;}
  if(state.mode!=='walk'){state.mode='walk';state.vehicle=null;player.visible=true;player.rotation.x=0;updateModeLabel();}
  state.pos.set(x,0,z);state.yaw=yaw||0;state.velY=0;state.heading=Math.PI;
  if(window.__vrWanted&&__vrWanted.stars>0&&window.__vrPolice)
    __vrPolice.forEach((pc,i)=>{if(pc.userData.active){
      pc.position.set(x+34+i*7,0,z+26-i*5);pc.userData.speed=10;}});
  message(msg);
  if(IS_TOUCH)$('panel').classList.remove('open');
  return true;
}
window.__vrTravelTo=travelTo;
function travelToCity(city,house){
  if(house)return travelTo(city.houseSpawnX,city.houseSpawnZ,0,
    '🏠 Dein Haus in der '+city.name+'! 👑 slingshot_bwai hat in JEDER Stadt ein Haus – einfach durch die offene Tür reingehen. Karte: Minimap anklicken oder Taste M.');
  return travelTo(city.spawnX,city.spawnZ,0,
    city.icon+' Willkommen in der '+city.name+'! Marktplatz, Geschäfte, Park – und dein Haus steht im Südosten (🏠 auf der Karte anklicken). Karte: Taste M.');
}
window.__vrTravelToCity=(id,house)=>{
  const c=CITIES.find(v=>v.id===id);return c?travelToCity(c,house):false;};
document.querySelectorAll('[data-city]').forEach(btn=>{
  btn.addEventListener('click',()=>{
    const c=CITIES.find(v=>v.id===btn.dataset.city);
    if(c&&travelToCity(c,btn.dataset.house==='1'))toggleMap(false);
  });
});
/* Große Karte: Minimap anklicken oder Taste M. Stadt-Marker anklicken
   = zum Marktplatz reisen, 🏠-Marker = zum eigenen Haus in der Stadt. */
let mapMarkers=[];
function drawBigMap(){
  const c=$('bigMap');if(!c)return;const g=c.getContext('2d');
  const W=c.width,H=c.height;
  const sx=x=>(x+800)/1680*W,sz=z=>(z+620)/1200*H;
  g.clearRect(0,0,W,H);
  g.fillStyle='#7fae62';g.fillRect(0,0,W,H);
  g.fillStyle='#1479a8';g.fillRect(sx(-490),sz(233),sx(490)-sx(-490),H-sz(233));
  g.fillStyle='#e7cf9f';g.fillRect(sx(-490),sz(226),sx(490)-sx(-490),sz(240)-sz(226));
  g.strokeStyle='#3b82f6';g.lineWidth=7;g.beginPath();
  g.moveTo(sx(-420),sz(-252));g.lineTo(sx(560),sz(-238));g.stroke();
  g.strokeStyle='#4b5563';g.lineCap='round';
  const line=(x1,z1,x2,z2,w)=>{g.lineWidth=w||5;g.beginPath();
    g.moveTo(sx(x1),sz(z1));g.lineTo(sx(x2),sz(z2));g.stroke();};
  // Autobahnen + Hauptstadt-Straßen
  line(-560,-430,640,-430,7);line(-180,-430,-180,-120,6);
  line(760,-430,760,360,7);line(175,190,760,190,6);line(0,120,0,190,6);
  [-120,-60,0,60,120].forEach(v=>{line(-150,v,150,v,4);line(v,-150,v,150,4);});
  line(120,60,330,60,5);line(-205,-60,-140,-60,5);
  // Flughafen, Seehafen, Gefängnis
  g.fillStyle='#9ca3af';g.fillRect(sx(378),sz(-215),sx(402)-sx(378),sz(215)-sz(-215));
  g.fillStyle='#cbd5e1';g.fillRect(sx(-185),sz(176),sx(185)-sx(-185),sz(233)-sz(176));
  g.fillStyle='#475569';g.fillRect(sx(-266),sz(-84),sx(-204)-sx(-266),sz(24)-sz(-84));
  g.fillStyle='#fff';g.font='bold 15px Arial';g.textAlign='center';
  g.fillText('✈️ Flughafen',sx(390),sz(-228));g.fillText('⚓ Seehafen',sx(0),sz(262));
  g.fillText('🔒 Gefängnis',sx(-235),sz(-96));g.fillText('🌊 Meer',sx(0),sz(330));
  mapMarkers=[];
  CITIES.forEach(city=>{
    if(city.id!=='hauptstadt'){
      g.strokeStyle='#4b5563';
      [-90,-30,30,90].forEach(o=>{
        line(city.x-105,city.z+o,city.x+105,city.z+o,4);
        line(city.x+o,city.z-105,city.x+o,city.z+105,4);});
    }
    // Stadt-Marker (Marktplatz)
    const mx=sx(city.x),my=sz(city.z);
    g.fillStyle=city.color;g.strokeStyle='#111827';g.lineWidth=3;
    g.beginPath();g.arc(mx,my,17,0,7);g.fill();g.stroke();
    g.font='19px Arial';g.fillText(city.icon,mx,my+7);
    g.font='900 19px Arial';
    g.lineWidth=5;g.strokeStyle='rgba(15,23,42,.85)';
    g.strokeText(city.name,mx,my-26);g.fillStyle='#fff';g.fillText(city.name,mx,my-26);
    mapMarkers.push({px:mx,py:my,city:city,house:false});
    // Haus-Marker (slingshot_bwai)
    const hx=sx(city.houseX),hy=sz(city.houseZ);
    g.fillStyle='#f59e0b';g.strokeStyle='#111827';g.lineWidth=3;
    g.beginPath();g.arc(hx,hy,15,0,7);g.fill();g.stroke();
    g.font='17px Arial';g.fillText('🏠',hx,hy+6);
    g.font='800 13px Arial';g.lineWidth=4;g.strokeStyle='rgba(15,23,42,.85)';
    g.strokeText('slingshot_bwai',hx,hy+32);g.fillStyle='#fde68a';
    g.fillText('slingshot_bwai',hx,hy+32);
    mapMarkers.push({px:hx,py:hy,city:city,house:true});
  });
  // Eigene Position
  const p=state.pos;
  g.save();g.translate(sx(p.x),sz(p.z));
  g.rotate(-(state.mode==='walk'?state.heading:state.vehicle?state.vehicle.userData.heading:0));
  g.fillStyle='#fff';g.strokeStyle='#111827';g.lineWidth=2.5;g.beginPath();
  g.moveTo(0,-13);g.lineTo(9,10);g.lineTo(-9,10);g.closePath();g.fill();g.stroke();g.restore();
  g.font='800 14px Arial';g.fillStyle='#fff';
  g.lineWidth=4;g.strokeStyle='rgba(15,23,42,.85)';
  g.strokeText('Du bist hier',sx(p.x),sz(p.z)-20);g.fillText('Du bist hier',sx(p.x),sz(p.z)-20);
}
function toggleMap(open){
  const panel=$('mapPanel');if(!panel)return;
  const show=open===undefined?!panel.classList.contains('open'):open;
  panel.classList.toggle('open',show);
  window.__vrMapOpen=show;
  if(show)drawBigMap();
}
window.__vrToggleMap=toggleMap;
(function bindMap(){
  const mini=$('minimap'),big=$('bigMap');
  if(mini){mini.title='Karte öffnen: Städte anklicken und hinreisen (Taste M)';
    mini.addEventListener('click',()=>toggleMap(true));}
  const close=$('mapClose');if(close)close.addEventListener('click',()=>toggleMap(false));
  const btn=$('mapBtn');if(btn)btn.addEventListener('click',()=>toggleMap(true));
  if(big)big.addEventListener('click',e=>{
    const r=big.getBoundingClientRect();
    const px=(e.clientX-r.left)/r.width*big.width;
    const py=(e.clientY-r.top)/r.height*big.height;
    let best=null,bd=1e9;
    mapMarkers.forEach(m=>{const d=Math.hypot(m.px-px,m.py-py);
      if(d<bd){bd=d;best=m;}});
    if(best&&bd<42){if(travelToCity(best.city,best.house))toggleMap(false);}
    else message('🗺️ Tippe auf eine Stadt (zum Marktplatz) oder auf 🏠 (zu deinem Haus in der Stadt).');
  });
})();
document.querySelectorAll('[data-place]').forEach(btn=>{
  btn.addEventListener('click',()=>{
    const p=places[btn.dataset.place];
    if(p)travelTo(p[0],p[1],p[2],p[3]);
  });
});
/* Sound (optional, WebAudio) */
let audio=null,osc=null,gain=null,soundOn=false;
$('soundBtn').addEventListener('click',()=>{
  soundOn=!soundOn;$('soundBtn').textContent=soundOn?'🔊 Sound: an':'🔊 Sound: aus';
  if(soundOn&&!audio){
    audio=new (window.AudioContext||window.webkitAudioContext)();
    osc=audio.createOscillator();gain=audio.createGain();
    osc.type='sawtooth';osc.frequency.value=55;gain.gain.value=0;
    const filter=audio.createBiquadFilter();filter.type='lowpass';filter.frequency.value=420;
    osc.connect(filter);filter.connect(gain);gain.connect(audio.destination);osc.start();
  }
  if(audio&&audio.state==='suspended')audio.resume();
});
/* Fernbedienung-Buttons */
$('tvBtn').addEventListener('click',()=>toggleRemote());
$('tvClose').addEventListener('click',()=>toggleRemote(false));
$('tvPower').addEventListener('click',()=>tvAction('power'));
$('tvChUp').addEventListener('click',()=>tvAction('chUp'));
$('tvChDown').addEventListener('click',()=>tvAction('chDown'));
$('tvVolUp').addEventListener('click',()=>tvAction('volUp'));
$('tvVolDown').addEventListener('click',()=>tvAction('volDown'));
$('tvMute').addEventListener('click',()=>tvAction('mute'));
document.querySelectorAll('[data-tv-channel]').forEach(b=>
  b.addEventListener('click',()=>tvAction('channel',+b.dataset.tvChannel)));
updateTVUI();
/* ---------- Geld, Shop, Aufgaben, Münzen (gespeichert) ---------- */
/* Profile: jedes Profil eigener Spielstand (Geld, Autos, Möbel, Outfits, Look, PC) */
const PROFILES_KEY='velocityRushProfilesV2';
const ALL_SHOP_IDS=['car-cabrio','car-gold','car-racer','gaming','aquarium','billard','pflanzen','whirlpool',
 'outfit-rot','outfit-gruen','outfit-gold','outfit-neon','skateboard','turboschuhe','magnet'];
const ALL_TASK_IDS=['visit-market','visit-palace','visit-palace-inside','visit-home','visit-garage','visit-harbor',
 'visit-airport','visit-bergstadt','visit-sonnenstadt','visit-hafenstadt','car-300','boat-200','plane-500','coins-5','tv-3','buy-1','billard-1','swim-1','family-talk'];
function freshSave(){return{money:500,owned:[],tasks:[],visited:[],outfit:null,look:null,pcPass:null,blockWelt:null,
  stats:{car:0,plane:0,boat:0,coins:0,tv:0,obby:0,block:0,stolen:0,escapes:0,busted:0,billard:0,swim:0,family:0,prison:0}};}
function slingshotSave(){const d=freshSave();
  d.money=99999;d.owned=ALL_SHOP_IDS.slice();d.tasks=ALL_TASK_IDS.slice();
  d.visited=['Marktplatz','Palast','Palast innen','Mein Haus','Garage neben Haus','Seehafen','Flughafen','Hauptstadt','Bergstadt','Sonnenstadt','Hafenstadt','🏠 slingshot_bwai · Bergstadt','🏠 slingshot_bwai · Sonnenstadt','🏠 slingshot_bwai · Hafenstadt'];
  d.outfit='outfit-gold';
  d.look={skin:'#f2c49b',hairColor:'#111827',hair:'cap',shirt:'#f59e0b',cap:'#fbbf24',pants:'#111827',shoes:'#ffffff'};
  d.stats={car:5000,plane:5000,boat:3000,coins:99,tv:20,obby:3,block:50,stolen:0,escapes:0,busted:0,billard:25,swim:10,family:20,prison:0};
  return d;}
function hashProfilePass(s){let h=5381;for(let i=0;i<s.length;i++)h=((h<<5)+h+s.charCodeAt(i))>>>0;
  return 'h'+h.toString(36)+'_'+s.length;}
/* Von Vincent gewähltes Passwort für slingshot_bwai – nur als Hash, nie im Klartext. */
const SLINGSHOT_PASS_HASH='h18w7z6w_12';
let profileStore={profiles:{},current:'slingshot_bwai'};
try{const raw=localStorage.getItem(PROFILES_KEY);
  if(raw){const d=JSON.parse(raw);if(d&&d.profiles)profileStore=d;}
}catch(e){}
if(!profileStore.profiles['slingshot_bwai'])
  profileStore.profiles['slingshot_bwai']={name:'slingshot_bwai',passHash:SLINGSHOT_PASS_HASH,save:slingshotSave()};
else profileStore.profiles['slingshot_bwai'].passHash=SLINGSHOT_PASS_HASH;
if(!profileStore.profiles['gast']){
  let guest=freshSave();
  try{const raw=localStorage.getItem('velocityRushSaveV1');   // alten Spielstand als Gast übernehmen
    if(raw){const d=JSON.parse(raw);Object.assign(guest,d);
      guest.stats=Object.assign(freshSave().stats,d.stats||{});}}catch(e){}
  profileStore.profiles['gast']={name:'Gast',passHash:null,save:guest};
}
if(!profileStore.profiles[profileStore.current])profileStore.current='slingshot_bwai';
const currentProfileKey=profileStore.current;
const currentProfile=profileStore.profiles[currentProfileKey];
let profileAuthed=!currentProfile.passHash;
try{profileAuthed=profileAuthed||sessionStorage.getItem('vrProfileAuthed')===currentProfileKey;}catch(e){}
function markProfileAuthed(key){profileAuthed=true;
  try{sessionStorage.setItem('vrProfileAuthed',key);}catch(e){}}
const save=Object.assign(freshSave(),currentProfile.save||{});
save.stats=Object.assign(freshSave().stats,(currentProfile.save||{}).stats||{});
['owned','tasks','visited'].forEach(k=>{if(!Array.isArray(save[k]))save[k]=[];});
if(currentProfileKey==='slingshot_bwai'){ // slingshot_bwai hat IMMER alles
  ALL_SHOP_IDS.forEach(id=>{if(!save.owned.includes(id))save.owned.push(id);});
  ALL_TASK_IDS.forEach(id=>{if(!save.tasks.includes(id))save.tasks.push(id);});
  if(save.money<9999)save.money=99999;
  if(!save.outfit)save.outfit='outfit-gold';
}
function persistProfiles(){try{localStorage.setItem(PROFILES_KEY,JSON.stringify(profileStore));}catch(e){}}
function saveGame(){currentProfile.save=save;persistProfiles();}
saveGame();
function profileMsg(t){const a=$('profileMsg'),b=$('startProfileMsg');
  if(a)a.textContent=t;if(b)b.textContent=t;}
function renderProfiles(){
  $('profileName').textContent=currentProfile.name;
  $('startProfileName').textContent=currentProfile.name;
  $('profileCurrent').textContent=currentProfile.name+(currentProfileKey==='slingshot_bwai'?' 👑 (hat schon alles)':'');
  const list=$('profileList');if(!list)return;list.innerHTML='';
  Object.entries(profileStore.profiles).forEach(([key,pr])=>{
    const div=document.createElement('div');
    div.className='profileRow'+(key===currentProfileKey?' active':'');
    const sv=pr.save||{};
    div.innerHTML='<div class="info"><b>'+(key==='slingshot_bwai'?'👑 ':'👤 ')+pr.name+'</b><small>💰 '+
      (sv.money||0)+' € · '+(sv.owned?sv.owned.length:0)+' Sachen'+(pr.passHash?' · 🔒 Passwort':'')+'</small></div>';
    const btn=document.createElement('button');
    btn.textContent=key===currentProfileKey?'✓ Aktiv':'Spielen';
    btn.disabled=key===currentProfileKey;
    btn.addEventListener('click',()=>{
      $('profileUser').value=pr.name;$('profilePass').focus();
      profileMsg(pr.passHash?'Gib das Passwort für '+pr.name+' ein und klicke Anmelden.'
        :'Klicke Anmelden, um als '+pr.name+' zu spielen.');
    });
    div.appendChild(btn);list.appendChild(div);
  });
}
function switchProfile(key,autoStart){
  saveGame();profileStore.current=key;persistProfiles();markProfileAuthed(key);
  try{sessionStorage.setItem('vrAutoStart',autoStart?'1':'0');}catch(e){}
  location.reload();
}
function profileLogin(userId,passId){
  const name=($(userId).value||'').trim(),pw=$(passId).value||'';
  if(!name){profileMsg('Bitte Namen eingeben.');return;}
  const key=name.toLowerCase(),pr=profileStore.profiles[key];
  if(!pr){profileMsg('❌ Profil „'+name+'“ gibt es noch nicht. Klicke Registrieren.');return;}
  const expectedHash=key==='slingshot_bwai'?SLINGSHOT_PASS_HASH:pr.passHash;
  if(expectedHash){
    if(hashProfilePass(pw)!==expectedHash){profileMsg('❌ Falsches Passwort für '+pr.name+'.');return;}
  }else if(key!=='gast'){
    if(pw.length<3){profileMsg('Setze ein Passwort mit mind. 3 Zeichen für '+pr.name+'.');return;}
    pr.passHash=hashProfilePass(pw);persistProfiles();
    profileMsg('🔐 Passwort für '+pr.name+' gesetzt!');
  }
  markProfileAuthed(key);
  if(key===currentProfileKey){profileMsg('✅ Du spielst schon als '+pr.name+'.');
    if(!state.started)startGame();return;}
  switchProfile(key,true);
}
function profileRegister(userId,passId){
  const name=($(userId).value||'').trim(),pw=$(passId).value||'';
  if(name.length<3){profileMsg('Name braucht mind. 3 Zeichen.');return;}
  if(!/^[A-Za-z0-9_.-]+$/.test(name)){profileMsg('Name nur mit Buchstaben, Zahlen, _ . -');return;}
  if(pw.length<3){profileMsg('Passwort braucht mind. 3 Zeichen.');return;}
  const key=name.toLowerCase();
  if(profileStore.profiles[key]){profileMsg('❌ „'+name+'“ gibt es schon. Klicke Anmelden.');return;}
  profileStore.profiles[key]={name:name,passHash:hashProfilePass(pw),save:freshSave()};
  persistProfiles();switchProfile(key,true);
}
function playSlingshot(){
  if(currentProfileKey==='slingshot_bwai'&&profileAuthed){
    profileMsg('👑 Du spielst als slingshot_bwai – alles schon da!');
    if(!state.started)startGame();return;}
  $('profileUser').value='slingshot_bwai';
  const su=$('startProfileUser');if(su)su.value='slingshot_bwai';
  profileMsg('🔒 Gib dein slingshot_bwai-Passwort ein und klicke Anmelden.');
  if(state.started)toggleProfiles(true);
  const pp=state.started?$('profilePass'):$('startProfilePass');if(pp)pp.focus();
}
function toggleProfiles(show){
  const p=$('profilePanel');
  const open=show===undefined?!p.classList.contains('open'):show;
  p.classList.toggle('open',open);window.__vrProfileOpen=open;
  if(open){toggleHelp(false);renderProfiles();}
}
function toggleHelp(show){
  const p=$('helpPanel');
  const open=show===undefined?!p.classList.contains('open'):show;
  p.classList.toggle('open',open);window.__vrHelpOpen=open;
  if(open&&show!==false){const pp=$('profilePanel');if(pp)pp.classList.remove('open');window.__vrProfileOpen=false;}
}
$('profileBtn').addEventListener('click',()=>toggleProfiles());
$('profileClose').addEventListener('click',()=>toggleProfiles(false));
$('helpBtn').addEventListener('click',()=>toggleHelp());
$('helpClose').addEventListener('click',()=>toggleHelp(false));
$('startHelp').addEventListener('click',()=>toggleHelp(true));
$('profileLogin').addEventListener('click',()=>profileLogin('profileUser','profilePass'));
$('profileRegister').addEventListener('click',()=>profileRegister('profileUser','profilePass'));
$('startProfileLogin').addEventListener('click',()=>profileLogin('startProfileUser','startProfilePass'));
$('startProfileRegister').addEventListener('click',()=>profileRegister('startProfileUser','startProfilePass'));
$('profileSlingshot').addEventListener('click',playSlingshot);
$('startSlingshot').addEventListener('click',playSlingshot);
['profilePass','startProfilePass'].forEach(id=>$(id).addEventListener('keydown',e=>{
  e.stopPropagation();if(e.key==='Enter')profileLogin(id==='profilePass'?'profileUser':'startProfileUser',id);}));
renderProfiles();
window.__vrToggleHelp=toggleHelp;window.__vrToggleProfiles=toggleProfiles;
window.__vrProfiles={store:profileStore,current:currentProfileKey,save:save,authed:()=>profileAuthed};
function updateMoneyUI(){
  $('money').textContent=save.money;
  $('shopMoney').textContent='💰 '+save.money+' €';
  $('tasksMoney').textContent='💰 '+save.money+' €';
}
function earn(amount,reason){
  save.money+=amount;saveGame();updateMoneyUI();
  message('💰 +'+amount+' €'+(reason?' – '+reason:'')+'  ·  Geld: '+save.money+' €');
}
const SHOP_ITEMS=[
 {id:'car-cabrio',cat:'auto',icon:'🚗',name:'Turbo-Cabrio',price:800,desc:'Rotes Cabrio, steht vor der Garage. Einsteigen mit E!',color:0xef4444,carName:'Turbo-Cabrio'},
 {id:'car-gold',cat:'auto',icon:'🏆',name:'Goldener Luxus-SUV',price:1500,desc:'Goldener SUV vor der Garage, sehr luxuriös.',color:0xf59e0b,carName:'Goldener Luxus-SUV',suv:true},
 {id:'car-racer',cat:'auto',icon:'🏎️',name:'Rennwagen X',price:2500,desc:'Lila Rennwagen mit Spoiler vor der Garage.',color:0x9333ea,carName:'Rennwagen X',spoiler:true},
 {id:'gaming',cat:'moebel',icon:'🎮',name:'Gaming-Setup',price:400,desc:'3 Bildschirme + Gaming-Stuhl im Spielzimmer (2. Stock).'},
 {id:'aquarium',cat:'moebel',icon:'🐠',name:'Großes Aquarium',price:350,desc:'Mit Fischen, steht im Wohnzimmer.'},
 {id:'billard',cat:'moebel',icon:'🎱',name:'Goldener Billard-Queue',price:600,desc:'Billardtisch oben im Spielzimmer: mit E spielen, Kugeln versenken!'},
 {id:'pflanzen',cat:'moebel',icon:'🪴',name:'Große Pflanzen',price:150,desc:'3 große Pflanzen für dein Haus.'},
 {id:'whirlpool',cat:'moebel',icon:'🛁',name:'Whirlpool',price:900,desc:'Auf dem Balkon im 2. Stock, mit Blubberwasser.'},
 {id:'outfit-rot',cat:'kleidung',icon:'👕',name:'Rotes Outfit',price:200,desc:'Rotes Shirt, schwarze Kappe.',shirt:0xdc2626,cap:0x111827,pants:0x1f2937},
 {id:'outfit-gruen',cat:'kleidung',icon:'🧢',name:'Grünes Outfit',price:200,desc:'Grünes Shirt, gelbe Kappe.',shirt:0x16a34a,cap:0xfacc15,pants:0x374151},
 {id:'outfit-gold',cat:'kleidung',icon:'👑',name:'Gold-Outfit',price:600,desc:'Goldenes Shirt und goldene Kappe wie ein König.',shirt:0xf59e0b,cap:0xfbbf24,pants:0x111827},
 {id:'outfit-neon',cat:'kleidung',icon:'🌈',name:'Neon-Outfit',price:500,desc:'Neon-Lila Shirt, türkise Kappe.',shirt:0xa855f7,cap:0x14b8a6,pants:0x0f172a},
 {id:'skateboard',cat:'extra',icon:'🛹',name:'Skateboard',price:300,desc:'Du läufst 35 % schneller zu Fuß.'},
 {id:'turboschuhe',cat:'extra',icon:'👟',name:'Turbo-Schuhe',price:450,desc:'Noch schneller laufen + höher springen.'},
 {id:'magnet',cat:'extra',icon:'🧲',name:'Münzen-Magnet',price:250,desc:'Goldene Münzen fliegen aus größerer Entfernung zu dir.'}
];
const spawnedShopCars={};
function applyItem(item){
  if(item.cat==='auto'&&!spawnedShopCars[item.id]){
    const spots={'car-cabrio':[124,116],'car-gold':[132,116],'car-racer':[140,116]};
    const sp=spots[item.id]||[132,116];
    placeCar(makeCar(item.color,{name:item.carName,spoiler:!!item.spoiler,suv:!!item.suv,owner:'mine'}),sp[0],sp[1],0);
    spawnedShopCars[item.id]=true;
  }
  if(item.cat==='moebel'&&shopFurniture[item.id])shopFurniture[item.id].visible=true;
  if(item.cat==='kleidung'){
    playerMats.shirt.color.setHex(item.shirt);
    playerMats.cap.color.setHex(item.cap);
    playerMats.pants.color.setHex(item.pants);
    save.outfit=item.id;
    if(save.look){save.look.shirt='#'+item.shirt.toString(16).padStart(6,'0');save.look.cap='#'+item.cap.toString(16).padStart(6,'0');save.look.pants='#'+item.pants.toString(16).padStart(6,'0');}
  }
}
let shopCat='all';
function renderShop(){
  updateMoneyUI();
  const boxEl=$('shopItems');boxEl.innerHTML='';
  SHOP_ITEMS.filter(i=>shopCat==='all'||i.cat===shopCat).forEach(item=>{
    const owned=save.owned.includes(item.id);
    const div=document.createElement('div');div.className='shopItem';
    div.innerHTML='<div class="icon">'+item.icon+'</div><div class="info"><b>'+item.name+
      '</b><small>'+item.desc+'</small></div>';
    const btn=document.createElement('button');
    if(owned&&item.cat==='kleidung'){
      btn.textContent=save.outfit===item.id?'✓ Angezogen':'Anziehen';btn.className='owned';
      btn.disabled=save.outfit===item.id;
      btn.addEventListener('click',()=>{applyItem(item);saveGame();renderShop();
        message('👕 '+item.name+' angezogen!');});
    }else if(owned){btn.textContent='✓ Gekauft';btn.className='owned';btn.disabled=true;}
    else{
      btn.textContent=item.price+' € kaufen';
      btn.disabled=save.money<item.price;
      if(btn.disabled)btn.title='Nicht genug Geld – mache Aufgaben!';
      btn.addEventListener('click',()=>buyItem(item));
    }
    div.appendChild(btn);boxEl.appendChild(div);
  });
}
function buyItem(item){
  if(save.owned.includes(item.id))return;
  if(save.money<item.price){message('Nicht genug Geld für '+item.name+'. Mache Aufgaben 🎯!');return;}
  save.money-=item.price;save.owned.push(item.id);
  applyItem(item);saveGame();renderShop();
  message('🛒 Gekauft: '+item.icon+' '+item.name+'! Geld übrig: '+save.money+' €');
}
function toggleShop(show){
  const p=$('shopPanel');
  const open=show===undefined?!p.classList.contains('open'):show;
  p.classList.toggle('open',open);
  if(open){$('tasksPanel').classList.remove('open');renderShop();}
}
function toggleTasks(show){
  const p=$('tasksPanel');
  const open=show===undefined?!p.classList.contains('open'):show;
  p.classList.toggle('open',open);
  if(open){$('shopPanel').classList.remove('open');renderTasks();}
}
document.querySelectorAll('[data-shop-cat]').forEach(b=>b.addEventListener('click',()=>{
  shopCat=b.dataset.shopCat;
  document.querySelectorAll('[data-shop-cat]').forEach(x=>x.classList.toggle('active',x===b));
  renderShop();
}));
$('shopBtn').addEventListener('click',()=>toggleShop());
$('tasksBtn').addEventListener('click',()=>toggleTasks());
$('shopClose').addEventListener('click',()=>toggleShop(false));
$('tasksClose').addEventListener('click',()=>toggleTasks(false));
/* Gekaufte Sachen beim Laden wieder hinstellen/anziehen */
save.owned.forEach(id=>{const it=SHOP_ITEMS.find(i=>i.id===id);
  if(it&&it.cat!=='kleidung')applyItem(it);});
if(save.outfit){const it=SHOP_ITEMS.find(i=>i.id===save.outfit);if(it)applyItem(it);}
updateMoneyUI();

/* Aufgaben: Geld verdienen */
const TASKS=[
 {id:'visit-market',icon:'🏛️',name:'Besuche den Marktplatz',reward:50,check:()=>save.visited.includes('Marktplatz')},
 {id:'visit-palace',icon:'👑',name:'Besuche den Palast',reward:80,check:()=>save.visited.some(v=>v.indexOf('Palast')===0)},
 {id:'visit-palace-inside',icon:'🏰',name:'Gehe in den Palast rein (Thronsaal!)',reward:150,check:()=>save.visited.includes('Palast innen')},
 {id:'visit-home',icon:'🏠',name:'Gehe zu deinem Haus (2 Stockwerke!)',reward:60,check:()=>save.visited.includes('Mein Haus')},
 {id:'visit-garage',icon:'🚗',name:'Besuche die Garage neben dem Haus',reward:60,check:()=>save.visited.includes('Garage neben Haus')},
 {id:'visit-harbor',icon:'⚓',name:'Besuche den Seehafen',reward:100,check:()=>save.visited.includes('Seehafen')},
 {id:'visit-airport',icon:'✈️',name:'Besuche den Flughafen',reward:100,check:()=>save.visited.includes('Flughafen')},
 {id:'visit-bergstadt',icon:'⛰️',name:'Reise in die Bergstadt (Minimap anklicken oder Taste M, dann Stadt anklicken)',reward:150,check:()=>save.visited.some(v=>v.indexOf('Bergstadt')>=0)},
 {id:'visit-sonnenstadt',icon:'☀️',name:'Reise in die Sonnenstadt (Karte: Taste M)',reward:150,check:()=>save.visited.some(v=>v.indexOf('Sonnenstadt')>=0)},
 {id:'visit-hafenstadt',icon:'🚢',name:'Reise in die Hafenstadt (Karte: Taste M) – dein Haus steht in jeder Stadt!',reward:150,check:()=>save.visited.some(v=>v.indexOf('Hafenstadt')>=0)},
 {id:'car-300',icon:'🏎️',name:'Fahre 300 m mit einem Auto',reward:120,check:()=>save.stats.car>=300,prog:()=>Math.min(300,Math.floor(save.stats.car))+' / 300 m'},
 {id:'boat-200',icon:'⛵',name:'Fahre 200 m mit dem Boot im Seehafen',reward:150,check:()=>save.stats.boat>=200,prog:()=>Math.min(200,Math.floor(save.stats.boat))+' / 200 m'},
 {id:'plane-500',icon:'🛫',name:'Fliege 500 m mit einem Flugzeug',reward:200,check:()=>save.stats.plane>=500,prog:()=>Math.min(500,Math.floor(save.stats.plane))+' / 500 m'},
 {id:'coins-5',icon:'🪙',name:'Sammle 5 goldene Münzen',reward:100,check:()=>save.stats.coins>=5,prog:()=>Math.min(5,save.stats.coins)+' / 5'},
 {id:'tv-3',icon:'📺',name:'Benutze 3× die TV-Fernbedienung (T)',reward:60,check:()=>save.stats.tv>=3,prog:()=>Math.min(3,save.stats.tv)+' / 3'},
 {id:'buy-1',icon:'🛒',name:'Kaufe etwas im Shop (B)',reward:80,check:()=>save.owned.length>=1},
 {id:'billard-1',icon:'🎱',name:'Versenke eine Billardkugel (Tisch im 2. Stock, E)',reward:100,check:()=>save.stats.billard>=1,prog:()=>Math.min(1,save.stats.billard)+' / 1 Kugel'},
 {id:'swim-1',icon:'🏊',name:'Gehe baden: Pool, Wanne oder Meer (E)',reward:80,check:()=>save.stats.swim>=1},
 {id:'family-talk',icon:'👨‍👩‍👧‍👦',name:'Rede mit deiner Familie im Haus (E), F = folgen',reward:80,check:()=>save.stats.family>=1},
 {id:'prison-kantine',icon:'🍽️',name:'Iss in der Gefängnis-Kantine (E an den Tischen)',reward:60,check:()=>(save.stats.prisonFood||0)>=1},
 {id:'prison-duschen',icon:'🚿',name:'Dusche im Gefängnis (E bei den Duschen)',reward:60,check:()=>(save.stats.prisonShower||0)>=1},
 {id:'prison-besuch',icon:'👨‍👩‍👧',name:'Sprich im Besuchsraum durchs Glas (E)',reward:80,check:()=>(save.stats.prisonVisit||0)>=1},
 {id:'prison-basketball',icon:'🏀',name:'Wirf einen Korb beim Basketball im Gefängnis-Hof (E am Platz)',reward:80,check:()=>(save.stats.basketball||0)>=1,prog:()=>Math.min(1,save.stats.basketball||0)+' / 1 Korb'},
 {id:'tennis-point',icon:'🎾',name:'Gewinne einen Punkt gegen Tennis-Bot auf dem Tennisplatz in der Stadt (E am Eingang)',reward:80,check:()=>(save.stats.tennis||0)>=1,prog:()=>Math.min(1,save.stats.tennis||0)+' / 1 Punkt'},
 {id:'prison-escape',icon:'🔑',name:'Brich aus dem Gefängnis aus: Wächter-Schlüssel nehmen (E am Gitter) und durchs Tor raus!',reward:250,check:()=>(save.stats.prison||0)>=1}
];
function renderTasks(){
  updateMoneyUI();
  const boxEl=$('tasksList');boxEl.innerHTML='';
  TASKS.forEach(t=>{
    const done=save.tasks.includes(t.id);
    const div=document.createElement('div');div.className='taskItem'+(done?' done':'');
    div.innerHTML='<div class="icon">'+t.icon+'</div><div class="info"><b>'+
      (done?'✓ ':'')+t.name+'</b>'+(t.prog&&!done?'<small>'+t.prog()+'</small>':'')+
      '</div><div class="reward">+'+t.reward+' €</div>';
    boxEl.appendChild(div);
  });
}
let taskTimer=0;
function checkTasks(dt){
  taskTimer-=dt;if(taskTimer>0)return;taskTimer=.6;
  const place=placeName(state.pos);
  if(!save.visited.includes(place))save.visited.push(place);
  let changed=false;
  TASKS.forEach(t=>{
    if(!save.tasks.includes(t.id)&&t.check()){
      save.tasks.push(t.id);changed=true;
      earn(t.reward,'Aufgabe geschafft: '+t.name);
    }
  });
  saveGame();
  if(changed&&$('tasksPanel').classList.contains('open'))renderTasks();
}
window.__vrOnTv=function(){save.stats.tv++;saveGame();};

/* Goldene Münzen in der Welt */
const coins=[];
[[8,17],[-14,10],[0,-104],[86,112],[107,100],[132,112],[13,242],[0,252],
 [372,160],[34,26],[-54,8],[66,-54],[-8,-66],[120,8],[-120,-8],[8,128],
 [86,90],[94,107],[0,-145],[-26,-150],[52,-149]].forEach((p,i)=>{
  const c=cyl(world,.85,.85,.18,M(0xfbbf24,{emissive:0xb45309,emissiveIntensity:.55,metalness:.7,roughness:.25}),
    p[0],1.35,p[1],24);
  c.rotation.z=Math.PI/2;
  const star=sign(world,'€',.9,.9,p[0],1.35,p[1],0,'#f59e0b','#78350f');
  coins.push({mesh:c,star:star,x:p[0],z:p[1],taken:0,phase:i});
});
function updateCoins(dt){
  const radius=save.owned.includes('magnet')?6.5:2.4;
  coins.forEach(c=>{
    if(c.taken>0){c.taken-=dt;
      if(c.taken<=0){c.mesh.visible=true;c.star.visible=true;}
      return;}
    c.mesh.rotation.y+=dt*2.6;c.star.rotation.y+=dt*2.6;
    c.mesh.position.y=1.35+Math.sin(elapsed*2.4+c.phase)*.18;
    c.star.position.y=c.mesh.position.y;
    if(state.mode==='walk'&&state.started&&
       Math.hypot(state.pos.x-c.x,state.pos.z-c.z)<radius&&state.pos.y<3){
      c.taken=45;c.mesh.visible=false;c.star.visible=false;
      save.stats.coins++;earn(25,'Goldene Münze gefunden 🪙');
    }
  });
}

/* Shop-Kiosk am Marktplatz */
(function shopKiosk(){
  const g=new THREE.Group();g.position.set(26,0,8);g.rotation.y=-Math.PI/5;world.add(g);
  box(g,6,3.4,4.5,M(0xfff7ed,{map:TEX.plaster}),0,1.7,0);
  box(g,6.6,.25,5.4,M(0x16a34a),0,3.6,.4);
  box(g,5,1.9,.16,MAT.glass,0,1.55,2.32);
  sign(g,'🛒 SHOP · B',5.6,1.25,0,4.55,2.1,0,'#14532d','#ffffff');
  sign(g,'Autos · Möbel · Kleidung',5.2,.85,0,.55,2.42,0,'#f59e0b','#111827');
  collide(26,8,6.5,6.5);
})();


/* ---------- Auto klauen + Polizei-Verfolgung (Sterne, Sirene, entkommen/verhaftet) ---------- */
const wanted={stars:0,escape:0,bust:0,chaseTime:0,seen:true,nearest:1e9};
/* Verhaftung leicht erreichbar: Polizei nah (bis 16 m) + langsam/stehend.
   bust läuft 0..BUST_FULL; der rote Balken im HUD zeigt den Fortschritt. */
const BUST_FULL=1.2,BUST_RADIUS=16;
let sirenAudio=null,sirenOsc=null,sirenGain=null,sirenTimer=0;
function updateWantedUI(){
  const hud=$('wantedHud');
  hud.style.display=wanted.stars>0?'block':'none';
  $('wantedStars').textContent='⭐'.repeat(wanted.stars)+'☆'.repeat(5-wanted.stars);
  const pct=Math.round(clamp(wanted.bust/BUST_FULL,0,1)*100);
  const bar=$('bustBar');if(bar)bar.style.width=pct+'%';
  const hint=$('wantedHint');
  if(hint)hint.textContent=pct>3?('🚔 VERHAFTUNG '+pct+'% – fahr schnell weg!')
    :(wanted.nearest<22?'🚔 Polizei ist nah! Nicht langsam werden!'
    :'Fahr weit weg und versteck dich!');
}
function sirenStart(){
  try{
    if(!sirenAudio){
      sirenAudio=new (window.AudioContext||window.webkitAudioContext)();
      sirenOsc=sirenAudio.createOscillator();sirenGain=sirenAudio.createGain();
      sirenOsc.type='triangle';sirenOsc.frequency.value=720;sirenGain.gain.value=0;
      sirenOsc.connect(sirenGain);sirenGain.connect(sirenAudio.destination);sirenOsc.start();
    }
    if(sirenAudio.state==='suspended')sirenAudio.resume();
  }catch(e){}
}
function sirenStop(){if(sirenGain)sirenGain.gain.value=0;}
function policeSpawnPos(i){
  const a=rand(0,Math.PI*2),dist=30+i*7;
  let x=state.pos.x+Math.cos(a)*dist,z=state.pos.z+Math.sin(a)*dist;
  // auf nächste Stadtstraße setzen (Straßen bei -120..120 alle 60)
  if(Math.abs(state.pos.x)<170&&Math.abs(state.pos.z)<170){
    if(i%2===0)x=Math.round(clamp(x,-120,120)/60)*60;
    else z=Math.round(clamp(z,-120,120)/60)*60;
    x=clamp(x,-140,140);z=clamp(z,-140,140);
  }
  return[x,z];
}
function activatePolice(){
  policeCars.forEach((pc,i)=>{
    const should=i<wanted.stars;
    if(should&&!pc.userData.active){
      const sp=policeSpawnPos(i);
      pc.position.set(sp[0],0,sp[1]);pc.visible=true;pc.userData.active=true;
      pc.userData.speed=0;
      pc.userData.heading=Math.atan2(state.pos.x-sp[0],state.pos.z-sp[1]);
      pc.rotation.y=pc.userData.heading;
    }else if(!should&&pc.userData.active){
      pc.userData.active=false;pc.visible=false;pc.position.set(-320+i*8,0,-320);
    }
  });
}
function stealCar(v){
  v.userData.stolen=true;v.userData.claimed=true; // Stadt-Auto fährt nicht mehr selbst
  save.stats.stolen=(save.stats.stolen||0)+1;saveGame();
  wanted.stars=clamp(Math.max(wanted.stars+1,2),1,5);
  wanted.escape=0;wanted.bust=0;wanted.chaseTime=0;wanted.nearest=1e9;
  updateWantedUI();activatePolice();sirenStart();
  message('🚨 AUTO GEKLAUT! Polizei verfolgt dich '+'⭐'.repeat(wanted.stars)+'! Ist sie nah an dir und du fährst langsam oder stehst, wirst du VERHAFTET → Handschellen → Gefängnis! Schnell wegfahren = entkommen.');
}
function endWanted(escaped){
  wanted.stars=0;wanted.escape=0;wanted.bust=0;wanted.chaseTime=0;
  updateWantedUI();activatePolice();sirenStop();
  cars.forEach(c=>{if(c.userData.stolen)c.userData.stolen=false;});
  if(escaped){save.stats.escapes=(save.stats.escapes||0)+1;saveGame();
    message('🎉 ENTKOMMEN! Die Polizei hat dich verloren. Sterne weg!');}
}
function busted(){
  const fine=Math.min(save.money,100*wanted.stars);
  save.money-=fine;save.stats.busted=(save.stats.busted||0)+1;saveGame();updateMoneyUI();
  const stars=wanted.stars;
  if(window.__vrStartArrest){window.__vrStartArrest(stars,fine);return;}
  if(state.mode!=='walk'){state.mode='walk';state.vehicle=null;player.visible=true;updateModeLabel();}
  state.pos.set(0,0,17);state.yaw=0;state.velY=0;
  endWanted(false);
  message('🚔 VERHAFTET! Geldstrafe: '+fine+' €.');
}
function playerSpeedMs(){
  if(state.mode==='walk')return (keys.KeyW||keys.KeyA||keys.KeyS||keys.KeyD)?(keys.ShiftLeft?11:5.6):0;
  if(state.vehicle)return Math.abs(state.vehicle.userData.speed||0);
  return 0;
}
function updatePolice(dt){
  // Blaulicht blinken lassen (auch ohne Verfolgung aus)
  const flash=Math.floor(elapsed*3.2)%2===0;
  policeCars.forEach(pc=>{
    if(pc.userData.policeLights){
      pc.userData.policeLights[0].emissiveIntensity=flash?2.2:.2;
      pc.userData.policeLights[1].emissiveIntensity=flash?.2:2.2;
    }
  });
  if(wanted.stars<=0)return;
  wanted.chaseTime+=dt;
  // Sterne steigen, wenn Verfolgung lange dauert und Polizei dich sieht
  if(wanted.chaseTime>28&&wanted.stars<5&&wanted.seen){
    wanted.chaseTime=0;wanted.stars++;updateWantedUI();activatePolice();
    message('🚨 Mehr Polizei! Jetzt '+'⭐'.repeat(wanted.stars));
  }
  let nearest=1e9;
  const pSpeed=playerSpeedMs();
  policeCars.forEach((pc,i)=>{
    if(!pc.userData.active)return;
    const u=pc.userData;
    const dx=state.pos.x-pc.position.x,dz=state.pos.z-pc.position.z;
    const dist=Math.hypot(dx,dz);nearest=Math.min(nearest,dist);
    /* Festhängen an Gebäuden verhindern: hängt ein Polizeiauto fest und ist
       noch in Sichtweite (nicht weit weg = Entkommen bleibt möglich),
       setzt es sich auf eine Straße in der Nähe neu an. */
    u.stuckT=(u.stuckT||0)+dt;
    if(u.stuckT>2.5){
      const moved=u.lastX===undefined?99:Math.hypot(pc.position.x-u.lastX,pc.position.z-u.lastZ);
      if(moved<1&&dist>18&&dist<58){
        const sp=policeSpawnPos(i);
        pc.position.set(sp[0],0,sp[1]);u.speed=8;
        u.heading=Math.atan2(state.pos.x-sp[0],state.pos.z-sp[1]);
      }
      u.lastX=pc.position.x;u.lastZ=pc.position.z;u.stuckT=0;
    }
    // Ziel leicht vor dem Spieler (Abfangen statt Hinterherfahren)
    let tx=state.pos.x,tz=state.pos.z;
    if(state.mode==='car'&&state.vehicle){
      const lead=clamp(pSpeed*.35,0,9);
      tx+=Math.sin(state.vehicle.userData.heading)*lead;
      tz+=Math.cos(state.vehicle.userData.heading)*lead;
    }
    const targetHeading=Math.atan2(tx-pc.position.x,tz-pc.position.z);
    let diff=((targetHeading-u.heading+Math.PI*3)%(Math.PI*2))-Math.PI;
    u.heading+=clamp(diff,-2.6*dt,2.6*dt);
    const maxSpeed=(state.mode==='walk'?15:27+wanted.stars*2)+clamp(dist/18,0,12);
    /* Nah dran: nicht zu früh abbremsen, sondern wirklich ranfahren und
       neben dem Spieler stehen bleiben (damit Verhaftung auslösen kann). */
    const want=dist<4.5?pSpeed
      :dist<9?Math.min(maxSpeed,Math.max(7,pSpeed+4))
      :maxSpeed;
    u.speed=lerp(u.speed,want,dt*2.2);
    pc.position.x+=Math.sin(u.heading)*u.speed*dt;
    pc.position.z+=Math.cos(u.heading)*u.speed*dt;
    pc.position.y=0;pc.rotation.set(0,u.heading,0);
    collideMove(pc.position,1.55);
    u.wheels.forEach(w=>w.rotation.x+=u.speed*dt/.42);
    // Polizei blockiert sanft: geklautes Auto wird langsamer (keine Gewalt/Schaden)
    if(state.mode==='car'&&state.vehicle&&dist<10)
      state.vehicle.userData.speed*=Math.pow(dist<6?.12:.35,dt);
  });
  wanted.nearest=nearest;
  wanted.seen=nearest<42&&state.pos.y<14;
  // Entkommen: Polizei sieht dich nicht mehr -> Sterne sinken
  if(!wanted.seen){
    wanted.escape+=dt;
    if(wanted.escape>11){
      wanted.escape=0;wanted.stars--;updateWantedUI();activatePolice();
      if(wanted.stars<=0){endWanted(true);return;}
      message('👀 Polizei verliert dich … noch '+'⭐'.repeat(wanted.stars)+' – bleib versteckt!');
    }
  }else wanted.escape=Math.max(0,wanted.escape-dt*2);
  /* Verhaftet: Polizei nah = verhaftet, auch fahrend langsam.
     Früher: nur <8,5 m und <3,2 m/s (~11 km/h) für 2,6 s am Stück –
     praktisch nie erreichbar. Jetzt: bis 16 m, bis ~29 km/h voll,
     bis ~50 km/h langsamer Fortschritt, sehr nah dran sogar schneller.
     Fortschritt zerfällt nur langsam, kurze Pausen zählen also mit. */
  let bustRate=0;
  if(nearest<BUST_RADIUS&&state.pos.y<3){
    if(pSpeed<=8)bustRate=nearest<=7?1.6:nearest<=11?1.2:.8;
    else if(pSpeed<=14&&nearest<=10)bustRate=.55;
    else if(pSpeed<=18&&nearest<=6.5)bustRate=.35;
  }
  if(bustRate>0){
    const before=wanted.bust;
    wanted.bust+=dt*bustRate;
    if(before<.25&&wanted.bust>=.25)
      message('🚔 Polizei: „Halt! Stehen bleiben!“ Der rote Balken oben füllt sich – fahr schnell weg oder lass dich verhaften!');
    if(wanted.bust>=BUST_FULL){updateWantedUI();busted();return;}
  }else wanted.bust=Math.max(0,wanted.bust-dt*.35);
  updateWantedUI();
  // Sirene: zwei Töne im Wechsel, leise
  if(sirenOsc&&sirenGain){
    sirenTimer+=dt;
    sirenOsc.frequency.value=Math.floor(sirenTimer*1.7)%2?920:660;
    sirenGain.gain.value=nearest<75?.016:.006;
  }
}
updateWantedUI();
window.__vrWanted=wanted;window.__vrPolice=policeCars;
window.__vrSteal=stealCar;window.__vrUpdatePolice=updatePolice;

/* 1.-Person-Ansicht zu Fuß */
function toggleFirstPerson(){
  if(state.mode!=='walk'){message('1.-Person-Ansicht geht zu Fuß (V). Im Fahrzeug: C für Innenkamera.');return;}
  state.cameraMode=state.cameraMode===1?0:1;
  player.visible=state.cameraMode!==1;
  updateModeLabel();
  message(state.cameraMode===1?'👀 1.-Person-Ansicht: Maus ziehen = umsehen, WASD laufen, V = wieder raus.'
    :'Verfolgerkamera.');
}
$('firstPersonBtn').addEventListener('click',toggleFirstPerson);

function collideMove(pos,radius){
  for(const c of colliders){
    if(c.y1!==undefined&&(pos.y+1.7<c.y1||pos.y>=c.y2))continue;
    if(pos.x>c.x1-radius&&pos.x<c.x2+radius&&pos.z>c.z1-radius&&pos.z<c.z2+radius){
      const dxl=Math.abs(pos.x-(c.x1-radius)),dxr=Math.abs(pos.x-(c.x2+radius));
      const dzl=Math.abs(pos.z-(c.z1-radius)),dzr=Math.abs(pos.z-(c.z2+radius));
      const m=Math.min(dxl,dxr,dzl,dzr);
      if(m===dxl)pos.x=c.x1-radius;else if(m===dxr)pos.x=c.x2+radius;
      else if(m===dzl)pos.z=c.z1-radius;else pos.z=c.z2+radius;
    }
  }
  pos.x=clamp(pos.x,-760,860);pos.z=clamp(pos.z,-600,560);
}

/* ---------- Bewegung / Physik ---------- */
const clock=new THREE.Clock();
let elapsed=0;
function inputAxis(){
  return{
    f:(keys.KeyW||keys.ArrowUp?1:0)-(keys.KeyS||keys.ArrowDown?1:0),
    s:(keys.KeyD||keys.ArrowRight?1:0)-(keys.KeyA||keys.ArrowLeft?1:0)
  };
}
function groundHeightAt(pos){
  // Treppe im Haus (links): unten z=93,4 -> oben z=78, Höhe 5
  if(pos.x>66.5&&pos.x<72&&pos.z>77&&pos.z<94.5)
    return clamp((93.4-pos.z)/15.4,0,1)*5.2;
  // Obergeschoss + Balkon
  if(pos.y>2.6&&pos.x>67&&pos.x<105&&pos.z>74&&pos.z<105)return 5.2;
  if(pos.y>2.6&&pos.x>90&&pos.x<98.2&&pos.z>=105&&pos.z<109)return 5.2;
  // Bürgersteig leicht erhöht
  if(pos.y<1.2)for(const r of sidewalkRects)
    if(pos.x>r.x1&&pos.x<r.x2&&pos.z>r.z1&&pos.z<r.z2)return .15;
  return 0;
}
function updateWalk(dt){
  if(window.__vrPcOpen||window.__vrLookOpen||window.__vrProfileOpen||window.__vrHelpOpen)return 0;
  if(window.__vrLying)return 0;
  const run=keys.ShiftLeft||keys.ShiftRight;
  let speed=run?11:5.6;
  if(window.__vrHandcuffed)speed=Math.min(speed,4.2);
  if(save.owned.includes('skateboard'))speed*=1.35;
  if(save.owned.includes('turboschuhe'))speed*=1.25;
  const f=(keys.KeyW?1:0)-(keys.KeyS?1:0);
  const s=(keys.KeyD?1:0)-(keys.KeyA?1:0);
  const sin=Math.sin(state.yaw),cos=Math.cos(state.yaw);
  // Kamera schaut in -sin/-cos-Richtung; W läuft von der Kamera weg
  let mx=(-sin*f)+(cos*s),mz=(-cos*f)+(-sin*s);
  const len=Math.hypot(mx,mz);
  if(len>0){
    mx/=len;mz/=len;
    state.pos.x+=mx*speed*dt;state.pos.z+=mz*speed*dt;
    state.heading=Math.atan2(mx,mz);
    state.walkPhase+=dt*(run?13:9);
  }
  if(keys.Space&&state.onGround&&!window.__vrHandcuffed){
    state.velY=save.owned.includes('turboschuhe')?8.2:6.2;state.onGround=false;}
  const ground=groundHeightAt(state.pos);
  if(state.onGround&&Math.abs(ground-state.pos.y)<.85){
    state.pos.y=ground;state.velY=0; // Treppe/Bürgersteig rauf und runter
  }else{
    state.velY-=18*dt;state.pos.y+=state.velY*dt;
    if(state.pos.y<=ground){state.pos.y=ground;state.velY=0;state.onGround=true;}
    else if(state.pos.y>ground+.05)state.onGround=false;
  }
  collideMove(state.pos,.55);
  player.position.copy(state.pos);
  player.rotation.y=state.heading;
  const swing=len>0?Math.sin(state.walkPhase)*.65:0;
  player.userData.legs[0].rotation.x=swing;
  player.userData.legs[1].rotation.x=-swing;
  player.position.y=state.pos.y+(len>0?Math.abs(Math.sin(state.walkPhase))*.07:0);
  if(state.cameraMode===1)player.visible=false;
  return len>0?speed*3.6:0;
}
function updateCar(dt){
  const v=state.vehicle,u=v.userData;
  const gas=(keys.KeyW||keys.ArrowUp?1:0)-(keys.KeyS||keys.ArrowDown?1:0);
  const steer=(keys.KeyA||keys.ArrowLeft?1:0)-(keys.KeyD||keys.ArrowRight?1:0);
  const max=keys.ShiftLeft||keys.ShiftRight?42:29;
  u.speed+=gas*(gas>0?15:20)*dt;
  u.speed-=u.speed*(keys.Space?2.4:.35)*dt;
  u.speed=clamp(u.speed,-11,max);
  if(Math.abs(u.speed)>.15)
    u.heading+=steer*clamp(Math.abs(u.speed)/9,.25,1.15)*dt*Math.sign(u.speed);
  v.position.x+=Math.sin(u.heading)*u.speed*dt;
  v.position.z+=Math.cos(u.heading)*u.speed*dt;
  v.position.y=0;v.rotation.set(0,u.heading,0);
  collideMove(v.position,1.55);
  u.wheels.forEach((w,i)=>{w.rotation.x+=u.speed*dt/.42;
    if(i<2)w.rotation.y=steer*.42;});
  if(u.steerWheel)u.steerWheel.rotation.z=steer*1.4;
  state.pos.copy(v.position);save.stats.car+=Math.abs(u.speed)*dt;
  return Math.abs(u.speed)*3.6;
}
function updatePlane(dt){
  const v=state.vehicle,u=v.userData;
  if(keys.KeyW)u.throttle=clamp(u.throttle+dt*.42,0,1);
  if(keys.KeyS)u.throttle=clamp(u.throttle-dt*.5,0,1);
  const maxSpeed=u.type==='jet'?125:u.type==='fighter'?150:72;
  const accel=u.throttle*(u.type==='prop'?13:22)-u.speed*.055-(u.pitch>0?u.pitch*9:0);
  u.speed=clamp(u.speed+accel*dt,0,maxSpeed);
  const airborne=v.position.y>u.groundY+.25;
  const liftSpeed=u.type==='jet'?52:u.type==='fighter'?58:27;
  // Steuern: A/D + Pfeile rollen, Pfeil hoch/runter Nase (GeoFS-artig)
  const rollIn=(keys.KeyA||keys.ArrowLeft?1:0)-(keys.KeyD||keys.ArrowRight?1:0);
  const pitchIn=(keys.ArrowUp?1:0)-(keys.ArrowDown?1:0);
  if(airborne||u.speed>liftSpeed*.72){
    u.roll=clamp(u.roll+rollIn*dt*1.5,-1.05,1.05);
    u.pitch=clamp(u.pitch+pitchIn*dt*.85,-.62,.68);
  }else{
    u.roll=lerp(u.roll,0,dt*4);u.pitch=lerp(u.pitch,0,dt*4);
    // Am Boden lenken mit A/D
    u.heading+=rollIn*dt*clamp(u.speed/22,0,.75);
  }
  if(!rollIn)u.roll=lerp(u.roll,0,dt*(airborne?.65:4));
  if(airborne)u.heading-=Math.sin(u.roll)*dt*clamp(u.speed/55,.25,1.15);
  const dir=new THREE.Vector3(
    Math.sin(u.heading)*Math.cos(u.pitch),
    Math.sin(u.pitch),
    Math.cos(u.heading)*Math.cos(u.pitch));
  v.position.addScaledVector(dir,u.speed*dt);
  // Auftrieb / Schwerkraft einfach
  if(u.speed<liftSpeed&&v.position.y>u.groundY)
    v.position.y-=(liftSpeed-u.speed)*dt*.16;
  if(v.position.y<=u.groundY){
    if(airborne&&u.pitch<-.32&&u.speed>25)
      message('Harte Landung! Nase vor dem Aufsetzen leicht hochziehen (↑).');
    else if(airborne)message('Gelandet. Mit S Schub wegnehmen, X aussteigen.');
    v.position.y=u.groundY;
    if(u.pitch<0)u.pitch=lerp(u.pitch,0,dt*5);
    if(u.speed<liftSpeed*.8)u.pitch=lerp(u.pitch,0,dt*3);
  }
  v.position.x=clamp(v.position.x,-420,760);
  v.position.z=clamp(v.position.z,-620,620);
  v.position.y=Math.min(v.position.y,420);
  v.rotation.order='YXZ';
  v.rotation.set(-u.pitch,u.heading,u.roll);
  u.props.forEach(p=>p.rotation.z+=dt*(4+u.throttle*55));
  state.pos.copy(v.position);if(v.position.y>u.groundY+.5)save.stats.plane+=u.speed*dt;
  return u.speed*3.6;
}
function updateBoat(dt){
  const v=state.vehicle,u=v.userData;
  const gas=(keys.KeyW||keys.ArrowUp?1:0)-(keys.KeyS||keys.ArrowDown?1:0);
  const steer=(keys.KeyA||keys.ArrowLeft?1:0)-(keys.KeyD||keys.ArrowRight?1:0);
  u.speed+=gas*(gas>0?7.5:9)*dt;
  u.speed-=u.speed*(keys.Space?1.6:.28)*dt;
  u.speed=clamp(u.speed,-4.5,19);
  if(Math.abs(u.speed)>.2)
    u.heading+=steer*clamp(Math.abs(u.speed)/11,.18,.75)*dt*Math.sign(u.speed);
  v.position.x+=Math.sin(u.heading)*u.speed*dt;
  v.position.z+=Math.cos(u.heading)*u.speed*dt;
  // Nur auf dem Wasser bleiben: Kai, Pier, Leuchtturm, Schiffe ausweichen
  v.position.x=clamp(v.position.x,-330,330);
  v.position.z=clamp(v.position.z,240,435);
  if(v.position.z<246&&Math.abs(v.position.x)<185)v.position.z=246;
  if(Math.abs(v.position.x)<12&&v.position.z>232&&v.position.z<298)
    v.position.x=v.position.x>=0?12:-12;
  // Schiffe als Rechtecke (Länge liegt quer), Leuchtturm/Segelboote als Kreise
  [[-74,-4,253,271],[24,84,255,273],[-130,-94,251,265]].forEach(r=>{
    if(v.position.x>r[0]&&v.position.x<r[1]&&v.position.z>r[2]&&v.position.z<r[3]){
      const dl=v.position.x-r[0],dr=r[1]-v.position.x,dn=v.position.z-r[2],ds=r[3]-v.position.z;
      const m=Math.min(dl,dr,dn,ds);
      if(m===dl)v.position.x=r[0];else if(m===dr)v.position.x=r[1];
      else if(m===dn)v.position.z=r[2];else v.position.z=r[3];
      u.speed*=.55;
    }
  });
  [[15,289,11],[118,256,10],[140,278,10]].forEach(o=>{
    const dx=v.position.x-o[0],dz=v.position.z-o[1],d=Math.hypot(dx,dz);
    if(d<o[2]&&d>.01){v.position.x=o[0]+dx/d*o[2];v.position.z=o[1]+dz/d*o[2];u.speed*=.55;}
  });
  v.position.y=Math.sin(elapsed*1.15+u.phase)*.14;
  v.rotation.order='YXZ';
  v.rotation.set(Math.sin(elapsed*1.3+u.phase)*.018-clamp(u.speed*.0022,0,.045),
    u.heading,Math.sin(elapsed*.95+u.phase)*.028-steer*clamp(Math.abs(u.speed)/60,0,.14));
  if(u.wheel)u.wheel.rotation.z=steer*1.5;
  if(u.wake)u.wake.material.opacity=clamp(Math.abs(u.speed)/26,0,.55);
  state.pos.copy(v.position);save.stats.boat+=Math.abs(u.speed)*dt;
  return Math.abs(u.speed)*3.6;
}
function updateAI(dt){
  for(const r of aiRoutes){
    if(r.car===state.vehicle||r.car.userData.claimed)continue;
    r.pos+=r.speed*dt;
    if(r.pos>138)r.pos=-138;if(r.pos<-138)r.pos=138;
    const lane=r.speed>0?3.2:-3.2;
    if(r.horizontal){
      r.car.position.set(r.pos,0,r.line+lane);
      r.car.userData.heading=r.speed>0?Math.PI/2:-Math.PI/2;
    }else{
      r.car.position.set(r.line-lane,0,r.pos);
      r.car.userData.heading=r.speed>0?0:Math.PI;
    }
    r.car.rotation.y=r.car.userData.heading;
    r.car.userData.wheels.forEach(w=>w.rotation.x+=Math.abs(r.speed)*dt/.42);
  }
}
function placeName(p){
  for(const city of CITIES){
    if(city.id==='hauptstadt')continue;
    if(Math.abs(p.x-city.x)<118&&Math.abs(p.z-city.z)<118){
      if(Math.hypot(p.x-city.houseX,p.z-city.houseZ)<26)
        return'🏠 slingshot_bwai · '+city.name;
      if(Math.hypot(p.x-city.x,p.z-city.z)<32)return city.name+' Marktplatz';
      return city.name;
    }
  }
  if(p.x>-266&&p.x<-204&&p.z>-84&&p.z<24){
    if(p.z>=-36)return Math.abs(p.x+235)<17&&p.z>-12&&p.z<14?'Gefängnis Basketball':'Gefängnis Großer Hof';
    if(p.x<-246&&p.z<-46)return'Gefängnis Kantine';
    if(p.x<-246)return'Gefängnis Duschen';
    if(p.x>-220&&p.z>-55)return'Gefängnis Besuch';
    if(p.z<-62)return'Gefängnis Zellenblock';
    return'Gefängnis Hof';
  }
  if(p.x<-192&&p.z>-92&&p.z<32)return'Gefängnis';
  if(p.x>225)return'Flughafen';
    if(Math.hypot(p.x-86,p.z-90)<26)return'Mein Haus';
  if(Math.hypot(p.x-132,p.z-90)<30)return'Garage neben Haus';
  if(p.z>172)return'Seehafen';
  if(p.z<-136&&p.z>-164&&Math.abs(p.x)<68)return'Palast innen';
  if(p.z<-104&&Math.abs(p.x)<82)return'Palast';
  if(p.x>-112&&p.x<-68&&p.z>72&&p.z<108)return'Tennisplatz';
  if(Math.hypot(p.x,p.z)<34)return'Marktplatz';
  return'Hauptstadt';
}
function updateCamera(dt){
  const v=state.vehicle;
  if(state.mode==='billard'){
    camera.position.lerp(new THREE.Vector3(81,13.6,104.5),1-Math.pow(.001,dt));
    camera.lookAt(81,6.4,96.6);return;}
  if(state.mode==='tennis'){
    camera.position.lerp(new THREE.Vector3(-90,27,124),1-Math.pow(.001,dt));
    camera.lookAt(-90,0,88);return;}
  if(state.mode==='swim'){
    const eye=new THREE.Vector3(state.pos.x,state.pos.y+2.6,state.pos.z);
    const cx=eye.x+Math.sin(state.yaw)*Math.cos(state.pitch)*9;
    const cz=eye.z+Math.cos(state.yaw)*Math.cos(state.pitch)*9;
    camera.position.lerp(new THREE.Vector3(cx,Math.max(state.pos.y+2.2,eye.y+Math.sin(state.pitch)*9),cz),1-Math.pow(.001,dt));
    camera.lookAt(eye.x,eye.y-.4,eye.z);return;}
  if(state.mode==='walk'&&state.cameraMode===1){
    // 1.-Person-Ansicht: Augenhöhe, Maus zieht = umsehen
    player.visible=false;
    const eye=new THREE.Vector3(state.pos.x,state.pos.y+1.72,state.pos.z);
    camera.position.copy(eye);
    const lookPitch=clamp(-(state.pitch-.32),-.95,.95);
    const fwd=new THREE.Vector3(
      -Math.sin(state.yaw)*Math.cos(lookPitch),Math.sin(lookPitch),
      -Math.cos(state.yaw)*Math.cos(lookPitch));
    camera.lookAt(eye.clone().add(fwd));
    return;
  }
  if(state.mode==='walk')player.visible=true;
  if(state.mode==='arrest'&&v&&state.cameraMode===1){
    v.updateMatrixWorld();
    const eye=new THREE.Vector3(.42,1.5,-.95).applyMatrix4(v.matrixWorld);
    camera.position.lerp(eye,1-Math.pow(.0001,dt));
    const fwd=new THREE.Vector3(-.25,-.06,1).transformDirection(v.matrixWorld);
    camera.lookAt(eye.clone().add(fwd));return;}
  if(state.mode!=='walk'&&v&&state.cameraMode===1){
    // Innen: Auto-Fahrersitz bzw. Flugzeug-Cockpit
    v.updateMatrixWorld();
    const local=state.mode==='car'
      ?new THREE.Vector3(-.42,1.55,.35)
      :state.mode==='boat'?new THREE.Vector3(0,2.55,-1.5)
      :new THREE.Vector3(-v.userData.R*.48,v.userData.R*.62,
          v.userData.L/2-v.userData.R*.75);
    const worldPos=local.clone().applyMatrix4(v.matrixWorld);
    camera.position.lerp(worldPos,1-Math.pow(.0001,dt));
    const fwd=new THREE.Vector3(0,state.mode==='plane'?.02:-.03,1)
      .transformDirection(v.matrixWorld);
    camera.lookAt(worldPos.clone().add(fwd));
    return;
  }
  let target=state.pos.clone();
  let dist=state.zoom;
  if(state.mode==='walk')dist=state.cameraMode===2?20:state.zoom;
  if(state.mode==='car')dist=state.cameraMode===2?24:11;
  if(state.mode==='boat')dist=state.cameraMode===2?34:17;
  if(state.mode==='plane')dist=state.cameraMode===2?58:(state.vehicle.userData.type==='jet'?46:28);
  const height=state.mode==='walk'?2.2:state.mode==='plane'?5:state.mode==='boat'?4.2:3.2;
  target.y+=height*.55;
  // Im Fahrzeug Kamera hinter Heading ausrichten, Maus-Yaw wirkt relativ
  let yaw=state.yaw;
  if(state.mode!=='walk'&&v&&!dragging){
    const desired=v.userData.heading+Math.PI;
    let diff=((desired-state.yaw+Math.PI*3)%(Math.PI*2))-Math.PI;
    state.yaw+=diff*Math.min(1,dt*2.2);yaw=state.yaw;
  }
  const cx=target.x+Math.sin(yaw)*Math.cos(state.pitch)*dist;
  const cz=target.z+Math.cos(yaw)*Math.cos(state.pitch)*dist;
  const cy=Math.max(1.4,target.y+Math.sin(state.pitch)*dist);
  camera.position.lerp(new THREE.Vector3(cx,cy,cz),1-Math.pow(.001,dt));
  camera.lookAt(target.x,target.y+height*.45,target.z);
}
/* ---------- Türen (Q), Billard, Baden/Schwimmen, Familie ---------- */
/* ===== Haustüren: Q öffnet/schließt, geschlossene Türen blockieren ===== */
const doors=[];
function makeDoor(name,cx,baseY,cz,vertical,width,height,mat,openAngle){
  const pivot=new THREE.Group();
  pivot.position.set(vertical?cx:cx-width/2,baseY,vertical?cz-width/2:cz);
  pivot.rotation.y=vertical?-Math.PI/2:0;
  world.add(pivot);
  const panel=box(pivot,width,height,.16,mat,width/2,height/2,0);
  box(pivot,width*.72,height*.34,.05,M(0xffffff,{map:TEX.wood,roughness:.8}),width/2,height*.68,.11);
  box(pivot,width*.72,height*.3,.05,M(0xffffff,{map:TEX.wood,roughness:.8}),width/2,height*.28,.11);
  sph(pivot,.11,MAT.gold,width-.28,height*.48,.18);
  sph(pivot,.11,MAT.gold,width-.28,height*.48,-.18);
  const col={x1:0,x2:0,z1:0,z2:0,y1:baseY,y2:baseY+height};
  colliders.push(col);
  const door={name,pivot,open:false,angle:0,closedAngle:vertical?-Math.PI/2:0,
    openAngle:(vertical?-Math.PI/2:0)+(openAngle||1.85),cx,cz,baseY,width,vertical,col};
  doors.push(door);updateDoorCollider(door);return door;
}
function updateDoorCollider(d){
  if(d.open||Math.abs(d.angle)>.25){d.col.x1=d.col.x2=9999;d.col.z1=d.col.z2=9999;}
  else if(d.vertical){d.col.x1=d.cx-.3;d.col.x2=d.cx+.3;d.col.z1=d.cz-d.width/2;d.col.z2=d.cz+d.width/2;}
  else{d.col.x1=d.cx-d.width/2;d.col.x2=d.cx+d.width/2;d.col.z1=d.cz-.3;d.col.z2=d.cz+.3;}
}
if(homeDoor)homeDoor.visible=false; // alte Schiebetür -> echte Q-Tür
makeDoor('Haustür',86,0,105,false,2.1,3.9,M(0x6b3f22,{map:TEX.wood}),1.85);
makeDoor('Schlafzimmertür',81,0,91,false,2,3.6,M(0x9a6a42,{map:TEX.wood}),-1.85);
makeDoor('Badezimmertür',95.9,0,87,false,1.8,3.6,M(0x7dd3fc,{roughness:.5}),1.85);
makeDoor('Schlafzimmertür oben',90,5.2,83.9,true,1.8,3.6,M(0x9a6a42,{map:TEX.wood}),1.85);
makeDoor('Bad-2-Tür',90,5.2,97.9,true,1.8,3.6,M(0x7dd3fc,{roughness:.5}),-1.85);
makeDoor('Billardzimmer-Tür',84.9,5.2,92.5,false,1.8,3.6,M(0x166534,{roughness:.6}),1.85);
makeDoor('Gästezimmer-Tür',79,5.2,98.9,true,1.8,3.6,M(0xc2410c,{roughness:.6}),1.85);
makeDoor('Balkontür',94,5.2,105,false,3.4,3.6,MAT.glass,-1.7);
makeDoor('Garagen-Tür',109,0,105.5,true,3,4.4,M(0x39465a,{roughness:.5}),1.85);
function nearestDoor(){
  let best=null,bd=3.6;
  doors.forEach(d=>{
    const dist=Math.hypot(state.pos.x-d.cx,state.pos.z-d.cz);
    if(Math.abs(state.pos.y-d.baseY)<2.6&&dist<bd){bd=dist;best=d;}
  });return best;
}
function setDoor(d,open,quiet){
  d.open=open;updateDoorCollider(d);
  if(!quiet)message((open?'🚪 ':'🔒 ')+d.name+(open?' offen.':' zu.'));
}
window.__vrToggleDoor=function(){
  if(state.mode!=='walk')return;
  const d=nearestDoor();
  if(!d){message('Keine Tür in der Nähe. Stelle dich vor eine Haustür und drücke Q.');return;}
  setDoor(d,!d.open);
};
window.__vrUpdateDoors=function(dt){
  doors.forEach(d=>{
    const target=d.open?d.openAngle:d.closedAngle;
    d.pivot.rotation.y=lerp(d.pivot.rotation.y,target,Math.min(1,dt*6));
    d.angle=d.pivot.rotation.y-d.closedAngle;
    updateDoorCollider(d);
  });
};
window.__vrDoors=doors;

/* ===== Schwimmbad am Seehafen ===== */
(function pool(){
  const cx=218,cz=214;
  plane(world,46,32,MAT.concrete,cx,.06,cz);
  plane(world,38,24,M(0x7dd3fc,{roughness:.6}),cx,.1,cz);
  // Beckenrand + Wasser + Bahnen
  box(world,36,.9,1,MAT.white,cx,.45,cz-10.5);
  box(world,14,.9,1,MAT.white,cx-11,.45,cz+10.5);box(world,14,.9,1,MAT.white,cx+11,.45,cz+10.5);
  box(world,1,.9,22,MAT.white,cx-17.5,.45,cz);box(world,1,.9,22,MAT.white,cx+17.5,.45,cz);
  const water=plane(world,34,20,M(0x22b8f0,{transparent:true,opacity:.78,roughness:.12}),cx,.62,cz);
  water.userData.poolWater=true;
  for(let i=-2;i<=2;i++)plane(world,32,.32,MAT.white,cx,.66,cz+i*3.6);
  for(let i=0;i<12;i++)sph(world,.32,M([0xef4444,0xfacc15,0xffffff,0x2563eb][i%4]),
    cx-15+i*2.7,.78,cz-8.6);
  // Leiter + Sprungbrett + Rutsche
  [-.7,.7].forEach(dx=>cyl(world,.07,.07,1.7,MAT.chrome,cx+dx,.85,cz+10.1,8));
  for(let i=0;i<3;i++)box(world,1.5,.09,.34,MAT.chrome,cx,.35+i*.42,cz+10.1);
  box(world,1.4,2.2,1.4,MAT.concrete,cx-19.5,1.1,cz);
  box(world,5.4,.22,1.25,M(0x0ea5e9),cx-16.8,2.35,cz);
  const slide=box(world,1.5,.22,8,M(0xf59e0b),cx+15,1.7,cz-13.5);slide.rotation.x=.42;
  box(world,1.7,3,1.2,MAT.dark,cx+15,1.5,cz-16.8);
  // Liegen, Schirme, Rettungsturm, Schild
  [[-14,14],[-7,14],[9,14],[15,14]].forEach((p,i)=>{
    box(world,2.1,.32,4.4,M([0x38bdf8,0xf472b6,0xfacc15,0x4ade80][i]),cx+p[0],.42,cz+p[1]);
    box(world,2.1,.9,.3,MAT.white,cx+p[0],.75,cz+p[1]+2);
    cyl(world,.07,.09,3.6,MAT.chrome,cx+p[0]+1.8,1.8,cz+p[1],8);
    cone(world,2.5,1,M([0xef4444,0x2563eb,0xf59e0b,0xec4899][i]),cx+p[0]+1.8,3.85,cz+p[1],16);
  });
  box(world,2.4,4.6,2.4,MAT.white,cx-20,2.3,cz+13);
  box(world,3,.3,3,MAT.red,cx-20,4.85,cz+13);
  sign(world,'🏊 SCHWIMMBAD · E BADEN',17,2.2,cx,6.4,cz+16.5,0,'#075985','#ffffff');
  box(world,.7,6.4,.7,MAT.dark,cx-7.5,3.2,cz+16.8);box(world,.7,6.4,.7,MAT.dark,cx+7.5,3.2,cz+16.8);
  // Strand-Badeplatz am Meer
  sign(world,'🌊 STRAND · E BADEN',14,2,205,4.6,234,0,'#075985','#ffffff');
  box(world,.6,4.6,.6,MAT.dark,199,2.3,234.3);box(world,.6,4.6,.6,MAT.dark,211,2.3,234.3);
  plane(world,5,2.4,M(0xef4444,{roughness:1}),198,.09,228);
  plane(world,5,2.4,M(0x38bdf8,{roughness:1}),213,.09,228);
  cyl(world,.07,.09,3.8,MAT.chrome,205.5,1.9,228,8);
  cone(world,2.9,1.1,M(0xf59e0b),205.5,4.05,228,16);
  sph(world,.85,M(0xffffff),201,.85,231);sph(world,.65,M(0xdc2626),210,.65,231.5);
  // Beckenrand blockiert, Eingang Süd Mitte offen
  collide(cx,cz-10.5,36,1.2);collide(cx-11,cz+10.5,14,1.2);collide(cx+11,cz+10.5,14,1.2);
  collide(cx-17.5,cz,1.2,22);collide(cx+17.5,cz,1.2,22);
})();

/* ===== Billard: Kugeln stoßen, Taschen, Punkte ===== */
const billard={cx:81,cz:97,y:6.42,aim:0,power:.55,shots:0,sunk:0,balls:[],cue:null,aimLine:null,cueStick:null};
(function billardSetup(){
  const colors=[0xfacc15,0x2563eb,0xdc2626,0x9333ea,0xf97316,0x16a34a,0x7c2d12,0xec4899,0x111827,0x0ea5e9];
  const cueMesh=sph(world,.17,MAT.white,79.6,billard.y+.17,97);
  billard.cue={mesh:cueMesh,vx:0,vz:0,cue:true,active:true};
  billard.balls.push(billard.cue);
  for(let i=0;i<10;i++)billard.balls.push({
    mesh:sph(world,.17,M(colors[i],{roughness:.25}),82,6.59,97),vx:0,vz:0,cue:false,active:true,color:colors[i]});
  const lineGeo=new THREE.BufferGeometry().setFromPoints(
    [new THREE.Vector3(),new THREE.Vector3()]);
  billard.aimLine=new THREE.Line(lineGeo,
    new THREE.LineBasicMaterial({color:0xfde68a,transparent:true,opacity:.95}));
  billard.aimLine.visible=false;world.add(billard.aimLine);
  const stick=new THREE.Group();world.add(stick);billard.cueStick=stick;
  const shaft=cyl(stick,.035,.055,3.3,save.owned.includes('billard')?MAT.gold:M(0xd6a35c),-1.95,0,0,10);
  shaft.rotation.z=Math.PI/2;
  const tip=cyl(stick,.045,.045,.22,M(0x2563eb),-.32,0,0,10);tip.rotation.z=Math.PI/2;
  stick.visible=false;
  resetBillardRack();
})();
function resetBillardRack(){
  billard.cue.active=true;billard.cue.vx=billard.cue.vz=0;
  billard.cue.mesh.visible=true;
  billard.cue.mesh.position.set(79.6,billard.y+.17,97);
  let i=1;
  for(let row=0;row<4;row++)for(let k=0;k<=row;k++){
    const b=billard.balls[i++];if(!b)break;
    b.active=true;b.vx=b.vz=0;b.mesh.visible=true;
    b.mesh.position.set(82.15+row*.31,billard.y+.17,97+(k-row/2)*.36);
  }
  billard.aim=0;billard.sunk=0;
}
window.__vrBillardReset=function(){resetBillardRack();
  message('🎱 Billard neu aufgebaut! A/D zielen, W/S Kraft, Leertaste/E stoßen.');};
function billardMoving(){return billard.balls.some(b=>b.active&&Math.hypot(b.vx,b.vz)>.06);}
window.__vrBillardShoot=function(){
  if(state.mode!=='billard'||billardMoving())return;
  const sp=4.5+billard.power*9.5;
  billard.cue.vx=Math.cos(billard.aim)*sp;
  billard.cue.vz=Math.sin(billard.aim)*sp;
  billard.shots++;
  message('🎱 Stoß! Kraft '+Math.round(billard.power*100)+' % · Versenkt: '+billard.sunk+'/10');
};
function enterBillard(){
  state.mode='billard';state.vehicle=null;state.cameraMode=0;
  state.pos.set(81,5.2,99.7);state.heading=Math.PI;player.visible=true;
  player.rotation.set(0,Math.PI,0);
  billard.aimLine.visible=true;billard.cueStick.visible=true;
  updateModeLabel();
  message('🎱 Billard! A/D zielen · W/S Kraft ('+Math.round(billard.power*100)+' %) · Leertaste oder E = stoßen · R = neu aufbauen · X = aufhören. Versenke alle 10 Kugeln!');
}
function updateBillard(dt){
  if(keys.KeyA||keys.ArrowLeft)billard.aim-=dt*1.15;
  if(keys.KeyD||keys.ArrowRight)billard.aim+=dt*1.15;
  if(keys.KeyW||keys.ArrowUp)billard.power=clamp(billard.power+dt*.55,.18,1);
  if(keys.KeyS||keys.ArrowDown)billard.power=clamp(billard.power-dt*.55,.18,1);
  if(keys.Space&&!billard._spaceHeld)window.__vrBillardShoot();
  billard._spaceHeld=!!keys.Space;
  const pockets=[[78.45,95.7],[81,95.62],[83.55,95.7],[78.45,98.3],[81,98.38],[83.55,98.3]];
  const steps=4,sdt=dt/steps;
  for(let s=0;s<steps;s++){
    billard.balls.forEach(b=>{
      if(!b.active)return;
      b.mesh.position.x+=b.vx*sdt;b.mesh.position.z+=b.vz*sdt;
      b.vx*=Math.pow(.32,sdt);b.vz*=Math.pow(.32,sdt);
      if(Math.hypot(b.vx,b.vz)<.045){b.vx=0;b.vz=0;}
      // Banden
      if(b.mesh.position.x<78.5){b.mesh.position.x=78.5;b.vx=Math.abs(b.vx)*.82;}
      if(b.mesh.position.x>83.5){b.mesh.position.x=83.5;b.vx=-Math.abs(b.vx)*.82;}
      if(b.mesh.position.z<95.75){b.mesh.position.z=95.75;b.vz=Math.abs(b.vz)*.82;}
      if(b.mesh.position.z>98.25){b.mesh.position.z=98.25;b.vz=-Math.abs(b.vz)*.82;}
      // Taschen
      for(const pk of pockets){
        if(Math.hypot(b.mesh.position.x-pk[0],b.mesh.position.z-pk[1])<.34){
          if(b.cue){
            b.vx=b.vz=0;b.mesh.position.set(79.6,billard.y+.17,97);
            message('🎱 Weiße Kugel in der Tasche! Sie liegt wieder am Start.');
          }else{
            b.active=false;b.mesh.visible=false;b.vx=b.vz=0;billard.sunk++;
            save.stats.billard++;earn(20,'Billardkugel versenkt 🎱 ('+billard.sunk+'/10)');
            if(billard.sunk>=10){earn(100,'Alle Billardkugeln versenkt! 🏆');resetBillardRack();
              message('🏆 Alle 10 Kugeln versenkt! +100 € Bonus – Tisch neu aufgebaut.');}
          }
          break;
        }
      }
    });
    // Kugel-Kugel-Stöße (elastisch)
    for(let i=0;i<billard.balls.length;i++)for(let j=i+1;j<billard.balls.length;j++){
      const a=billard.balls[i],b=billard.balls[j];
      if(!a.active||!b.active)continue;
      const dx=b.mesh.position.x-a.mesh.position.x,dz=b.mesh.position.z-a.mesh.position.z;
      const d=Math.hypot(dx,dz);
      if(d>0&&d<.34){
        const nx=dx/d,nz=dz/d,overlap=(.34-d)/2;
        a.mesh.position.x-=nx*overlap;a.mesh.position.z-=nz*overlap;
        b.mesh.position.x+=nx*overlap;b.mesh.position.z+=nz*overlap;
        const rvx=b.vx-a.vx,rvz=b.vz-a.vz,rel=rvx*nx+rvz*nz;
        if(rel<0){
          a.vx+=rel*nx;a.vz+=rel*nz;b.vx-=rel*nx;b.vz-=rel*nz;
          a.vx*=.96;a.vz*=.96;b.vx*=.96;b.vz*=.96;
        }
      }
    }
  }
  // Ziel-Linie + Queue
  const cp=billard.cue.mesh.position;
  const pts=billard.aimLine.geometry.attributes.position;
  pts.setXYZ(0,cp.x,cp.y+.03,cp.z);
  pts.setXYZ(1,cp.x+Math.cos(billard.aim)*3.4,cp.y+.03,cp.z+Math.sin(billard.aim)*3.4);
  pts.needsUpdate=true;
  billard.aimLine.visible=!billardMoving();
  billard.cueStick.visible=!billardMoving();
  billard.cueStick.position.set(cp.x,cp.y+.08,cp.z);
  billard.cueStick.rotation.y=-billard.aim;
  billard.cueStick.position.x-=Math.cos(billard.aim)*billard.power*.55;
  billard.cueStick.position.z-=Math.sin(billard.aim)*billard.power*.55;
  player.position.copy(state.pos);player.rotation.y=Math.PI;
  return 0;
}
window.__vrUpdateBillard=updateBillard;
window.__vrBillard=billard;

/* ===== Baden / Schwimmen: Pool, Wanne, Whirlpool, Meer ===== */
const swimZones=[
 {name:'🏊 Schwimmbad',entry:[218,226],start:[218,220],bounds:[202.5,233.5,205,223],
  waterY:.35,exit:[218,226,0],familySwim:true,radius:6},
 {name:'🌊 Meer am Strand',entry:[205,235],start:[205,246],bounds:[188,326,238,385],
  waterY:-.25,exit:[205,233,0],familySwim:true,radius:9},
 {name:'🛁 Badewanne',entry:[94.6,79.4],start:[97.8,79.4],bounds:[96.5,99.1,78.8,80],
  waterY:.75,exit:[94.6,79.4,0],familySwim:false,radius:3.4},
 {name:'🛁 Badewanne oben',entry:[98.2,102.6],start:[101,102.6],bounds:[99.7,102.3,101.9,103.3],
  waterY:5.95,exit:[98.2,102.6,5.2],familySwim:false,radius:3.4,upstairs:true},
 {name:'🫧 Whirlpool',entry:[94,104.2],start:[94,106.8],bounds:[93,95,105.8,107.8],
  waterY:5.9,exit:[94,104.2,5.2],familySwim:false,radius:3.2,upstairs:true,needs:'whirlpool'}
];
let swimZone=null,splashTimer=0;
const splashes=[];
function nearestSwimZone(){
  let best=null,bd=1e9;
  swimZones.forEach(z=>{
    if(z.needs&&!save.owned.includes(z.needs))return;
    if(z.upstairs&&state.pos.y<3)return;
    if(!z.upstairs&&state.pos.y>3)return;
    const d=Math.hypot(state.pos.x-z.entry[0],state.pos.z-z.entry[1]);
    if(d<z.radius&&d<bd){bd=d;best=z;}
  });return best;
}
function enterSwim(zone){
  swimZone=zone;state.mode='swim';state.vehicle=null;state.cameraMode=0;
  state.pos.set(zone.start[0],zone.waterY,zone.start[1]);
  state.heading=zone.name.indexOf('Meer')>=0?0:Math.PI;
  player.visible=true;save.stats.swim++;saveGame();
  updateModeLabel();
  message(zone.name+' – WASD schwimmen · Shift schneller · Leertaste tauchen/springen · X raus aus dem Wasser. Viel Spaß beim Baden! 🏊');
}
function updateSwim(dt){
  if(!swimZone)return 0;
  const run=keys.ShiftLeft||keys.ShiftRight;
  const speed=run?6.8:4.1;
  const f=(keys.KeyW?1:0)-(keys.KeyS?1:0);
  const s=(keys.KeyD?1:0)-(keys.KeyA?1:0);
  const sin=Math.sin(state.yaw),cos=Math.cos(state.yaw);
  let mx=(-sin*f)+(cos*s),mz=(-cos*f)+(-sin*s);
  const len=Math.hypot(mx,mz);
  if(len>0){
    mx/=len;mz/=len;
    state.pos.x+=mx*speed*dt;state.pos.z+=mz*speed*dt;
    state.heading=Math.atan2(mx,mz);state.walkPhase+=dt*(run?11:8);
  }
  const b=swimZone.bounds;
  state.pos.x=clamp(state.pos.x,b[0],b[1]);
  state.pos.z=clamp(state.pos.z,b[2],b[3]);
  const dive=keys.Space?-.85:0;
  state.pos.y=lerp(state.pos.y,swimZone.waterY+dive+Math.sin(elapsed*2.6)*.09,Math.min(1,dt*5));
  player.position.copy(state.pos);
  player.rotation.set(-1.18,state.heading,0);
  const stroke=len>0?Math.sin(state.walkPhase)*1.15:Math.sin(elapsed*2)*.25;
  if(player.userData.arms){
    player.userData.arms[0].rotation.x=stroke;
    player.userData.arms[1].rotation.x=-stroke;
  }
  player.userData.legs[0].rotation.x=len>0?Math.sin(state.walkPhase*1.4)*.7:0;
  player.userData.legs[1].rotation.x=len>0?-Math.sin(state.walkPhase*1.4)*.7:0;
  // Spritz-Ringe
  splashTimer-=dt;
  if(len>0&&splashTimer<=0){
    splashTimer=.38;
    const ring=new THREE.Mesh(new THREE.RingGeometry(.55,.78,26),
      new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.75,side:THREE.DoubleSide}));
    ring.rotation.x=-Math.PI/2;
    ring.position.set(state.pos.x,swimZone.waterY+.32,state.pos.z);
    world.add(ring);splashes.push({mesh:ring,life:0});
  }
  return len>0?speed*3.6:0;
}
window.__vrUpdateSwim=updateSwim;
window.__vrSwimZones=swimZones;

/* ===== Familie im Haus: reden + folgen ===== */
function makePerson(opts){
  const g=new THREE.Group();world.add(g);
  const mats={shirt:M(opts.shirt),pants:M(opts.pants),skin:M(opts.skin||0xf2c49b),
    hair:M(opts.hair),shoes:M(0xffffff),cap:M(opts.cap||opts.shirt)};
  cyl(g,.34,.42,1.05,mats.shirt,0,1.05,0,14);
  sph(g,.34,mats.skin,0,1.92,0);
  if(opts.longHair){
    sph(g,.37,mats.hair,0,2.04,-.04,1,.62,1);
    box(g,.68,1.15,.22,mats.hair,0,1.5,-.3);
    box(g,.18,.9,.18,mats.hair,-.36,1.6,.05);box(g,.18,.9,.18,mats.hair,.36,1.6,.05);
  }else{
    sph(g,.37,mats.cap,0,2.03,0,1,.55,1);
    box(g,.55,.08,.5,mats.cap,0,1.98,.38);
  }
  const arms=[],legs=[];
  [-.48,.48].forEach(x=>{
    const arm=cyl(g,.13,.13,.95,mats.shirt,x,1.12,0,10);
    arm.rotation.z=x>0?-.18:.18;arms.push(arm);
    sph(g,.15,mats.skin,x*1.18,.62,0);
  });
  [-.2,.2].forEach(x=>{
    const leg=new THREE.Group();leg.position.set(x,.62,0);g.add(leg);
    cyl(leg,.16,.14,.62,mats.pants,0,-.3,0,10);
    box(leg,.3,.16,.55,mats.shoes,0,-.62,.1);
    legs.push(leg);
  });
  g.scale.setScalar(opts.scale||1);
  g.userData={arms,legs};
  return g;
}
const family=[];
let familyFollow=false;
function familyLabel(member,text){
  const g=member.labelCtx,W=512,H=170;
  g.clearRect(0,0,W,H);
  // Sprechblase
  g.fillStyle='rgba(255,255,255,.96)';
  g.strokeStyle='#0f172a';g.lineWidth=5;
  const r=34,x=26,y=8,w=W-52,h=104;
  g.beginPath();
  g.moveTo(x+r,y);g.lineTo(x+w-r,y);g.quadraticCurveTo(x+w,y,x+w,y+r);
  g.lineTo(x+w,y+h-r);g.quadraticCurveTo(x+w,y+h,x+w-r,y+h);
  g.lineTo(x+w/2+22,y+h);g.lineTo(x+w/2,y+h+30);g.lineTo(x+w/2-22,y+h);
  g.lineTo(x+r,y+h);g.quadraticCurveTo(x,y+h,x,y+h-r);
  g.lineTo(x,y+r);g.quadraticCurveTo(x,y,x+r,y);g.closePath();g.fill();g.stroke();
  g.fillStyle='#111827';g.font='800 34px Arial';g.textAlign='center';
  const words=text.split(' ');let line='',lines=[];
  words.forEach(word=>{
    if((line+' '+word).trim().length>24){lines.push(line.trim());line=word;}
    else line+=' '+word;
  });if(line.trim())lines.push(line.trim());
  lines.slice(0,2).forEach((ln,i)=>g.fillText(ln,W/2,52+i*40));
  // Namensschild
  g.fillStyle=member.colorCss;
  g.beginPath();g.roundRect(W/2-105,128,210,36,18);g.fill();
  g.fillStyle='#fff';g.font='900 27px Arial';
  g.fillText(member.icon+' '+member.name,W/2,154);
  member.labelTex.needsUpdate=true;
}
(function buildFamily(){
  const defs=[
   {name:'Mama',icon:'👩',colorCss:'#db2777',shirt:0xec4899,pants:0x7c3aed,hair:0x4a2c14,longHair:true,scale:1,
    pos:[95,0,84.5],spots:[[95,84.5,0],[87,96,0],[92,90,0],[86,101,0]],
    lines:['Hallo mein Schatz! ❤️','Hast du schon gegessen? 🍝','Dein Haus ist so schön! 🏠','Wollen wir zusammen Billard spielen? 🎱','Pass auf dich auf! ❤️']},
   {name:'Papa',icon:'👨',colorCss:'#1d4ed8',shirt:0x2563eb,pants:0x1f2937,hair:0x111827,cap:0x111827,scale:1.06,
    pos:[87,0,97],spots:[[87,97,0],[91,94,0],[97,84.5,0],[86,102,0]],
    lines:['Na, Champion? 🏆','Deine Garage ist der Hammer! 🚗','Fahr vorsichtig, ja? 🚦','Zeig mir mal dein Flugzeug! ✈️','Stark gemacht! 💪']},
   {name:'Schwester',icon:'👧',colorCss:'#9333ea',shirt:0xa855f7,pants:0xec4899,hair:0x92400e,longHair:true,scale:.82,
    pos:[80,5.2,83],spots:[[80,83,5.2],[84,90,5.2],[76,97,5.2],[81,100,5.2]],
    lines:['Spielst du mit mir? 🎮','Ich will auch schwimmen! 🏊','Dein Zimmer ist cool! ✨','Fang mich doch! 😄','Du bist der beste Bruder! ❤️']},
   {name:'Bruder',icon:'👦',colorCss:'#16a34a',shirt:0x16a34a,pants:0x334155,hair:0x111827,cap:0x16a34a,scale:.78,
    pos:[91,0,96],spots:[[91,96,0],[84,99,0],[95,88,0],[91,99,0]],
    lines:['Boah, ein Pool! 🏊','Kann ich mit ins Auto? 🚗','Billard! Ich gewinne! 🎱','Los, zum Flughafen! ✈️','Du bist mein Held! ⭐']}
  ];
  defs.forEach((d,i)=>{
    const mesh=makePerson(d);
    mesh.position.set(d.pos[0],d.pos[1],d.pos[2]);
    const canvas=document.createElement('canvas');canvas.width=512;canvas.height=170;
    const labelTex=new THREE.CanvasTexture(canvas);
    const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:labelTex,transparent:true,depthTest:false}));
    sprite.scale.set(4.7,1.56,1);sprite.position.y=3.05;mesh.add(sprite);
    const member=Object.assign({},d,{mesh,canvas,labelCtx:canvas.getContext('2d'),labelTex,
      target:null,wait:rand(1,4),phase:rand(0,6),lineI:0,heading:Math.PI,talkTimer:rand(14,30)});
    familyLabel(member,'Hallo! 👋');
    family.push(member);
  });
})();
function nearestFamilyMember(maxDist){
  let best=null,bd=maxDist||4.6;
  family.forEach(m=>{
    const d=Math.hypot(state.pos.x-m.mesh.position.x,state.pos.z-m.mesh.position.z);
    if(Math.abs(state.pos.y-m.mesh.position.y)<3&&d<bd){bd=d;best=m;}
  });return best;
}
const hearts=[];
function spawnHearts(pos){
  const c=document.createElement('canvas');c.width=c.height=96;
  const g=c.getContext('2d');g.font='76px Arial';g.textAlign='center';
  g.fillText('❤️',48,74);
  const tex=new THREE.CanvasTexture(c);
  for(let i=0;i<5;i++){
    const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,transparent:true}));
    sp.scale.set(.85,.85,1);
    sp.position.set(pos.x+rand(-1,1),pos.y+2.4+rand(0,.6),pos.z+rand(-1,1));
    world.add(sp);hearts.push({mesh:sp,life:0});
  }
}
window.__vrUpdateHearts=function(dt){
  for(let i=hearts.length-1;i>=0;i--){
    const h=hearts[i];h.life+=dt;
    h.mesh.position.y+=dt*1.5;
    h.mesh.material.opacity=1-h.life/1.8;
    if(h.life>1.8){world.remove(h.mesh);hearts.splice(i,1);}
  }
  for(let i=splashes.length-1;i>=0;i--){
    const sp=splashes[i];sp.life+=dt;
    const sc=1+sp.life*3.2;sp.mesh.scale.set(sc,sc,1);
    sp.mesh.material.opacity=.75*(1-sp.life/.9);
    if(sp.life>.9){world.remove(sp.mesh);splashes.splice(i,1);}
  }
};
function talkFamily(member){
  const line=member.lines[member.lineI%member.lines.length];member.lineI++;
  familyLabel(member,line);
  member.mesh.rotation.y=Math.atan2(state.pos.x-member.mesh.position.x,
    state.pos.z-member.mesh.position.z);
  spawnHearts(member.mesh.position);
  save.stats.family++;saveGame();
  message(member.icon+' '+member.name+': „'+line+'“  (F = Familie folgt dir)');
}
window.__vrFamilyFollow=function(){
  if(window.__vrPrisoner){message('🔒 Deine Familie kann nicht ins Gefängnis. Brich aus, dann sehen sie dich wieder! ❤️');return;}
  familyFollow=!familyFollow;
  if(familyFollow){
    family.forEach((m,i)=>{
      const a=state.heading+Math.PI+(i-1.5)*.55;
      m.mesh.position.set(state.pos.x+Math.sin(a)*3.4,state.pos.y,state.pos.z+Math.cos(a)*3.4);
      familyLabel(m,'Wir kommen mit! ❤️');
    });
    message('👨‍👩‍👧‍👦 Deine Familie folgt dir jetzt! Nochmal F = sie bleiben zu Hause.');
  }else{
    family.forEach(m=>{familyLabel(m,'Bis später! 👋');m.target=null;m.wait=1;});
    message('👨‍👩‍👧‍👦 Deine Familie bleibt zu Hause.');
  }
};
function updateFamily(dt){
  family.forEach((m,i)=>{
    const pos=m.mesh.position;
    let tx=null,tz=null,ty=pos.y,speed=3.1;
    if(familyFollow){
      if(state.mode==='swim'&&swimZone&&swimZone.familySwim){
        const a=state.heading+Math.PI+(i-1.5)*.7;
        tx=clamp(state.pos.x+Math.sin(a)*4,swimZone.bounds[0]+.6,swimZone.bounds[1]-.6);
        tz=clamp(state.pos.z+Math.cos(a)*4,swimZone.bounds[2]+.6,swimZone.bounds[3]-.6);
        ty=swimZone.waterY;speed=5.6;
      }else if(state.mode==='billard'){
        tx=79.2+i*1.25;tz=100.6;ty=5.2;speed=6;
      }else if(state.mode==='swim'&&swimZone){
        tx=swimZone.exit[0]+(i-1.5)*1.3;tz=swimZone.exit[1]+1.6;ty=swimZone.exit[2];speed=6;
      }else{
        const a=state.heading+Math.PI+(i-1.5)*.55;
        tx=state.pos.x+Math.sin(a)*(3.2+Math.floor(i/2)*1.7);
        tz=state.pos.z+Math.cos(a)*(3.2+Math.floor(i/2)*1.7);
        ty=state.pos.y;speed=8.5;
      }
      // Geschlossene Tür im Weg? Familie macht sie auf
      doors.forEach(d=>{
        if(!d.open&&Math.hypot(pos.x-d.cx,pos.z-d.cz)<2.1&&Math.abs(pos.y-d.baseY)<2.6)
          setDoor(d,true,true);
      });
    }else{
      m.wait-=dt;
      if(!m.target&&m.wait<=0){
        const spot=m.spots[Math.floor(Math.random()*m.spots.length)];
        m.target={x:spot[0],z:spot[1],y:spot[2]};
      }
      if(m.target){tx=m.target.x;tz=m.target.z;ty=m.target.y;}
      // Ab und zu etwas sagen, wenn Vincent nah ist
      m.talkTimer-=dt;
      if(m.talkTimer<=0){
        m.talkTimer=rand(18,38);
        if(Math.hypot(state.pos.x-pos.x,state.pos.z-pos.z)<13&&state.mode==='walk')
          familyLabel(m,m.lines[Math.floor(Math.random()*m.lines.length)]);
      }
    }
    if(tx===null){
      m.mesh.userData.legs.forEach(l=>l.rotation.x=0);
      m.mesh.rotation.x=0;
      return;
    }
    const dx=tx-pos.x,dz=tz-pos.z,dist=Math.hypot(dx,dz);
    const swimming=familyFollow&&state.mode==='swim'&&swimZone&&swimZone.familySwim;
    if(familyFollow&&dist>26&&state.mode==='walk'){
      pos.set(tx,ty,tz); // Familie holt schnell auf (z. B. nach Schnellreise)
    }else if(dist>.55){
      const step=Math.min(dist,speed*dt*(dist>9?1.7:1));
      pos.x+=dx/dist*step;pos.z+=dz/dist*step;
      m.heading=Math.atan2(dx,dz);
      m.phase+=dt*(speed>5?11:8);
      const swing=Math.sin(m.phase)*.6;
      m.mesh.userData.legs[0].rotation.x=swimming?swing*1.2:swing;
      m.mesh.userData.legs[1].rotation.x=swimming?-swing*1.2:-swing;
      m.mesh.userData.arms[0].rotation.x=swimming?swing*1.6:-swing*.7;
      m.mesh.userData.arms[1].rotation.x=swimming?-swing*1.6:swing*.7;
    }else{
      m.mesh.userData.legs.forEach(l=>l.rotation.x=0);
      if(!familyFollow&&m.target){m.target=null;m.wait=rand(2.5,7);}
    }
    // Höhe: Boden/Treppe/Stockwerk oder Wasser
    let groundY=ty;
    if(!swimming){
      const probe={x:pos.x,y:pos.y,z:pos.z};
      groundY=groundHeightAt(probe);
      if(familyFollow&&state.mode==='walk'&&Math.abs(state.pos.y-pos.y)>3&&dist<7)
        groundY=state.pos.y;
    }
    pos.y=lerp(pos.y,groundY+(swimming?Math.sin(elapsed*2.6+i)*.08:0),Math.min(1,dt*7));
    m.mesh.rotation.y=m.heading;
    m.mesh.rotation.x=swimming?-1.12:0;
  });
}
window.__vrUpdateFamily=updateFamily;
window.__vrFamily=family;

/* ===== Gefängnis: Zellen, Handschellen, lebenslang, Wächter-Schlüssel, Ausbruch =====
   Verhaftung: Polizist legt Handschellen an -> Rückbank im Polizeiauto ->
   Fahrt zum Gefängnis -> Zelle 2 (lebenslang). Ausbruch: Wächter-Schlüssel
   am Gitter nehmen (E), Zellentür + Korridortür + Tor aufschließen (E). */
const PRISON={x1:-266,x2:-204,z1:-84,z2:24,gateX:-204,gateZ:-60,
  cell:{x1:-250,x2:-238,z1:-80,z2:-70,doorX:-241,doorZ:-70,bedX:-247.6,bedZ:-77.2},
  corridorDoor:{x:-211,z:-62}};
const prison={phase:'none',prisoner:false,handcuffs:false,hasKey:false,lying:false,
  cellLocked:true,corridorLocked:true,gateLocked:true,timer:0,car:null,waypoints:[],
  wpI:0,guardDir:1,guardPause:0,guardHint:false,caughtCooldown:0,sentence:'lebenslang',
  escapeLock:0,yardTime:false,eating:0,eatSeat:null,
  escapeAttempts:0,highSecurity:false,highSecGroup:null,highSecBars:null,ankleMonitor:null};
window.__vrPrison=prison;window.__vrState=state;

/* --- Handschellen + Schlüssel an der Spielerfigur --- */
const cuffGroup=new THREE.Group();cuffGroup.visible=false;player.add(cuffGroup);
[-.2,.2].forEach(x=>{
  const ring=new THREE.Mesh(new THREE.TorusGeometry(.17,.045,10,22),MAT.chrome);
  ring.position.set(x,.88,.46);ring.rotation.x=.5;ring.castShadow=true;cuffGroup.add(ring);
});
for(let i=0;i<4;i++){
  const link=new THREE.Mesh(new THREE.TorusGeometry(.07,.025,8,14),MAT.chrome);
  link.position.set(-.12+i*.08,.84,.5);link.rotation.y=i%2?Math.PI/2:0;cuffGroup.add(link);
}
const handKey=new THREE.Group();handKey.visible=false;player.add(handKey);
(function buildHandKey(){
  const bow=new THREE.Mesh(new THREE.TorusGeometry(.14,.04,8,18),MAT.gold);
  bow.position.set(.3,.8,.55);handKey.add(bow);
  box(handKey,.07,.42,.07,MAT.gold,.3,.55,.55);
  box(handKey,.16,.07,.07,MAT.gold,.36,.42,.55);
  box(handKey,.13,.07,.07,MAT.gold,.35,.56,.55);
})();
const ankleMonitor=new THREE.Group();ankleMonitor.visible=false;player.add(ankleMonitor);
(function buildAnkleMonitor(){
  const band=new THREE.Mesh(new THREE.TorusGeometry(.21,.055,8,20),M(0x111827,{roughness:.4}));
  band.position.set(.2,.18,0);band.rotation.x=Math.PI/2;ankleMonitor.add(band);
  box(ankleMonitor,.2,.16,.12,M(0xdc2626,{emissive:0x991b1b,emissiveIntensity:.8}),.2,.18,.2);
})();
prison.ankleMonitor=ankleMonitor;
function setHandcuffs(on){
  prison.handcuffs=on;window.__vrHandcuffed=on;cuffGroup.visible=on;
  if(player.userData.arms)player.userData.arms.forEach(a=>{a.rotation.x=on?-.85:0;});
}
function setHasKey(on){
  if(on&&!prison.hasKey&&prison.prisoner)prison.escapeAttempts++;
  prison.hasKey=on;handKey.visible=on;
  if(prison.guardKey)prison.guardKey.visible=!on;
  updatePrisonUI();
}
function updatePrisonUI(){
  window.__vrPrisoner=prison.prisoner;
  const hud=$('prisonHud');if(!hud)return;
  hud.style.display=prison.prisoner?'block':'none';
  const mm=Math.floor(prison.escapeLock/60),ss=String(Math.floor(prison.escapeLock%60)).padStart(2,'0');
  const att=' · Versuche '+(prison.escapeAttempts||0)+'/10';
  $('prisonHudText').textContent=prison.hasKey?'🔑 Schlüssel! Raus hier!'+att
    :prison.escapeLock>0?(prison.highSecurity?'🚨 HOCHSICHERHEIT':'🔒 LEBENSLANG')+
      ' · Ausbruch in '+mm+':'+ss+att+' · Hofgang erlaubt'
    :'🔒 LEBENSLANG · Schlüssel-Chance!'+att;
  if(prison.highSecGroup)prison.highSecGroup.visible=!!(prison.highSecurity&&prison.prisoner);
  if(prison.highSecBars)prison.highSecBars.visible=
    !!(prison.highSecurity&&prison.prisoner&&!prison.yardTime&&!prison.hasKey);
  if(prison.ankleMonitor)prison.ankleMonitor.visible=
    !!(prison.highSecurity&&prison.prisoner);
}

/* --- Gefängnis-Gebäude --- */
const prisonDoors={};
function prisonGateDoor(name,x,z,vertical,width){
  // Gittertür: Rahmen + Stäbe, dreht sich auf, Collider dynamisch
  const pivot=new THREE.Group();
  pivot.position.set(vertical?x:x-width/2,0,vertical?z-width/2:z);
  pivot.rotation.y=vertical?-Math.PI/2:0;world.add(pivot);
  const barMat=M(0x334155,{roughness:.4,metalness:.6});
  box(pivot,width,.22,.14,barMat,width/2,3.1,0);
  box(pivot,width,.22,.14,barMat,width/2,.25,0);
  box(pivot,width,.16,.12,barMat,width/2,1.7,0);
  for(let i=0;i<=Math.floor(width/.45);i++)
    cyl(pivot,.05,.05,3.1,barMat,.15+i*.45,1.65,0,8);
  const lock=box(pivot,.42,.55,.3,MAT.gold,width-.3,1.55,.16);
  const col={x1:0,x2:0,z1:0,z2:0,y1:0,y2:3.4};colliders.push(col);
  const door={name,pivot,x,z,vertical,width,open:false,locked:true,col,lock,
    closedAngle:vertical?-Math.PI/2:0};
  door.openAngle=door.closedAngle+1.9;
  prisonDoors[name]=door;updatePrisonDoorCollider(door);return door;
}
function updatePrisonDoorCollider(d){
  if(d.open){d.col.x1=d.col.x2=9999;d.col.z1=d.col.z2=9999;}
  else if(d.vertical){d.col.x1=d.x-.35;d.col.x2=d.x+.35;d.col.z1=d.z-d.width/2;d.col.z2=d.z+d.width/2;}
  else{d.col.x1=d.x-d.width/2;d.col.x2=d.x+d.width/2;d.col.z1=d.z-.35;d.col.z2=d.z+.35;}
}
function setPrisonDoor(d,open,locked){
  d.open=open;if(locked!==undefined)d.locked=locked;
  if(d.lock)d.lock.visible=d.locked;
  updatePrisonDoorCollider(d);
}
(function buildPrison(){
  const wallMat=M(0x9aa3ad,{map:TEX.concrete,roughness:.95});
  const darkWall=M(0x6b7280,{map:TEX.concrete,roughness:.95});
  const barMat=M(0x334155,{roughness:.4,metalness:.6});
  // Boden: Hof + Zellenblock
  plane(world,62,48,MAT.concrete,-235,.05,-60);
  plane(world,54,18,M(0xb6bcc4,{map:TEX.concrete}),-235,.09,-71);
  // Außenmauern mit Tor-Lücke (Osten)
  function wall(x,z,w,d,h,mat){
    box(world,w,h||4.6,d,mat||wallMat,x,(h||4.6)/2,z);collide(x,z,w,d);
    // Stacheldraht-Andeutung oben drauf
    const n=Math.max(2,Math.floor(Math.max(w,d)/3));
    for(let i=0;i<n;i++){
      const t=n===1?.5:i/(n-1);
      cone(world,.16,.5,barMat,w>d?x-w/2+t*w:x,(h||4.6)+.25,w>d?z:z-d/2+t*d,6);
    }
  }
  wall(-235,-84,62,1.2);            // Nord
  wall(-252,-36,28,1.2);wall(-218,-36,28,1.2); // Süd mit Hof-Tor-Lücke x -238..-232
  box(world,7.4,1.6,1.4,darkWall,-235,5.4,-36);
  sign(world,'🏀 GROSSER HOF',10,1.6,-235,4.1,-35.2,0,'#14532d','#ffffff');
  prisonGateDoor('yard',-235,-36,false,6);
  wall(-266,-60,1.2,48);            // West
  wall(-204,-73.5,1.2,21);          // Ost oben (Tor z -63..-57 frei)
  wall(-204,-46.5,1.2,21);          // Ost unten
  box(world,1.4,1.6,7.4,darkWall,-204,5.4,-60); // Torsturz
  sign(world,'🔒 GEFÄNGNIS',13,2.2,-203.2,4.2,-60,Math.PI/2,'#1f2937','#fbbf24');
  sign(world,'LEBENSLANG',9,1.5,-203.2,2.6,-48,Math.PI/2,'#7f1d1d','#ffffff');
  prisonGateDoor('gate',PRISON.gateX,PRISON.gateZ,true,6);
  // Wachtürme an den Ecken
  [[-263,-81],[-207,-81],[-263,-39],[-207,-39]].forEach(p=>{
    cyl(world,.5,.7,7,darkWall,p[0],3.5,p[1],10);
    box(world,3.4,2.2,3.4,M(0x374151),p[0],8,p[1]);
    box(world,3,.9,3,MAT.glass,p[0],8.35,p[1]);
    cone(world,2.9,1.8,M(0x7f1d1d),p[0],10,p[1],4);
    sph(world,.3,MAT.warmWindow,p[0],6.6,p[1]);
  });
  /* Zellenblock: 4 Zellen (Norden), Korridor, Wächter-Büro (Osten) */
  const cellWall=M(0xc7ccd4,{map:TEX.concrete});
  box(world,54,5,1,cellWall,-235,2.5,-80);collide(-235,-80,54,1);       // Nordwand
  box(world,1,5,18,cellWall,-262,2.5,-71);collide(-262,-71,1,18);      // Westwand
  box(world,1,5,18,cellWall,-208,2.5,-71);collide(-208,-71,1,18);      // Ostwand
  // Südwand Korridor mit Tür-Lücke x -212.5..-209.5
  box(world,49.5,5,1,cellWall,-237.25,2.5,-62);collide(-237.25,-62,49.5,1);
  box(world,1.5,5,1,cellWall,-208.75,2.5,-62);collide(-208.75,-62,1.5,1);
  box(world,3.4,1.6,1,cellWall,-211,4.2,-62);
  sign(world,'ZELLENBLOCK',11,1.6,-235,4.3,-61.4,0,'#1f2937','#ffffff');
  prisonGateDoor('corridor',PRISON.corridorDoor.x,PRISON.corridorDoor.z,false,3);
  // Dachbalken (offen, damit man reinschauen kann) + Lampen
  for(let x=-260;x<=-210;x+=10){
    box(world,.5,.4,18,darkWall,x,5.2,-71);
    sph(world,.3,MAT.warmWindow,x,4.6,-66);
  }
  // Zellen-Trennwände + Gitterfronten
  const cellCenters=[-256,-244,-232,-220];
  [-250,-238,-226,-214].forEach(x=>{
    box(world,.8,4.4,10,cellWall,x,2.2,-75);collide(x,-75,.8,10);
  });
  cellCenters.forEach((cx,i)=>{
    const doorX=i===1?PRISON.cell.doorX:cx+3;
    // Gitterfront z=-70, Lücke für Tür (2.6 breit)
    [[cx-6,doorX-1.3],[doorX+1.3,cx+6]].forEach(seg=>{
      const w=seg[1]-seg[0];if(w<=0)return;
      box(world,w,.2,.14,barMat,(seg[0]+seg[1])/2,3.1,-70);
      box(world,w,.2,.14,barMat,(seg[0]+seg[1])/2,.25,-70);
      for(let bx=seg[0]+.25;bx<seg[1];bx+=.5)cyl(world,.05,.05,3.1,barMat,bx,1.65,-70,8);
      collide((seg[0]+seg[1])/2,-70,w,.5);
    });
    box(world,2.8,1.7,.8,cellWall,doorX,4.15,-70); // Sturz über Tür
    if(i===1)prisonGateDoor('cell',doorX,-70,false,2.6);
    else{ // fremde Zellentüren bleiben zu (Gitter)
      for(let bx=doorX-1.05;bx<=doorX+1.05;bx+=.42)cyl(world,.05,.05,3.1,barMat,bx,1.65,-70,8);
      box(world,2.6,.2,.14,barMat,doorX,3.1,-70);box(world,2.6,.2,.14,barMat,doorX,.25,-70);
      collide(doorX,-70,2.6,.5);
    }
    sign(world,'ZELLE '+(i+1),4.6,1.05,cx,3.85,-69.6,0,i===1?'#7f1d1d':'#374151','#ffffff');
    // Bett mit Decke + Kissen
    const bx=cx-3.6,bz=-77.2;
    box(world,2.1,.45,4.4,M(0x4b5563),bx,.35,bz);
    box(world,1.9,.32,4.1,M(0xe5e7eb),bx,.72,bz);
    box(world,1.95,.22,2.9,M(0x6b7280,{map:TEX.blanket2}),bx,.9,bz+.55);
    box(world,1.5,.3,1,MAT.white,bx,.95,bz-1.55);
    // WC + Waschbecken + Tisch + Hocker
    cyl(world,.42,.34,.75,MAT.white,cx+4.6,.38,-78.6,14);
    box(world,1,.8,.5,MAT.white,cx+4.6,1.05,-79.4);
    box(world,1.3,.18,.9,MAT.white,cx+4.4,1.05,-75.4);
    cyl(world,.12,.12,1,MAT.chrome,cx+4.4,.5,-75.4,8);
    box(world,2,.14,1.2,MAT.wood,cx+3.4,1.05,-72);
    box(world,.9,.75,.9,MAT.wood,cx+3.4,.38,-73.4);
    // Fenster mit Gitter (Nordwand) + Poster + Strichliste
    box(world,2.2,1.7,.16,MAT.warmWindow,cx,3.4,-79.45);
    for(let k=-2;k<=2;k++)cyl(world,.045,.045,1.7,barMat,cx+k*.42,3.4,-79.3,8);
    sign(world,i===1?'LEBENSLANG':'✕ ✕ ✕ ✕',3.4,.95,cx+2.6,2.9,-79.42,0,'#f8fafc','#7f1d1d');
    if(i===1)sign(world,'⛏️ AUSBRUCH?',3.2,.9,cx-2.8,2.7,-79.42,0,'#fef3c7','#92400e');
  });
  // Mitgefangene in Zelle 1 und 3 (orange)
  [[-256,0xf97316],[-232,0xfb923c]].forEach((p,i)=>{
    const npc=makePerson({shirt:p[1],pants:p[1],hair:0x111827,cap:p[1],scale:.98});
    npc.position.set(p[0]+1,0,-74.5);npc.rotation.y=Math.PI;
    sign(npc,i?'Max':'Ben',1.7,.5,0,2.75,0,0,'#7c2d12','#ffffff');
    prison['mate'+i]=npc;
  });
  /* Wächter-Büro (Osten im Block) */
  box(world,4.6,.16,1.8,MAT.wood,-211,1.05,-77);
  box(world,1.1,1,1.1,M(0x1f2937),-211,.5,-78.6);
  sign(world,'WÄCHTER-BÜRO',5.4,1.1,-211,3.9,-69.6,0,'#1e3a5f','#ffffff');
  box(world,3.4,2.2,.18,M(0x92400e,{map:TEX.wood}),-211,2.6,-79.4);
  for(let i=0;i<4;i++){const k=new THREE.Mesh(new THREE.TorusGeometry(.17,.045,8,16),MAT.gold);
    k.position.set(-212.2+i*.8,2.7,-79.2);world.add(k);}
  /* Hof: Sportplatz, Bänke, Flutlicht */
  plane(world,34,17,M(0x3f7a4d,{roughness:1}),-238,.08,-49);
  plane(world,30,.35,MAT.white,-238,.12,-49);
  const hoop=cyl(world,.09,.09,3.6,MAT.dark,-222,1.8,-49,8);
  box(world,1.5,1,.12,MAT.white,-222,3.5,-49);
  const rim=new THREE.Mesh(new THREE.TorusGeometry(.42,.05,8,20),M(0xf97316));
  rim.position.set(-222,3.15,-48.3);rim.rotation.x=Math.PI/2;world.add(rim);
  sph(world,.42,M(0xf97316),-218,.42,-46);
  bench(-252,-42,0);bench(-224,-42,0);bench(-238,-56,Math.PI);
  [[-260,-40],[-216,-40]].forEach(p=>{
    cyl(world,.12,.16,7,MAT.dark,p[0],3.5,p[1],8);
    box(world,1.6,.7,.3,MAT.warmWindow,p[0],7.1,p[1]);
  });
  sign(world,'HOFGANG',6,1.3,-238,3.4,-36.8,Math.PI,'#374151','#ffffff');
  // Weg Tor -> Zellenblock
  plane(world,44,4.4,MAT.cobble,-226,.07,-60);
})();

/* --- Wächter (patrouilliert, Schlüssel am Gürtel) + Polizist (Verhaftung) --- */
function uniformPerson(shirt,cap,label,bg){
  const npc=makePerson({shirt:shirt,pants:0x1f2937,hair:0x111827,cap:cap,scale:1.05});
  box(npc,.34,.4,.08,MAT.gold,.22,1.32,.42);           // Dienstmarke
  box(npc,.8,.22,.5,MAT.black,0,.72,0);                // Gürtel
  sign(npc,label,2.3,.58,0,2.85,0,0,bg,'#ffffff');
  return npc;
}
const guard=uniformPerson(0x1e3a5f,0x111827,'WÄCHTER','#1e3a5f');
guard.position.set(-224,0,-66);guard.rotation.y=-Math.PI/2;
prison.guard=guard;
const guardKey=new THREE.Group();guard.add(guardKey);prison.guardKey=guardKey;
(function buildGuardKey(){
  const ring=new THREE.Mesh(new THREE.TorusGeometry(.2,.05,8,18),MAT.gold);
  ring.position.set(.52,.62,.18);guardKey.add(ring);
  box(guardKey,.08,.5,.08,MAT.gold,.52,.32,.18);
  box(guardKey,.2,.08,.08,MAT.gold,.6,.16,.18);
  box(guardKey,.16,.08,.08,MAT.gold,.58,.32,.18);
  sph(guardKey,.13,MAT.gold,.52,.86,.18);
})();
const officer=uniformPerson(0x2563eb,0x1d4ed8,'POLIZIST','#1d4ed8');
officer.visible=false;officer.position.set(-196,0,-52);
prison.officer=officer;
/* Hochsicherheits-Zelle (gewaltfreie Strafe nach >10 Versuchen):
   Extra-Gitter vor Zelle 2, rote Warnlichter, Schild. Wird erst bei
   Hochsicherheit sichtbar, beim Hofgang oeffnet/verschwindet das Gitter. */
(function buildHighSecurity(){
  const grp=new THREE.Group();grp.visible=false;world.add(grp);
  const bars=new THREE.Group();grp.add(bars);
  const steel=M(0x1f2937,{roughness:.35,metalness:.7});
  box(bars,3.4,.3,.22,steel,-241,3.35,-69.45);
  box(bars,3.4,.3,.22,steel,-241,.18,-69.45);
  for(let i=0;i<8;i++)cyl(bars,.07,.07,3.3,steel,-242.45+i*.42,1.75,-69.45,8);
  box(bars,.62,.8,.34,MAT.gold,-239.85,1.6,-69.3);       // grosses Schloss
  const red=M(0xdc2626,{emissive:0x991b1b,emissiveIntensity:1});
  [-242.8,-239.2].forEach(x=>{
    sph(grp,.24,red,x,3.75,-69.35);
    box(grp,.18,.5,.18,MAT.dark,x,3.4,-69.45);
  });
  sign(grp,'🚨 HOCHSICHERHEIT',8.5,1.45,-241,4.75,-69.35,0,'#7f1d1d','#fecaca');
  sign(grp,'FUSSFESSEL · EXTRA-GITTER',7,1.1,-241,.75,-69.3,0,'#111827','#fca5a5');
  plane(grp,11,9,M(0x991b1b,{roughness:1}),-244,.09,-75); // roter Zellenboden
  prison.highSecGroup=grp;prison.highSecBars=bars;
})();

/* ===== Gefängnis realistischer: Kantine, Duschen, Besuch, Kameras, Wachen =====
   Westbau: Kantine (Norden) + Duschen (Süden). Ostbau: Besuchsraum.
   Sport-Hof dazwischen, Ausbruchsweg (Korridor -> Tor, z=-60) bleibt frei. */
const PRISON_SPOTS={
  kantine:{x:-252,z:-50.5,label:'🍽️ Kantine'},
  duschen:{x:-255,z:-41.5,label:'🚿 Duschen'},
  besuch:{x:-215.5,z:-46,label:'👨‍👩‍👧 Besuch'}
};
prison.spots=PRISON_SPOTS;
const prisonReal={cameras:[],searchlights:[],guards:[],prisoners:[],steam:[],leds:[],clockHands:[]};
prison.real=prisonReal;
(function buildPrisonRealism(){
  const wallMat=M(0x9aa3ad,{map:TEX.concrete,roughness:.95});
  const darkMat=M(0x475569,{map:TEX.concrete,roughness:.95});
  const barMat=M(0x1f2937,{roughness:.35,metalness:.65});
  const steel=M(0x9fb3c8,{roughness:.25,metalness:.8});
  const tileMat=M(0xdbeafe,{roughness:.35});
  const orange=M(0xf97316,{roughness:.9});
  function wallSeg(x,z,w,d,h,mat){
    box(world,w,h||4.2,d,mat||wallMat,x,(h||4.2)/2,z);collide(x,z,w,d);
  }
  function roofBeams(cx,cz,w,d){
    box(world,w+.8,.35,d+.8,M(0x334155,{transparent:true,opacity:.42}),cx,4.45,cz);
    box(world,w,.18,d,M(0x334155),cx,4.25,cz);
    for(let x=cx-w/2+2;x<cx+w/2;x+=4)sph(world,.26,MAT.warmWindow,x,3.95,cz);
  }
  function bars(x,z,w,ry){
    const g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=ry||0;world.add(g);
    box(g,w,.18,.14,barMat,0,3.05,0);box(g,w,.18,.14,barMat,0,.3,0);
    box(g,w,.14,.12,barMat,0,1.7,0);
    for(let bx=-w/2+.25;bx<w/2;bx+=.45)cyl(g,.045,.045,2.9,barMat,bx,1.65,0,8);
    return g;
  }
  function camera(x,y,z,ry,label){
    const g=new THREE.Group();g.position.set(x,y,z);g.rotation.y=ry;world.add(g);
    box(g,.16,.16,.8,barMat,0,.25,-.25);
    const head=new THREE.Group();g.add(head);
    const body=cyl(head,.24,.3,.95,MAT.white,0,0,.25,14);body.rotation.x=Math.PI/2;
    const lens=cyl(head,.17,.17,.12,M(0x0ea5e9,{emissive:0x0369a1,emissiveIntensity:.8}),0,0,.78,14);
    lens.rotation.x=Math.PI/2;
    box(head,.62,.14,.8,darkMat,0,.3,.22);
    const led=sph(head,.09,M(0xff2222,{emissive:0xff0000,emissiveIntensity:2}),.28,.18,.62);
    prisonReal.cameras.push({group:g,head,base:ry,phase:Math.random()*6});
    prisonReal.leds.push(led);
    if(label)sign(world,'📹 KAMERA',3.6,.85,x,y-.85,z,ry,'#111827','#fca5a5');
    return g;
  }
  function prisoner(x,z,ry,name,shirt){
    const npc=makePerson({shirt:shirt||0xf97316,pants:shirt||0xf97316,hair:0x111827,cap:shirt||0xf97316,scale:.98});
    npc.position.set(x,0,z);npc.rotation.y=ry||0;
    box(npc,.55,.18,.06,MAT.white,0,1.28,.43);
    if(name)sign(npc,name,1.8,.5,0,2.75,0,0,'#7c2d12','#ffffff');
    prisonReal.prisoners.push({mesh:npc,baseY:0,phase:Math.random()*6});
    return npc;
  }
  function extraGuard(x,z,ry,label,route,speed){
    const npc=uniformPerson(0x1e3a5f,0x111827,label||'WACHE','#1e3a5f');
    npc.position.set(x,0,z);npc.rotation.y=ry||0;
    box(npc,.12,.55,.12,barMat,.58,.72,.18);              // Funkgerät/Taschenlampe
    sph(npc,.11,MAT.warmWindow,.58,.42,.18);
    box(npc,.3,.42,.08,M(0xfacc15),-.24,1.3,.43);          // Abzeichen
    prisonReal.guards.push({mesh:npc,route:route||null,wp:0,speed:speed||2.1,pause:0});
    return npc;
  }

  /* --- Stacheldraht + Zaun + Kameras an allen Mauern --- */
  function barbedWire(x1,z1,x2,z2){
    const len=Math.hypot(x2-x1,z2-z1),n=Math.max(2,Math.floor(len/2.2));
    for(let i=0;i<=n;i++){
      const t=i/n,x=x1+(x2-x1)*t,z=z1+(z2-z1)*t;
      const coil=new THREE.Mesh(new THREE.TorusGeometry(.55,.055,7,18),steel);
      coil.position.set(x,5.25,z);
      coil.rotation.y=Math.atan2(x2-x1,z2-z1)+Math.PI/2;
      coil.castShadow=true;world.add(coil);
      const arm=cyl(world,.05,.05,1.5,barMat,x,4.95,z,7);
      arm.rotation.z=.65;arm.rotation.y=Math.atan2(x2-x1,z2-z1);
    }
    // drei Spanndrähte
    [.0,.32,.64].forEach(off=>{
      const wire=cyl(world,.025,.025,len,steel,(x1+x2)/2,4.95+off,(z1+z2)/2,6);
      wire.rotation.z=Math.PI/2;wire.rotation.y=-Math.atan2(z2-z1,x2-x1);
    });
  }
  barbedWire(-265,-84,-205,-84);barbedWire(-265,-36,-205,-36);
  barbedWire(-266,-83,-266,-37);
  barbedWire(-204,-83,-204,-64);barbedWire(-204,-56,-204,-37);
  sign(world,'⚠️ STACHELDRAHT',7,1.25,-235,3.5,-35.25,0,'#7f1d1d','#ffffff');
  sign(world,'📹 VIDEOÜBERWACHUNG',8,1.25,-235,3.5,-84.75,Math.PI,'#111827','#fca5a5');
  sign(world,'⛔ BETRETEN VERBOTEN',8,1.25,-267,3.2,-60,-Math.PI/2,'#7f1d1d','#ffffff');
  // Innenzaun (Maschendraht-Andeutung) vor Süd-/Nordmauer, ohne Weg zu blockieren
  const fenceTex=tex(128,128,(g,w,h)=>{g.clearRect(0,0,w,h);g.strokeStyle='rgba(190,200,212,.95)';
    g.lineWidth=3;for(let i=-h;i<w;i+=16){g.beginPath();g.moveTo(i,0);g.lineTo(i+h,h);g.stroke();
    g.beginPath();g.moveTo(i+h,0);g.lineTo(i,h);g.stroke();}},40,2);
  const fenceMat=new THREE.MeshBasicMaterial({map:fenceTex,transparent:true,side:THREE.DoubleSide,alphaTest:.08});
  [[-233,-37.6,26,0]].forEach(f=>{
    const m=new THREE.Mesh(new THREE.PlaneGeometry(f[2],2.8),fenceMat);
    m.position.set(f[0],1.7,f[1]);world.add(m);
    for(let x=f[0]-f[2]/2;x<=f[0]+f[2]/2;x+=5.8)cyl(world,.07,.07,3.2,steel,x,1.6,f[1],8);
  });
  camera(-206,4.1,-64,Math.PI/2,true);camera(-206,4.1,-56,Math.PI/2,false);
  camera(-235,4.2,-37,Math.PI,true);camera(-235,4.2,-83,0,false);
  camera(-264,4.1,-60,Math.PI/2,true);camera(-211,4.1,-61.2,0,false);
  camera(-241,4.1,-69.2,0,false);

  /* --- Wachtürme: Wachen, Suchscheinwerfer, Geländer --- */
  [[-263,-81],[-207,-81],[-263,-39],[-207,-39]].forEach((p,i)=>{
    const g=extraGuard(p[0],p[1],i%2?Math.PI/2:-Math.PI/2,'TURMWACHE',null);
    g.position.y=7.05;
    for(let k=0;k<8;k++){
      const a=k/8*Math.PI*2;
      cyl(world,.04,.04,1,steel,p[0]+Math.sin(a)*1.85,7.6,p[1]+Math.cos(a)*1.85,6);
    }
    const rail=new THREE.Mesh(new THREE.TorusGeometry(1.85,.045,7,28),steel);
    rail.position.set(p[0],8.1,p[1]);rail.rotation.x=Math.PI/2;world.add(rail);
    const pivot=new THREE.Group();pivot.position.set(p[0],7.25,p[1]);world.add(pivot);
    const lamp=cyl(pivot,.42,.55,.8,MAT.dark,0,0,.75,14);lamp.rotation.x=Math.PI/2;
    sph(pivot,.34,MAT.warmWindow,0,0,1.18);
    const beam=cone(pivot,2.6,17,M(0xfff2b0,{transparent:true,opacity:.16,emissive:0xffdf80,emissiveIntensity:.5}),0,-2.4,8.6,20);
    beam.rotation.x=Math.PI/2+.28;beam.castShadow=false;
    prisonReal.searchlights.push({pivot,phase:i*1.7,guard:g});
  });

  /* --- Zellen realistischer: Etagenbett, Regal, Spiegel, Essenklappe --- */
  [-256,-244,-232,-220].forEach((cx,i)=>{
    const bx=cx-3.6,bz=-77.2;
    // oberes Bett + Leiter
    box(world,2.1,.35,4.4,M(0x4b5563),bx,2.15,bz);
    box(world,1.9,.28,4.1,M(0xe5e7eb),bx,2.42,bz);
    box(world,1.95,.2,2.8,M(i%2?0x2563eb:0xdc2626,{map:TEX.blanket2}),bx,2.6,bz+.55);
    box(world,1.5,.28,1,MAT.white,bx,2.66,bz-1.55);
    [-.75,.75].forEach(dx=>cyl(world,.06,.06,2.5,steel,bx+dx,1.25,bz+2.35,8));
    for(let s=0;s<5;s++)box(world,1.5,.08,.12,steel,bx,.45+s*.48,bz+2.35);
    // Regal mit Büchern, Becher, Foto, Lampe
    box(world,3.4,.14,.75,MAT.wood,cx+1.4,2.25,-79.35);
    for(let b=0;b<7;b++)box(world,.32,.72,.48,M([0xdc2626,0x2563eb,0x16a34a,0xf59e0b,0x7c3aed][b%5]),cx+.15+b*.38,2.68,-79.35);
    cyl(world,.17,.14,.34,MAT.white,cx+2.75,2.5,-79.3,12);
    sign(world,i===1?'❤️ FAMILIE':'📷 FOTO',2,.8,cx-1.8,3,-79.42,0,'#ffffff','#334155');
    sph(world,.24,MAT.warmWindow,cx+4.9,3.55,-78.8);
    // Spiegel, Zahnbürste, Handtuch, Eimer, Schuhe, Kleidung
    box(world,1.15,1.5,.08,MAT.chrome,cx+4.4,2.35,-79.42);
    box(world,.12,.55,.12,MAT.blue,cx+4.05,1.45,-75.15);
    box(world,.75,1.15,.12,M(0x93c5fd),cx+5.35,1.85,-77.6);
    cyl(world,.42,.34,.62,M(0x64748b),cx+5.2,.32,-72.3,14);
    box(world,.55,.22,1,MAT.black,cx-1.4,.12,-72.2);box(world,.55,.22,1,MAT.black,cx-.65,.12,-72.2);
    box(world,.95,1.25,.16,orange,cx-5.35,2.15,-74.5);
    // Essenklappe + Schloss + Nummer an der Gittertür
    const doorX=i===1?PRISON.cell.doorX:cx+3;
    box(world,1.15,.55,.12,steel,doorX,.82,-69.82);
    box(world,.42,.5,.22,MAT.gold,doorX+1.05,1.55,-69.78);
    sign(world,'NR. '+(i+1),1.7,.65,doorX-1.7,2.65,-69.8,0,'#facc15','#111827');
    // Risse / Striche / Teppich / Lüftung / Rohre
    plane(world,4.6,5.6,M(i%2?0x475569:0x7f1d1d,{roughness:1}),cx,.13,-74.8);
    box(world,2.2,.75,.14,darkMat,cx-3.8,3.85,-79.42);
    for(let v=0;v<5;v++)box(world,1.9,.08,.06,barMat,cx-3.8,3.62+v*.14,-79.32);
    const pipe=cyl(world,.13,.13,9.6,steel,cx+5.55,3.65,-75,10);pipe.rotation.x=Math.PI/2;
  });
  // Korridor: Uhr, Regeln, Lautsprecher, Feuerlöscher, Zählappell-Linie
  const clock=cyl(world,.85,.85,.16,MAT.white,-235,3.9,-61.35,28);clock.rotation.x=Math.PI/2;
  const hour=box(world,.09,.48,.06,MAT.black,-235,4.05,-61.22);
  const minute=box(world,.07,.68,.06,MAT.black,-234.82,3.9,-61.2);minute.rotation.z=-1.1;
  prisonReal.clockHands.push(hour,minute);
  sign(world,'📋 REGELN: Ruhe · Hofgang · Kantine',12,1.25,-252,3.15,-61.35,0,'#f8fafc','#1e3a5f');
  sign(world,'🔔 ZÄHLAPPELL 7:00',7,1.1,-220,3.15,-61.35,0,'#fef3c7','#92400e');
  box(world,.8,.8,.45,MAT.dark,-262,3.8,-61.3);cone(world,.55,.7,MAT.dark,-262,3.8,-60.75,14).rotation.x=Math.PI/2;
  cyl(world,.24,.24,.95,MAT.red,-209.2,.55,-63.4,14);box(world,.5,.18,.18,MAT.black,-209.2,1.12,-63.4);
  plane(world,44,.32,MAT.yellow,-235,.14,-64.2);
  for(let x=-256;x<=-214;x+=4.2)plane(world,.28,1.4,MAT.white,x,.15,-64.2);
  sign(world,'ZÄHLAPPELL',6,1,-235,1.2,-61.3,0,'#111827','#facc15');

  /* --- Westbau: Kantine + Duschen --- */
  plane(world,18,18,M(0xd6c7ae,{map:TEX.concrete}),-255,.11,-46);
  wallSeg(-264,-46,1,18);wallSeg(-255,-55,18,1);wallSeg(-255,-37,18,1);
  // Ostwand mit zwei Türen (Kantine z=-50.5, Duschen z=-41.5)
  wallSeg(-246,-53.4,1,3.2);wallSeg(-246,-46,1,5.6);wallSeg(-246,-38.6,1,3.2);
  wallSeg(-255,-46,17,.8,3.6,tileMat); // Trennwand Kantine/Duschen
  roofBeams(-255,-46,18,18);
  sign(world,'🍽️ KANTINE',7,1.4,-245.35,3.45,-50.5,Math.PI/2,'#14532d','#ffffff');
  sign(world,'🚿 DUSCHEN',7,1.4,-245.35,3.45,-41.5,Math.PI/2,'#075985','#ffffff');
  bars(-245.55,-52.9,2.2,Math.PI/2);bars(-245.55,-43.9,2.2,Math.PI/2); // offene Gittertore daneben
  // Kantine: Ausgabetheke, Küche, Tische, Tabletts, Essen, Koch + Gefangene
  plane(world,16.5,7.5,M(0xe7dcc3),-255,.14,-50.5);
  box(world,2.2,1.15,7,steel,-261.8,.62,-50.5);collide(-261.8,-50.5,2.2,7);
  box(world,2.5,.16,7.4,MAT.white,-261.8,1.28,-50.5);
  for(let i=0;i<4;i++){
    cyl(world,.55,.55,.28,steel,-261.8,1.5,-53.2+i*1.8,16);
    sph(world,.42,M([0xf59e0b,0x84cc16,0xef4444,0xfacc15][i]),-261.8,1.68,-53.2+i*1.8,1,.45,1);
  }
  sign(world,'HEUTE: SUPPE · NUDELN · APFEL',8,1.15,-263.35,3.2,-50.5,Math.PI/2,'#ffffff','#14532d');
  box(world,1.5,2.5,1.2,steel,-262.8,1.25,-54);box(world,1.4,1.1,1.1,MAT.dark,-262.8,.6,-47.2);
  [[-256,-52.6],[-256,-48.4],[-250.5,-52.6],[-250.5,-48.4]].forEach((p,ti)=>{
    box(world,3.6,.16,1.5,MAT.wood,p[0],1.02,p[1]);collide(p[0],p[1],3.6,1.5);
    box(world,3.4,.14,.55,MAT.wood,p[0],.55,p[1]-1.05);box(world,3.4,.14,.55,MAT.wood,p[0],.55,p[1]+1.05);
    [-1.1,0,1.1].forEach(dx=>{
      box(world,.85,.07,.6,M(0x94a3b8),p[0]+dx,1.15,p[1]);
      cyl(world,.24,.2,.12,MAT.white,p[0]+dx,1.25,p[1]-.08,14);
      sph(world,.2,M(ti%2?0xf59e0b:0x84cc16),p[0]+dx,1.34,p[1]-.08,1,.45,1);
      cyl(world,.11,.09,.24,MAT.blue,p[0]+dx+.28,1.28,p[1]+.17,10);
    });
  });
  const cook=makePerson({shirt:0xffffff,pants:0x334155,hair:0x111827,cap:0xffffff,scale:1});
  cook.position.set(-263,0,-50.5);cook.rotation.y=Math.PI/2;
  sign(cook,'KOCH',1.7,.5,0,2.75,0,0,'#14532d','#ffffff');
  prisonReal.prisoners.push({mesh:cook,baseY:0,phase:2});
  prisoner(-256,-53.65,0,'Tom');prisoner(-255,-47.35,Math.PI,'Ali');
  prisoner(-250.5,-53.65,0,'Jonas');prisoner(-251.5,-47.35,Math.PI,'Leo');
  extraGuard(-247.8,-50.5,-Math.PI/2,'KANTINENWACHE',[[-247.8,-53],[-247.8,-48]],1.5);
  camera(-263,3.8,-54,Math.PI/2,false);camera(-247,3.8,-47,-Math.PI/2,false);

  // Duschen: Fliesen, 6 Duschen, Wasser, Bänke, Spinde, Handtücher, Dampf
  plane(world,16.5,7.5,M(0xbae6fd,{roughness:.3}),-255,.15,-41.5);
  for(let i=0;i<6;i++){
    const x=-261.5+i*2.55;
    box(world,1.7,3.2,.25,tileMat,x,1.6,-44.9);
    cyl(world,.07,.07,1.15,steel,x,3.15,-44.35,8).rotation.x=Math.PI/2;
    cone(world,.38,.35,steel,x,3.05,-43.85,16);
    cyl(world,.34,.34,.08,steel,x,.18,-43.85,16);
    const water=cyl(world,.3,.42,2.65,M(0x7dd3fc,{transparent:true,opacity:.38,emissive:0x38bdf8,emissiveIntensity:.25}),x,1.55,-43.85,14);
    water.castShadow=false;
    box(world,.55,.75,.18,MAT.chrome,x+.55,1.55,-44.72);
    sph(world,.1,MAT.red,x+.55,1.72,-44.58);sph(world,.1,MAT.blue,x+.55,1.38,-44.58);
    for(let s=0;s<3;s++){
      const steam=sph(world,.34,M(0xffffff,{transparent:true,opacity:.32}),x+((s%2)?.35:-.3),.8+s*.75,-43.7,1,.75,1);
      steam.castShadow=false;
      prisonReal.steam.push({mesh:steam,x:steam.position.x,z:steam.position.z,phase:i+s*1.3});
    }
  }
  [-258,-252].forEach(x=>{
    box(world,4.4,.16,.8,MAT.wood,x,.62,-39.2);collide(x,-39.2,4.4,.8);
    box(world,.9,1.05,.16,M(0xfda4af),x-1.2,1.15,-38.65);
    box(world,.9,1.05,.16,M(0x93c5fd),x+.2,1.15,-38.65);
  });
  for(let i=0;i<5;i++){
    box(world,1.35,2.7,.75,M(0x64748b),-261+i*2.8,1.35,-37.85);collide(-261+i*2.8,-37.85,1.35,.75);
    box(world,.7,.12,.08,barMat,-261+i*2.8,2.25,-38.28);
    sph(world,.09,MAT.gold,-260.55+i*2.8,1.45,-38.28);
  }
  sign(world,'🧼 DUSCHEN · HANDTUCH NICHT VERGESSEN',9,1.05,-255,3.35,-37.35,Math.PI,'#e0f2fe','#075985');
  prisoner(-259,-42.8,Math.PI,'Ben');prisoner(-252,-42.8,Math.PI,'Max');
  extraGuard(-247.8,-41.5,-Math.PI/2,'DUSCHWACHE',[[-247.8,-43.5],[-247.8,-39.5]],1.3);

  /* --- Ostbau: Besuchsraum mit Glas, Telefonen, Familie --- */
  plane(world,14,18,M(0xe8dcc8,{map:TEX.concrete}),-213,.11,-46);
  wallSeg(-206,-46,1,18);wallSeg(-213,-55,14,1);wallSeg(-213,-37,14,1);
  wallSeg(-220,-52.2,1,5.6);wallSeg(-220,-39.8,1,5.6); // Westwand, Tür z -49.4..-42.6? (Mitte offen)
  wallSeg(-220,-46,1,2.2); // schmaler Mittelpfosten, zwei Eingänge daneben
  roofBeams(-213,-46,14,18);
  sign(world,'👨‍👩‍👧 BESUCH',7.5,1.4,-220.65,3.45,-46,-Math.PI/2,'#6d28d9','#ffffff');
  sign(world,'BESUCHSZEIT 14–16 UHR',8,1.1,-213,3.45,-54.35,0,'#ffffff','#6d28d9');
  // Glas-Trennwand x=-213 mit 4 Kabinen
  const glass=box(world,.14,3.1,15,MAT.glass,-213,1.65,-46);glass.castShadow=false;
  collide(-213,-46,.45,15);
  for(let i=0;i<5;i++)box(world,.28,3.4,.28,barMat,-213,1.7,-53.5+i*3.75);
  box(world,.3,.25,15.4,barMat,-213,3.35,-46);box(world,.3,.25,15.4,barMat,-213,.25,-46);
  const visitorDefs=[
    {name:'Mama',shirt:0xec4899,pants:0x7c3aed,hair:0x4a2c14,longHair:true},
    {name:'Papa',shirt:0x2563eb,pants:0x1f2937,hair:0x111827,cap:0x111827},
    {name:'Schwester',shirt:0xa855f7,pants:0xec4899,hair:0x92400e,longHair:true,scale:.82},
    {name:'Oma',shirt:0x16a34a,pants:0x475569,hair:0xe5e7eb,longHair:true,scale:.94}
  ];
  [-51.6,-47.85,-44.1,-40.35].forEach((z,i)=>{
    // Gefangenen-Seite (westlich vom Glas): Hocker, Telefon, Gefangener
    box(world,1.5,.14,2.2,MAT.wood,-214.4,1.02,z);
    cyl(world,.42,.42,.16,MAT.dark,-215.6,.62,z,14);
    box(world,.18,.75,.32,MAT.black,-213.55,1.75,z-.65);
    const p=prisoner(-215.6,z,Math.PI/2,['Tom','Ali','Jonas','Leo'][i]);
    p.position.y=.25;
    if(p.userData.legs)p.userData.legs.forEach(l=>l.rotation.x=-1.25);
    // Besucher-Seite (östlich): Stuhl, Telefon, Familien-Besucher
    box(world,1.5,.14,2.2,MAT.wood,-211.6,1.02,z);
    box(world,.85,.14,.85,MAT.wood,-210.4,.62,z);
    box(world,.18,.75,.32,MAT.black,-212.45,1.75,z+.65);
    const d=visitorDefs[i];
    const v=makePerson({shirt:d.shirt,pants:d.pants,hair:d.hair,cap:d.cap||d.shirt,longHair:d.longHair,scale:d.scale||1});
    v.position.set(-210.4,.25,z);v.rotation.y=-Math.PI/2;
    if(v.userData.legs)v.userData.legs.forEach(l=>l.rotation.x=-1.25);
    sign(v,d.name,1.8,.5,0,2.75,0,0,'#6d28d9','#ffffff');
    prisonReal.prisoners.push({mesh:v,baseY:.25,phase:i*1.4});
    sign(world,'KABINE '+(i+1),2.4,.7,-213,3.75,z,Math.PI/2,'#111827','#ffffff');
  });
  // Wartebereich, Spielzeug, Pflanzen, Schließfächer, Metalldetektor
  bench(-208,-52.5,Math.PI/2);bench(-208,-39.5,Math.PI/2);
  sph(world,.45,MAT.red,-208.5,.45,-46);box(world,.8,.8,.8,MAT.yellow,-208.5,.4,-44.6);
  [[-207.5,-53.5],[-207.5,-38.5]].forEach(p=>{
    cyl(world,.55,.42,.8,M(0xb45309),p[0],.4,p[1],14);sph(world,.85,MAT.leaf,p[0],1.45,p[1]);
  });
  for(let i=0;i<4;i++)box(world,1.2,2.2,.7,M(0x64748b),-207.2,1.1,-50+i*2.7);
  box(world,.35,3.4,.35,steel,-219.2,1.7,-48.2);box(world,.35,3.4,.35,steel,-219.2,1.7,-43.8);
  box(world,.4,.45,4.8,steel,-219.2,3.55,-46);
  sph(world,.13,M(0x22c55e,{emissive:0x16a34a,emissiveIntensity:1.4}),-219.2,3.55,-46);
  sign(world,'🔍 KONTROLLE',4.5,.9,-219.2,4.15,-46,-Math.PI/2,'#111827','#facc15');
  extraGuard(-218.2,-46,Math.PI/2,'BESUCHSWACHE',[[-218.2,-51],[-218.2,-41]],1.6);
  camera(-207,3.8,-54,-Math.PI/2,false);camera(-219,3.8,-38,Math.PI/2,false);

  /* --- Hof realistischer: Laufbahn, Geräte, Garten, Wache, Gefangene --- */
  plane(world,25,16,M(0x3f7a4d,{roughness:1}),-233,.1,-48.5);
  plane(world,23,.35,MAT.white,-233,.14,-55.8);plane(world,23,.35,MAT.white,-233,.14,-41.2);
  plane(world,.35,14.6,MAT.white,-244.2,.14,-48.5);plane(world,.35,14.6,MAT.white,-221.8,.14,-48.5);
  for(let x=-242;x<=-224;x+=3)plane(world,.22,2.2,MAT.white,x,.15,-48.5);
  // Klimmzugstange + Hanteln + Fußballtor + Tribüne
  [-1.6,1.6].forEach(dx=>cyl(world,.09,.09,3,steel,-240+dx,1.5,-54.5,10));
  const pull=cyl(world,.07,.07,3.4,steel,-240,3,-54.5,10);pull.rotation.z=Math.PI/2;
  prisoner(-240,-54.5,0,'Sportler').position.y=.55;
  [[-236,-54.5],[-234.8,-54.5]].forEach(p=>{
    const bar=cyl(world,.06,.06,1.3,steel,p[0],.35,p[1],8);bar.rotation.z=Math.PI/2;
    sph(world,.34,MAT.black,p[0]-.65,.35,p[1]);sph(world,.34,MAT.black,p[0]+.65,.35,p[1]);
  });
  box(world,.18,2.4,.18,MAT.white,-222.5,1.2,-51);box(world,.18,2.4,.18,MAT.white,-222.5,1.2,-46);
  box(world,.18,.18,5.2,MAT.white,-222.5,2.45,-48.5);
  sph(world,.42,MAT.white,-226,.42,-48.5);
  for(let r=0;r<3;r++)box(world,10,.35,1.1,MAT.wood,-233,.35+r*.55,-39.2-r*.75);
  // Gartenbeete + Werkzeugschuppen + Wäscheleine + Mülltonnen
  [-242,-237,-232].forEach(x=>{
    box(world,4,.45,1.6,M(0x6b4a2f),x,.25,-57.6);
    for(let i=0;i<5;i++)sph(world,.34,i%2?MAT.leaf:MAT.leaf2,x-1.5+i*.75,.72,-57.6);
  });
  box(world,4.5,2.8,2.6,M(0x64748b),-224,1.4,-57.5);collide(-224,-57.5,4.5,2.6);
  sign(world,'WERKZEUG',3.6,.85,-224,2.35,-56.15,0,'#334155','#ffffff');
  [-244,-238].forEach(x=>cyl(world,.07,.07,3,steel,x,1.5,-43,8));
  const line=cyl(world,.025,.025,6,steel,-241,2.95,-43,6);line.rotation.z=Math.PI/2;
  [0xf97316,0xffffff,0xf97316,0x93c5fd].forEach((c,i)=>box(world,1.05,1.25,.08,M(c),-243.2+i*1.45,2.25,-43));
  [[-245,-38.5],[-243.6,-38.5]].forEach(p=>{
    cyl(world,.55,.45,1.15,M(0x334155),p[0],.58,p[1],14);
    cyl(world,.6,.6,.14,MAT.dark,p[0],1.22,p[1],14);
  });
  prisoner(-230,-45,2.4,'Hofgang');prisoner(-236,-51,-.7,'Tom');prisoner(-228,-52,1.2,'Ali');
  extraGuard(-233,-48.5,0,'HOFWACHE',[[-243,-56],[-224.5,-56],[-224.5,-42.5],[-243,-42.5]],2.3);
  sign(world,'🏃 HOFGANG 1 STUNDE',8,1.2,-233,3.6,-58.3,0,'#14532d','#ffffff');
  // Eingang: Schleuse, Metalldetektor, Besucherschild, Parkplatz-Linien draußen
  box(world,.4,3.6,.4,steel,-202.5,1.8,-62.2);box(world,.4,3.6,.4,steel,-202.5,1.8,-57.8);
  box(world,.45,.5,4.8,steel,-202.5,3.8,-60);
  sign(world,'EINGANGSKONTROLLE',7,1.1,-202.5,4.55,-60,Math.PI/2,'#111827','#facc15');
  sign(world,'BESUCHER HIER MELDEN',7,1.1,-202.8,2.5,-52,Math.PI/2,'#6d28d9','#ffffff');
  box(world,2.2,2.6,2.2,M(0x374151),-201,1.3,-66);collide(-201,-66,2.2,2.2);
  box(world,1.8,.9,.14,MAT.glass,-201,1.85,-64.85);
  sign(world,'WACHE',2.6,.8,-201,3.05,-64.85,0,'#1e3a5f','#ffffff');
  extraGuard(-201,-63.2,Math.PI,'TORWACHE',null);
})();


/* ===== Gefängnis GRÖSSER: großer Süd-Hof mit Basketball + Ess-Tischen =====
   Erweiterung südlich der alten Mauer (z -36..24): Gefängnis jetzt mehr als
   doppelt so tief. Hof-Tor in der alten Südwand (x=-235,z=-36). */
const BB_COURT={cx:-235,cz:2,x1:-250,x2:-220,z1:-6,z2:10,hoopX:-221.8,hoopZ:2,rimY:3.05};
const bb={active:false,score:0,opp:0,shots:0,meter:0,dir:1,timer:90,
  ballState:'idle',ballT:0,ballFrom:null,ballTo:null,willScore:false,players:[],ball:null};
window.__vrBasketball=bb;
(function buildPrisonExpansion(){
  const wallMat=M(0x9aa3ad,{map:TEX.concrete,roughness:.95});
  const darkWall=M(0x6b7280,{map:TEX.concrete,roughness:.95});
  const steel=M(0x9fb3c8,{roughness:.25,metalness:.8});
  plane(world,62,60,MAT.concrete,-235,.05,-6);                 // Boden großer Hof
  plane(world,58,56,M(0x8f9a8a,{map:TEX.concrete}),-235,.07,-6);
  function bigWall(x,z,w,d){
    box(world,w,6.2,d,wallMat,x,3.1,z);collide(x,z,w,d);
    box(world,w===1.4?w:Math.max(w,1),.5,d===1.4?d:Math.max(d,1),darkWall,x,6.45,z);
    const n=Math.max(3,Math.floor(Math.max(w,d)/2.4));
    for(let i=0;i<n;i++){const t=i/(n-1);
      const coil=new THREE.Mesh(new THREE.TorusGeometry(.58,.055,7,18),steel);
      coil.position.set(w>d?x-w/2+t*w:x,7.15,w>d?z:z-d/2+t*d);
      coil.rotation.y=w>d?Math.PI/2:0;coil.castShadow=true;world.add(coil);}
  }
  bigWall(-235,24,62,1.4);          // Süd (neu, höher)
  bigWall(-266,-6,1.4,60);          // West
  bigWall(-204,-6,1.4,60);          // Ost
  sign(world,'🔒 GROSSER GEFÄNGNIS-HOF',17,2.4,-235,4.6,23.2,Math.PI,'#1f2937','#fbbf24');
  sign(world,'🏀 BASKETBALL · E = MITSPIELEN',15,2,-235,4.4,-35.2,0,'#7c2d12','#ffffff');
  // Wachtürme neue Ecken
  [[-263,21],[-207,21]].forEach(p=>{
    cyl(world,.55,.8,9,darkWall,p[0],4.5,p[1],10);
    box(world,3.8,2.4,3.8,M(0x374151),p[0],9.8,p[1]);
    box(world,3.4,1,3.4,MAT.glass,p[0],10.2,p[1]);
    cone(world,3.2,2,M(0x7f1d1d),p[0],12.1,p[1],4);
    sph(world,.34,MAT.warmWindow,p[0],8.2,p[1]);
    const g=uniformPerson(0x1e3a5f,0x111827,'TURMWACHE','#1e3a5f');
    g.position.set(p[0],8.55,p[1]);
    prisonReal.guards.push({mesh:g,route:null,wp:0,speed:2,pause:0});
  });
  /* Basketball-Platz: 30 x 16 m, Linien, 2 Körbe, Tribüne, Flutlicht */
  plane(world,31,17,M(0xb45309,{roughness:.85}),BB_COURT.cx,.12,BB_COURT.cz);
  plane(world,30,16,M(0xd97706,{roughness:.8}),BB_COURT.cx,.14,BB_COURT.cz);
  const lineMat=M(0xffffff);
  plane(world,30,.35,lineMat,BB_COURT.cx,.17,BB_COURT.z1+.4);
  plane(world,30,.35,lineMat,BB_COURT.cx,.17,BB_COURT.z2-.4);
  plane(world,.35,16,lineMat,BB_COURT.x1+.4,.17,BB_COURT.cz);
  plane(world,.35,16,lineMat,BB_COURT.x2-.4,.17,BB_COURT.cz);
  plane(world,.35,16,lineMat,BB_COURT.cx,.17,BB_COURT.cz);
  const circle=new THREE.Mesh(new THREE.RingGeometry(2.6,2.95,36),
    new THREE.MeshBasicMaterial({color:0xffffff,side:THREE.DoubleSide}));
  circle.rotation.x=-Math.PI/2;circle.position.set(BB_COURT.cx,.18,BB_COURT.cz);world.add(circle);
  [-246.5,-223.5].forEach(x=>{
    const arc=new THREE.Mesh(new THREE.RingGeometry(4.6,4.95,28,1,0,Math.PI),
      new THREE.MeshBasicMaterial({color:0xffffff,side:THREE.DoubleSide}));
    arc.rotation.x=-Math.PI/2;arc.rotation.z=x<BB_COURT.cx?-Math.PI/2:Math.PI/2;
    arc.position.set(x,.18,BB_COURT.cz);world.add(arc);
    plane(world,5.8,4.9,M(0x2563eb,{roughness:.85}),x,.16,BB_COURT.cz);
  });
  function hoop(x,dir){
    cyl(world,.14,.18,3.9,MAT.dark,x+dir*1.1,1.95,BB_COURT.cz,10);
    box(world,.16,1.5,2.2,MAT.white,x+dir*.55,3.55,BB_COURT.cz);
    box(world,.1,.85,1.15,M(0xdc2626),x+dir*.45,3.42,BB_COURT.cz);
    const rim=new THREE.Mesh(new THREE.TorusGeometry(.46,.055,8,22),M(0xf97316,{metalness:.5,roughness:.35}));
    rim.position.set(x,BB_COURT.rimY,BB_COURT.cz);rim.rotation.x=Math.PI/2;world.add(rim);
    for(let i=0;i<8;i++){const a=i/8*Math.PI*2;
      const net=cyl(world,.02,.02,.85,MAT.white,x+Math.cos(a)*.4,BB_COURT.rimY-.45,BB_COURT.cz+Math.sin(a)*.4,5);
      net.rotation.z=Math.cos(a)*.22;net.rotation.x=-Math.sin(a)*.22;}
    collide(x+dir*1.1,BB_COURT.cz,.7,.7);
  }
  hoop(BB_COURT.hoopX,1);hoop(-248.2,-1);
  // Tribüne Süd + Flutlicht + Punktestand-Tafel
  for(let r=0;r<4;r++)box(world,24,.4,1.3,MAT.wood,-235,.35+r*.62,14.6+r*1.15);
  [[-252,-8],[-218,-8],[-252,12],[-218,12]].forEach(p=>{
    cyl(world,.13,.17,8.5,MAT.dark,p[0],4.25,p[1],8);
    box(world,1.9,.8,.35,MAT.warmWindow,p[0],8.7,p[1]);});
  sign(world,'🏀 INHAFTIERTE vs. DU',13,1.9,-235,5.6,18.6,Math.PI,'#111827','#fbbf24');
  /* Ess-Tische draußen (E = essen, wie Kantine) */
  [[-258,-24],[-250,-24],[-220,-24],[-212,-24]].forEach((p,ti)=>{
    box(world,4.2,.16,1.7,MAT.wood,p[0],1.02,p[1]);collide(p[0],p[1],4.2,1.7);
    box(world,4,.14,.6,MAT.wood,p[0],.55,p[1]-1.2);box(world,4,.14,.6,MAT.wood,p[0],.55,p[1]+1.2);
    const umb=cyl(world,.07,.07,2.8,MAT.chrome,p[0],1.9,p[1],8);
    cone(world,2.5,.8,M(ti%2?0x2563eb:0xdc2626),p[0],3.45,p[1],16);
    [-1.3,0,1.3].forEach(dx=>{
      box(world,.9,.07,.65,M(0x94a3b8),p[0]+dx,1.15,p[1]);
      cyl(world,.26,.21,.12,MAT.white,p[0]+dx,1.26,p[1]-.1,14);
      sph(world,.21,M(ti%2?0xf59e0b:0x84cc16),p[0]+dx,1.36,p[1]-.1,1,.45,1);});
  });
  sign(world,'🍽️ ESSEN IM HOF · E',11,1.7,-235,3.9,-27.5,0,'#14532d','#ffffff');
  /* Großer neuer Zellenblock West + Werkstatt/Gym Ost (größere Gebäude) */
  (function bigBlock(cx,cz,label,bg){
    box(world,15,13,34,M(0xb9c0c9,{map:TEX.concrete}),cx,6.5,cz);
    box(world,16,.8,35,M(0x334155),cx,13.4,cz);
    gableRoof(world,16.5,35.5,3.4,M(0x475569),cx,13.8,cz);
    sign(world,label,12,2,cx+(cx<-235?7.65:-7.65),11.4,cz,cx<-235?Math.PI/2:-Math.PI/2,bg,'#ffffff');
    for(let f=0;f<4;f++)for(let i=0;i<7;i++){
      const z=cz-13.5+i*4.5,y=2.2+f*3.1,fx=cx+(cx<-235?7.58:-7.58);
      box(world,.14,1.9,2.1,f%2?MAT.warmWindow:MAT.window,fx,y,z);
      for(let b=-1;b<=1;b++)cyl(world,.04,.04,1.9,steel,fx+(cx<-235?.12:-.12),y,z+b*.6,6);
    }
    collide(cx,cz,15.6,34.6);
  })(-258.5,-2,'🏢 ZELLENBLOCK B','#7f1d1d');
  (function gym(cx,cz){
    box(world,15,9,30,M(0xd6c7ae,{map:TEX.concrete}),cx,4.5,cz);
    box(world,16,.7,31,M(0x14532d),cx,9.35,cz);
    gableRoof(world,16.5,31.5,3,M(0x365314),cx,9.7,cz);
    sign(world,'🏋️ SPORT & WERKSTATT',13,2,cx-7.65,7.6,cz,-Math.PI/2,'#14532d','#ffffff');
    for(let i=0;i<6;i++)box(world,.14,2.6,3,MAT.window,cx-7.58,4.6,cz-11+i*4.4);
    box(world,.2,4.4,5,M(0x5b3a24,{map:TEX.wood}),cx-7.6,2.2,cz);
    collide(cx,cz,15.6,30.6);
  })(-211.5,-2);
  // Laufbahn um den Platz, Bäume, Bänke, Garten
  plane(world,38,1.6,M(0x991b1b,{roughness:1}),-235,.1,-10.5);
  plane(world,38,1.6,M(0x991b1b,{roughness:1}),-235,.1,20.8);
  [[-260,-30],[-210,-30],[-260,20],[-210,20]].forEach(p=>tree(p[0],p[1],1.25));
  bench(-235,-14,0);bench(-246,18,Math.PI);bench(-224,18,Math.PI);
  const yardGuard=uniformPerson(0x1e3a5f,0x111827,'HOFWACHE','#1e3a5f');
  yardGuard.position.set(-235,0,-16);
  prisonReal.guards.push({mesh:yardGuard,route:[[-248,-16],[-222,-16],[-222,16],[-248,16]],wp:0,speed:2.2,pause:0});
  /* Basketball-Inhaftierte + Ball */
  const defs=[['Ben',0xf97316,-240,-2],['Max',0xfb923c,-230,6],['Tom',0xf97316,-228,-3],['Ali',0xfb923c,-242,7]];
  defs.forEach((d,i)=>{
    const npc=makePerson({shirt:d[1],pants:d[1],hair:0x111827,cap:d[1],scale:.98});
    npc.position.set(d[2],0,d[3]);npc.rotation.y=Math.PI/2;
    sign(npc,d[0],1.8,.5,0,2.75,0,0,'#7c2d12','#ffffff');
    bb.players.push({mesh:npc,name:d[0],home:[d[2],d[3]],phase:i*1.7,team:i%2});
  });
  const ball=new THREE.Group();
  sph(ball,.42,M(0xf97316,{roughness:.65}),0,0,0);
  const seam1=new THREE.Mesh(new THREE.TorusGeometry(.42,.025,6,26),MAT.black);ball.add(seam1);
  const seam2=seam1.clone();seam2.rotation.y=Math.PI/2;ball.add(seam2);
  const seam3=seam1.clone();seam3.rotation.x=Math.PI/2;ball.add(seam3);
  ball.position.set(BB_COURT.cx,.42,BB_COURT.cz);world.add(ball);bb.ball=ball;
  PRISON_SPOTS.basketball={x:BB_COURT.cx,z:BB_COURT.cz,label:'🏀 Basketball'};
  PRISON_SPOTS.hofEssen={x:-235,z:-24,label:'🍽️ Essen im Hof'};
})();

/* --- Basketball spielen mit den Inhaftierten --- */
function bbMessage(){return '🏀 BASKETBALL Du '+bb.score+' : '+bb.opp+' Inhaftierte · Zeit '+Math.ceil(bb.timer)+' s · WASD laufen, E/Leertaste werfen wenn der Balken in der Mitte ist!';}
window.__vrStartBasketball=function(){
  if(state.mode!=='walk')return false;
  if(!prison.hasKey)prison.guardAlert=false; // Basketball = Hofgang, keine Jagd
  state.mode='basketball';bb.active=true;bb.score=0;bb.opp=0;bb.shots=0;bb.timer=90;
  bb.meter=0;bb.dir=1;bb.ballState='held';
  state.pos.set(BB_COURT.cx-3,0,BB_COURT.cz);state.heading=Math.PI/2;state.yaw=-Math.PI/2;
  player.visible=true;player.rotation.set(0,Math.PI/2,0);
  if(player.userData.legs)player.userData.legs.forEach(l=>l.rotation.x=0);
  updateModeLabel();message(bbMessage()+' Ben, Max, Tom und Ali spielen mit! X = aufhören.');
  return true;
};
window.__vrBasketballShoot=function(){
  if(state.mode!=='basketball'||bb.ballState!=='held')return;
  bb.shots++;
  const dist=Math.hypot(BB_COURT.hoopX-state.pos.x,BB_COURT.hoopZ-state.pos.z);
  const quality=1-Math.abs(bb.meter-.5)*2;                 // 1 = Balken genau Mitte
  const need=clamp(.35+dist/38,.45,.92);                   // weiter weg = genauer zielen
  bb.willScore=quality>=need;
  bb.ballState='fly';bb.ballT=0;
  bb.ballFrom=bb.ball.position.clone();
  const miss=bb.willScore?0:rand(.7,1.6)*(Math.random()<.5?-1:1);
  bb.ballTo=new THREE.Vector3(BB_COURT.hoopX+miss*.4,BB_COURT.rimY+.15,BB_COURT.hoopZ+miss);
  if(player.userData.arms)player.userData.arms.forEach(a=>a.rotation.x=-2.4);
  message(bb.willScore?'🏀 Guter Wurf …':'🏀 Wurf … '+(quality<.45?'Balken war nicht in der Mitte!':'knapp daneben?'));
};
window.__vrExitBasketball=function(){
  const won=bb.score>bb.opp;
  state.mode='walk';bb.active=false;bb.ballState='idle';
  state.pos.set(BB_COURT.cx,0,BB_COURT.z2+2.5);player.rotation.set(0,Math.PI,0);
  if(player.userData.arms)player.userData.arms.forEach(a=>a.rotation.x=prison.handcuffs?-.85:0);
  if(won&&bb.score>0){save.money+=100;saveGame();updateMoneyUI();}
  message('🏀 Basketball vorbei: Du '+bb.score+' : '+bb.opp+' Inhaftierte'+
    (won&&bb.score>0?' – GEWONNEN! +100 € 🎉':bb.score===bb.opp&&bb.score>0?' – Unentschieden!':' – Die Inhaftierten jubeln. Nochmal mit E!'));
  updateModeLabel();
};
window.__vrUpdateBasketball=function(dt){
  // Inhaftierte laufen immer auf dem Platz (auch ohne Spiel)
  bb.players.forEach((p,i)=>{
    const t=elapsed*.55+p.phase;
    const tx=bb.active?clamp(state.pos.x+(i-1.5)*4.5,BB_COURT.x1+2,BB_COURT.x2-2)
                     :BB_COURT.cx+Math.sin(t)*9;
    const tz=bb.active?clamp(state.pos.z+Math.sin(t*1.7)*4.5,BB_COURT.z1+1.5,BB_COURT.z2-1.5)
                     :BB_COURT.cz+Math.cos(t*1.3)*5.5;
    moveToward(p.mesh,tx,tz,bb.active?3.4:2.6,dt);
    p.mesh.position.y=Math.abs(Math.sin(elapsed*6+p.phase))*.12;
    if(p.mesh.userData.arms)p.mesh.userData.arms.forEach((a,k)=>
      a.rotation.x=Math.sin(elapsed*6+p.phase+(k?Math.PI:0))*.8);
  });
  if(!bb.active){
    const holder=bb.players[0].mesh;
    bb.ball.position.set(holder.position.x+.55,.45+Math.abs(Math.sin(elapsed*5.5))*.75,holder.position.z);
    bb.ball.rotation.x+=dt*4;return 0;
  }
  bb.timer-=dt;
  if(bb.timer<=0){window.__vrExitBasketball();return 0;}
  // Spieler auf dem Platz bewegen (WASD, Kamera-unabhängig einfach)
  const f=(keys.KeyW?1:0)-(keys.KeyS?1:0),s=(keys.KeyD?1:0)-(keys.KeyA?1:0);
  const run=keys.ShiftLeft||keys.ShiftRight,speed=run?8.5:5.8;
  if(f||s){
    const len=Math.hypot(f,s);
    state.pos.x=clamp(state.pos.x+s/len*speed*dt,BB_COURT.x1+1,BB_COURT.x2-1);
    state.pos.z=clamp(state.pos.z-f/len*speed*dt,BB_COURT.z1+1,BB_COURT.z2-1);
    state.heading=Math.atan2(s,-f);state.walkPhase+=dt*11;
  }
  state.pos.y=0;player.position.copy(state.pos);player.rotation.y=state.heading;
  const swing=(f||s)?Math.sin(state.walkPhase)*.65:0;
  if(player.userData.legs){player.userData.legs[0].rotation.x=swing;player.userData.legs[1].rotation.x=-swing;}
  if(player.userData.arms&&bb.ballState==='held')
    player.userData.arms.forEach(a=>a.rotation.x=-.7+Math.sin(elapsed*7)*.25);
  // Ziel-Balken läuft hin und her
  bb.meter+=bb.dir*dt*1.15;
  if(bb.meter>=1){bb.meter=1;bb.dir=-1;}if(bb.meter<=0){bb.meter=0;bb.dir=1;}
  if(bb.ballState==='held'){
    bb.ball.position.set(state.pos.x+Math.sin(state.heading)*.65,
      .5+Math.abs(Math.sin(elapsed*7))*.8,state.pos.z+Math.cos(state.heading)*.65);
    bb.ball.rotation.x+=dt*6;
  }else if(bb.ballState==='fly'){
    bb.ballT+=dt*1.25;
    const t=Math.min(1,bb.ballT);
    bb.ball.position.lerpVectors(bb.ballFrom,bb.ballTo,t);
    bb.ball.position.y+=Math.sin(t*Math.PI)*3.4;
    bb.ball.rotation.x+=dt*9;
    if(t>=1){
      if(bb.willScore){
        bb.score+=2;save.stats.basketball=(save.stats.basketball||0)+1;
        save.money+=10;saveGame();updateMoneyUI();
        message('🎉 KORB! +2 Punkte und +10 € · '+bbMessage());
        bb.ball.position.set(BB_COURT.hoopX,BB_COURT.rimY-.7,BB_COURT.hoopZ);
      }else{
        if(Math.random()<.55){bb.opp+=2;message('😅 Daneben! Die Inhaftierten machen den Gegenkorb. '+bbMessage());}
        else message('😅 Daneben! Ball zurück zu dir. '+bbMessage());
        bb.ball.position.set(BB_COURT.hoopX+rand(-2,2),.42,BB_COURT.hoopZ+rand(-2.5,2.5));
      }
      bb.ballState='return';bb.ballT=0;
    }
  }else if(bb.ballState==='return'){
    bb.ballT+=dt;
    if(bb.ballT>.85)bb.ballState='held';
  }
  return (f||s)?speed*3.6:0;
};
window.__vrBasketballPrompt=function(){
  if(state.mode!=='basketball')return '';
  const filled=Math.round(bb.meter*10);
  const bar='▰'.repeat(filled)+'🎯'+'▱'.repeat(10-filled);
  return '🏀 Du '+bb.score+':'+bb.opp+' · '+Math.ceil(bb.timer)+' s · Ziel-Balken '+bar+' · E/Leertaste werfen (Mitte!) · X aufhören';
};


/* ===== Tennisplatz in der Stadt: gegen den Tennis-Bot =====
   Stadtblock x -110..-70, z 76..104 (statt Haus). Spielbar: E am
   Eingang, WASD laufen, E/Leertaste schlagen, erster mit 5 Punkten gewinnt. */

const TN_COURT={cx:-90,cz:90,x1:-106,x2:-74,z1:82,z2:98,netX:-90};
const tn={active:false,score:0,opp:0,rally:0,state:'idle',timer:0,swing:0,
  ballT:0,ballDur:1,ballFrom:null,ballTo:null,ball:null,bot:null,fans:[]};
window.__vrTennis=tn;
function makeRacket(color){
  const g=new THREE.Group();
  const handle=cyl(g,.045,.055,.62,M(0x5b3a24,{map:TEX.wood}),0,-.28,0,8);
  const head=new THREE.Mesh(new THREE.TorusGeometry(.42,.05,8,28),M(color,{roughness:.35,metalness:.4}));
  head.position.y=.42;head.scale.set(.82,1.12,1);head.castShadow=true;g.add(head);
  for(let i=-2;i<=2;i++){
    box(g,.018,.82,.018,MAT.white,i*.14,.42,0);
    box(g,.62,.018,.018,MAT.white,0,.42+i*.17,0);
  }
  return g;
}
const playerRacket=makeRacket(0x2563eb);
playerRacket.position.set(.68,1.05,.3);playerRacket.rotation.z=-.5;
playerRacket.visible=false;player.add(playerRacket);tn.playerRacket=playerRacket;
(function buildTennis(){
  const cx=TN_COURT.cx,cz=TN_COURT.cz;
  plane(world,44,32,M(0x2f7a3d,{roughness:1}),cx,.06,cz);            // Aussen-Gruen
  plane(world,38,22,M(0x1d6fb8,{roughness:.85}),cx,.1,cz);           // Hartplatz blau
  plane(world,34,18,M(0x2e8b57,{roughness:.9}),cx,.12,cz);           // Spielfeld gruen
  const line=M(0xffffff);
  // Linien: Grundlinien, Doppel-/Einzel-Seitenlinien, Aufschlaglinien, Mitte
  plane(world,.4,16,line,TN_COURT.x1,.16,cz);plane(world,.4,16,line,TN_COURT.x2,.16,cz);
  plane(world,32,.4,line,cx,.16,TN_COURT.z1);plane(world,32,.4,line,cx,.16,TN_COURT.z2);
  plane(world,32,.3,line,cx,.16,84);plane(world,32,.3,line,cx,.16,96);
  plane(world,.35,12,line,-97,.16,cz);plane(world,.35,12,line,-83,.16,cz);
  plane(world,14,.3,line,cx,.16,cz);
  // Netz mit Pfosten + weisser Kante
  const netMat=M(0x111827,{transparent:true,opacity:.55,roughness:.6});
  box(world,.12,1.05,19,netMat,TN_COURT.netX,.58,cz);
  box(world,.2,.16,19,MAT.white,TN_COURT.netX,1.16,cz);
  [80.4,99.6].forEach(z=>{cyl(world,.09,.11,1.35,MAT.dark,TN_COURT.netX,.67,z,10);
    collide(TN_COURT.netX,z,.6,.6);});
  collide(TN_COURT.netX,cz,.5,19);
  /* Nordseite: einfacher Zaun + Schild (einfacher Zaun) */
  box(world,38,3,.18,M(0x14532d,{transparent:true,opacity:.38,roughness:.7}),cx,1.5,77);
  box(world,38,.16,.3,MAT.dark,cx,3.08,77);
  for(let i=0;i<=8;i++)cyl(world,.06,.06,3.2,MAT.dark,cx-19+i*4.75,1.6,77,8);
  collide(cx,77,38.5,.6);
  sign(world,'🎾 TENNISPLATZ',13,1.8,cx,2.1,77.35,0,'#14532d','#ffffff');
  // Zaun rundherum, Eingang Sueden (Luecke x -94..-86)
  const fenceMat=M(0x14532d,{transparent:true,opacity:.38,roughness:.7});
  function fence(x,z,w,d){
    box(world,w,3,d,fenceMat,x,1.5,z);
    box(world,w===.15?.22:w,.14,d===.15?.22:d,MAT.dark,x,3.05,z);
    const n=Math.max(2,Math.floor(Math.max(w,d)/5));
    for(let i=0;i<=n;i++){const t=i/n;
      cyl(world,.06,.06,3.2,MAT.dark,w>d?x-w/2+t*w:x,1.6,w>d?z:z-d/2+t*d,8);}
    collide(x,z,Math.max(w,.5),Math.max(d,.5));
  }
  fence(-102,104,16,.15);fence(-78,104,16,.15);       // Sueden mit Eingang
  fence(-110,90.5,.15,27);fence(-70,90.5,.15,27);     // West / Ost
  sign(world,'🎾 TENNISPLATZ · E = GEGEN DEN TENNIS-BOT',19,2,cx,4.1,104.4,0,'#14532d','#ffffff');
  // Schiedsrichter-Stuhl, Baenke, Flutlicht, Ballkorb
  const chair=new THREE.Group();chair.position.set(cx,0,101.8);world.add(chair);
  [[-.7,-.7],[.7,-.7],[-.7,.7],[.7,.7]].forEach(p=>cyl(chair,.07,.07,3.4,MAT.dark,p[0],1.7,p[1],8));
  box(chair,1.7,.18,1.7,MAT.wood,0,3.45,0);box(chair,1.7,1.2,.16,MAT.wood,0,4.1,.8);
  cone(chair,1.7,.7,M(0x16a34a),0,5.3,0,4).rotation.y=Math.PI/4;
  collide(cx,101.8,2,2);
  bench(-100,102.5,Math.PI);bench(-80,102.5,Math.PI);
  [[-108,79],[-72,79],[-108,102],[-72,102]].forEach(p=>{
    cyl(world,.12,.16,8,MAT.dark,p[0],4,p[1],8);
    box(world,1.8,.7,.35,MAT.warmWindow,p[0],8.2,p[1]);collide(p[0],p[1],.6,.6);});
  cyl(world,.55,.42,.8,M(0x2563eb),-104,.4,101,14);
  for(let i=0;i<6;i++)sph(world,.24,M(0xc6e83c,{roughness:.6}),
    -104+rand(-.3,.3),.88,101+rand(-.3,.3));
  tree(-113,109,1.2);tree(-67,109,1.2);tree(-113,71,1.1);tree(-67,71,1.1);
  /* Gegnerin Tennis-Bot (Ostseite) mit Schlaeger + Namensschild */
  const bot=makePerson({shirt:0xec4899,pants:0xffffff,hair:0x3b2314,
    cap:0xec4899,longHair:true,scale:1.02});
  bot.position.set(-76,0,cz);bot.rotation.y=-Math.PI/2;
  sign(bot,'🎾 TENNIS-BOT',3.1,.65,0,2.85,0,0,'#14532d','#ffffff');
  const tr=makeRacket(0xec4899);tr.position.set(.68,1.05,.3);tr.rotation.z=-.5;
  bot.add(tr);tn.bot=bot;tn.botRacket=tr;
  // Fans hinter dem Suedzaun
  [['Fan',0xf59e0b,-98],['Fan',0x2563eb,-90],['Fan',0x16a34a,-82]].forEach((d,i)=>{
    const fan=makePerson({shirt:d[1],pants:0x334155,hair:0x111827,cap:d[1],scale:.95});
    fan.position.set(d[2],0,106.5);fan.rotation.y=Math.PI;
    tn.fans.push({mesh:fan,phase:i*2.1});
  });
  // Tennisball
  const ball=new THREE.Group();
  sph(ball,.27,M(0xc6e83c,{roughness:.55}),0,0,0);
  const seam=new THREE.Mesh(new THREE.TorusGeometry(.27,.022,6,22),MAT.white);
  seam.rotation.x=Math.PI/2.4;ball.add(seam);
  ball.position.set(-75.2,.5,cz);world.add(ball);tn.ball=ball;
})();
function tnMessage(){
  return '🎾 TENNIS Du '+tn.score+' : '+tn.opp+' Tennis-Bot · Erster mit 5 Punkten gewinnt!';
}
window.__vrNearTennis=function(){
  if(state.mode!=='walk'||window.__vrPrisoner)return false;
  const p=state.pos;
  return (p.x>-109&&p.x<-71&&p.z>78&&p.z<103.5)||
    Math.hypot(p.x-TN_COURT.cx,p.z-104)<7;
};
function tnServe(){
  tn.state='toPlayer';tn.ballT=0;
  tn.ballFrom=new THREE.Vector3(tn.bot.position.x-.7,1.5,tn.bot.position.z);
  tn.ballTo=new THREE.Vector3(rand(-104,-94),.35,rand(84.5,95.5));
  tn.ballDur=clamp(tn.ballFrom.distanceTo(tn.ballTo)/(16.5+tn.rally*.6),1.0,1.55);
}
function tnPoint(playerWon){
  if(playerWon){
    tn.score++;save.stats.tennis=(save.stats.tennis||0)+1;
    save.money+=10;saveGame();updateMoneyUI();
    message('🎉 PUNKT FÜR DICH! +10 € · '+tnMessage());
  }else{
    tn.opp++;message('😅 Punkt für Tennis-Bot. Lauf zum Ball und schlag mit E! · '+tnMessage());
  }
  tn.rally=0;
  if(tn.score>=5||tn.opp>=5){tn.state='end';tn.timer=1.8;}
  else{tn.state='serveWait';tn.timer=1.5;}
}
window.__vrStartTennis=function(){
  if(state.mode!=='walk')return false;
  if(window.__vrPrisoner){message('🔒 Tennis geht erst nach dem Ausbruch!');return true;}
  tn.active=true;tn.score=0;tn.opp=0;tn.rally=0;
  tn.state='serveWait';tn.timer=1.6;tn.swing=0;
  state.mode='tennis';state.vehicle=null;state.cameraMode=0;
  state.pos.set(-103,0,TN_COURT.cz);state.heading=Math.PI/2;state.yaw=0;state.velY=0;
  player.visible=true;player.rotation.set(0,Math.PI/2,0);
  playerRacket.visible=true;
  tn.bot.position.set(-76,0,TN_COURT.cz);tn.bot.rotation.y=-Math.PI/2;
  updateModeLabel();
  message('🎾 TENNIS gegen TENNIS-BOT! WASD laufen, E/Leertaste schlagen, wenn der Ball nah ist. Erster mit 5 Punkten gewinnt (+100 €). X = aufhören.');
  return true;
};
window.__vrTennisHit=function(){
  if(state.mode!=='tennis'||!tn.active)return;
  tn.swing=.35;
  if(tn.state!=='toPlayer'){
    message('🎾 Warte, bis Tennis-Bot den Ball zu dir schlägt … '+tnMessage());return;
  }
  const d=Math.hypot(tn.ball.position.x-state.pos.x,tn.ball.position.z-state.pos.z);
  if(d>4.4||tn.ballT<.25){
    message('🎾 Ball zu weit weg! Lauf hin (WASD, Shift = schnell), dann E drücken!');
    return;
  }
  const quality=clamp(1-d/4.4,0,1);
  tn.rally++;
  tn.state='toBot';tn.ballT=0;
  tn.ballFrom=tn.ball.position.clone();
  const corner=tn.bot.position.z<TN_COURT.cz?rand(93,96):rand(84,87);
  tn.ballTo=new THREE.Vector3(rand(-84,-75.5),.35,
    quality>.55?corner:rand(85,95));
  tn.ballDur=clamp(tn.ballFrom.distanceTo(tn.ballTo)/(20+quality*9),.7,1.25);
  message(quality>.7?'💥 Starker Schlag in die Ecke!':'🎾 Gut getroffen! Ballwechsel '+tn.rally+' …');
};
window.__vrExitTennis=function(){
  const won=tn.score>tn.opp;
  if(tn.active&&tn.score>=5){
    save.money+=100;save.stats.tennisWins=(save.stats.tennisWins||0)+1;
    saveGame();updateMoneyUI();
  }
  tn.active=false;tn.state='idle';state.mode='walk';
  playerRacket.visible=false;
  state.pos.set(TN_COURT.cx,0,102);state.heading=Math.PI;
  player.rotation.set(0,Math.PI,0);
  if(player.userData.arms)player.userData.arms.forEach(a=>a.rotation.x=0);
  if(player.userData.legs)player.userData.legs.forEach(l=>l.rotation.x=0);
  tn.bot.position.set(-76,0,TN_COURT.cz);tn.bot.rotation.y=-Math.PI/2;
  message('🎾 Tennis vorbei: Du '+tn.score+' : '+tn.opp+' Tennis-Bot'+
    (tn.score>=5?' – GEWONNEN gegen Tennis-Bot! +100 € 🏆':
     won?' – Du führst! Nochmal mit E am Platz.':
     ' – Tennis-Bot gewinnt. Nochmal mit E versuchen!'));
  updateModeLabel();
};
window.__vrUpdateTennis=function(dt){
  // Fans winken immer
  tn.fans.forEach(f=>{
    f.mesh.position.y=Math.abs(Math.sin(elapsed*3+f.phase))*.14;
    if(f.mesh.userData.arms)f.mesh.userData.arms.forEach((a,k)=>
      a.rotation.x=-2.4+Math.sin(elapsed*5+f.phase+k*2)*.5);
  });
  if(!tn.active){
    // Tennis-Bot prellt den Ball und wartet auf ein Spiel
    tn.bot.position.set(-76,0,TN_COURT.cz+Math.sin(elapsed*.7)*2.5);
    tn.bot.rotation.y=-Math.PI/2;
    if(tn.bot.userData.arms)tn.bot.userData.arms[1].rotation.x=
      -.8+Math.sin(elapsed*5.5)*.35;
    tn.ball.position.set(tn.bot.position.x-.75,
      .3+Math.abs(Math.sin(elapsed*5.5))*.85,tn.bot.position.z);
    tn.ball.rotation.x+=dt*5;
    return 0;
  }
  // Spieler in seiner Haelfte bewegen (WASD, Shift schnell), Blick zum Netz
  const f=(keys.KeyW?1:0)-(keys.KeyS?1:0),s=(keys.KeyD?1:0)-(keys.KeyA?1:0);
  const speed=(keys.ShiftLeft||keys.ShiftRight)?9:6;
  if(f||s){
    const len=Math.hypot(f,s);
    state.pos.x=clamp(state.pos.x+s/len*speed*dt,-107,-91.4);
    state.pos.z=clamp(state.pos.z-f/len*speed*dt,81,99);
    state.walkPhase+=dt*12;
  }
  state.pos.y=0;state.heading=Math.PI/2;
  player.position.copy(state.pos);player.rotation.y=Math.PI/2;
  const swingLeg=(f||s)?Math.sin(state.walkPhase)*.65:0;
  if(player.userData.legs){
    player.userData.legs[0].rotation.x=swingLeg;
    player.userData.legs[1].rotation.x=-swingLeg;
  }
  if(tn.swing>0)tn.swing-=dt;
  if(player.userData.arms)
    player.userData.arms[1].rotation.x=tn.swing>0?-2.2+tn.swing*4:-.65;
  playerRacket.rotation.z=tn.swing>0?-1.7+tn.swing*3.4:-.5;
  // Tennis-Bot: zum Ball laufen (beim Rueckschlag) oder zur Mitte zurueck
  if(tn.state==='toBot'&&tn.ballTo){
    moveToward(tn.bot,tn.ballTo.x,tn.ballTo.z,
      Math.min(8.2,5.7+tn.rally*.3),dt);
  }else if(tn.state==='serveWait'||tn.state==='end'){
    moveToward(tn.bot,-76,TN_COURT.cz,4.5,dt);
  }
  tn.bot.rotation.y=-Math.PI/2;
  if(tn.bot.userData.arms)
    tn.bot.userData.arms[1].rotation.x=
      (tn.state==='serveWait'&&tn.timer<.45)?-2.3:-.65;
  // Ball-Zustaende
  if(tn.state==='serveWait'||tn.state==='end'){
    tn.ball.position.set(tn.bot.position.x-.75,
      .3+Math.abs(Math.sin(elapsed*6))*.8,tn.bot.position.z);
    tn.timer-=dt;
    if(tn.timer<=0){
      if(tn.state==='end')window.__vrExitTennis();
      else tnServe();
    }
  }else if(tn.state==='toPlayer'||tn.state==='toBot'){
    tn.ballT+=dt/tn.ballDur;
    const t=Math.min(1,tn.ballT);
    tn.ball.position.lerpVectors(tn.ballFrom,tn.ballTo,t);
    tn.ball.position.y+=Math.sin(t*Math.PI)*1.7;
    tn.ball.rotation.x+=dt*10;
    if(t>=1){
      if(tn.state==='toPlayer'){
        tnPoint(false); // Ball nicht getroffen
      }else{
        const d=Math.hypot(tn.bot.position.x-tn.ballTo.x,
          tn.bot.position.z-tn.ballTo.z);
        if(d<2.5){
          tn.rally++;
          message('🎾 Tennis-Bot schlägt zurück! Lauf zum Ball + E! · '+tnMessage());
          tnServe();
        }else tnPoint(true);
      }
    }
  }
  return (f||s)?speed*3.6:0;
};
window.__vrTennisPrompt=function(){
  if(state.mode!=='tennis')return '';
  const hint=tn.state==='toPlayer'?'🏃 Ball kommt! Lauf hin + E schlagen!':
    tn.state==='toBot'?'👀 Tennis-Bot läuft zum Ball …':
    tn.state==='serveWait'?'🎾 Tennis-Bot schlägt gleich auf …':'';
  return '🎾 Du '+tn.score+':'+tn.opp+' Tennis-Bot · WASD laufen · E/Leertaste schlagen · X aufhören · '+hint;
};


function inCell(p){
  p=p||state.pos;
  return p.x>PRISON.cell.x1&&p.x<PRISON.cell.x2&&p.z>PRISON.cell.z1&&p.z<PRISON.cell.z2;
}
function inPrison(p){
  p=p||state.pos;
  return p.x>PRISON.x1&&p.x<PRISON.x2&&p.z>PRISON.z1&&p.z<PRISON.z2;
}
/* Hofgang ist erlaubt: Essen/Basketball/Hofgang ohne Schlüssel darf der
   Wächter NIE verfolgen. Gejagt wird nur bei Ausbruch (Schlüssel geklaut). */
function yardAllowed(){
  return !!(!prison.hasKey&&(prison.yardTime||prison.eating>0||state.mode==='basketball'));
}
window.__vrYardAllowed=yardAllowed;
function angleLerp(a,b,t){
  let d=((b-a+Math.PI*3)%(Math.PI*2))-Math.PI;
  return a+d*Math.min(1,t);
}
function moveToward(obj,tx,tz,speed,dt){
  const dx=tx-obj.position.x,dz=tz-obj.position.z,dist=Math.hypot(dx,dz);
  if(dist<.35)return true;
  const step=Math.min(dist,speed*dt);
  obj.position.x+=dx/dist*step;obj.position.z+=dz/dist*step;
  obj.rotation.y=angleLerp(obj.rotation.y,Math.atan2(dx,dz),dt*7);
  const swing=Math.sin(elapsed*10)*.55;
  if(obj.userData.legs){obj.userData.legs[0].rotation.x=swing;obj.userData.legs[1].rotation.x=-swing;}
  return dist-step<.35;
}
function sitInCar(car,localX,localZ,person,isPlayer){
  const sin=Math.sin(car.userData.heading),cos=Math.cos(car.userData.heading);
  const wx=car.position.x+localX*cos+localZ*sin;
  const wz=car.position.z-localX*sin+localZ*cos;
  const target=isPlayer?state.pos:person.position;
  target.set(wx,.52,wz);
  const mesh=isPlayer?player:person;
  mesh.visible=true;mesh.position.copy(target);
  mesh.rotation.set(0,car.userData.heading,0);
  if(mesh.userData.legs)mesh.userData.legs.forEach(l=>l.rotation.x=-1.35);
}

/* --- Verhaftung starten (von busted() aufgerufen) --- */
window.__vrStartArrest=function(stars,fine){
  // Transport-Auto: nächstes aktives Polizeiauto
  let car=null,bd=1e9;
  policeCars.forEach(pc=>{if(pc.userData.active){
    const d=pc.position.distanceTo(state.pos);if(d<bd){bd=d;car=pc;}}});
  if(!car)car=policeCars[0];
  prison.car=car;prison.phase='cuffing';prison.timer=2.6;prison.prisoner=true;
  prison.escapeAttempts=0;prison.highSecurity=false;
  prison.lying=false;window.__vrLying=false;
  if(typeof swimZone!=='undefined')swimZone=null;
  if(familyFollow)window.__vrFamilyFollow();
  // Sterne weg, nur Transport-Auto bleibt, Sirene läuft weiter
  wanted.stars=0;wanted.escape=0;wanted.bust=0;wanted.chaseTime=0;updateWantedUI();
  policeCars.forEach(pc=>{
    const on=pc===car;pc.userData.active=on;pc.visible=on;
    if(!on)pc.position.set(-320,0,-320);
  });
  cars.forEach(c=>{if(c.userData.stolen)c.userData.stolen=false;});
  // Auto neben Spieler parken, Polizist steigt aus
  const px=state.pos.x,pz=state.pos.z;
  car.position.set(px+5.5,0,pz+2);car.userData.heading=-Math.PI/2;
  car.rotation.set(0,car.userData.heading,0);car.userData.speed=0;
  if(state.vehicle)state.vehicle.userData.speed=0;
  state.mode='arrest';state.vehicle=car;state.cameraMode=0;state.velY=0;
  state.pos.set(px,0,pz);player.visible=true;player.rotation.set(0,state.heading,0);
  player.userData.legs.forEach(l=>l.rotation.x=0);
  setHandcuffs(true);setHasKey(false);
  officer.visible=true;
  officer.position.set(px+1.6,0,pz+.6);
  officer.rotation.y=Math.atan2(px-officer.position.x,pz-officer.position.z);
  sirenStart();updateModeLabel();updatePrisonUI();
  message('🚔 VERHAFTET! ('+'⭐'.repeat(stars)+') Geldstrafe '+fine+' €. Der Polizist legt dir Handschellen an … 🔒');
};

/* --- In Zelle bringen / erwischt / ausgebrochen --- */
function enterCell(){
  prison.phase='cell';prison.prisoner=true;
  prison.escapeAttempts=0;prison.highSecurity=false; // neuer Besuch: Zaehler neu
  prison.escapeLock=600;prison.yardTime=false;prison.eating=0; // 10 Min kein Ausbruch
  state.mode='walk';state.vehicle=null;player.visible=true;
  state.pos.set(-244,0,-74.5);state.heading=Math.PI;state.yaw=0;state.velY=0;
  player.rotation.set(0,Math.PI,0);player.userData.legs.forEach(l=>l.rotation.x=0);
  setPrisonDoor(prisonDoors.cell,false,true);
  setPrisonDoor(prisonDoors.corridor,false,true);
  setPrisonDoor(prisonDoors.gate,false,true);
  officer.visible=false;
  guard.position.set(-224,0,-66);prison.guardDir=-1;prison.guardPause=0;prison.guardAlert=false;
  updateModeLabel();updatePrisonUI();
  message('🔒 ZELLE 2 – LEBENSLANG! 10 Minuten kannst du NICHT ausbrechen (Countdown oben). Am Gitter E = Hofgang: 🍽️ essen + 🏀 Basketball. Ausbruch-Versuche: 0/10 – nach mehr als 10 gescheiterten Versuchen gibt es Hochsicherheit + Geldstrafe + 20 Min kein Ausbruch!');updatePrisonUI();
}
function caughtByGuard(){
  prison.phase='cell';setHasKey(false);prison.lying=false;window.__vrLying=false;
  // Schwere, gewaltfreie Strafe erst nach MEHR als 10 Versuchen in diesem Besuch
  const severe=prison.escapeAttempts>10;
  let fine=0;
  if(severe){
    prison.highSecurity=true;
    fine=Math.min(1000,Math.max(0,save.money));save.money-=fine;
    save.stats.highSecurity=(save.stats.highSecurity||0)+1;
    saveGame();updateMoneyUI();
  }
  prison.escapeLock=severe?1200:600; // Hochsicherheit: 20 statt 10 Min kein Ausbruch
  prison.yardTime=false;prison.eating=0;
  setPrisonDoor(prisonDoors.yard,false,true);
  player.rotation.set(0,Math.PI,0);
  state.pos.set(-244,0,-74.5);state.heading=Math.PI;state.velY=0;
  setPrisonDoor(prisonDoors.cell,false,true);
  setPrisonDoor(prisonDoors.corridor,false,true);
  setPrisonDoor(prisonDoors.gate,false,true);
  guard.position.set(-224,0,-66);prison.guardDir=-1;prison.guardPause=2;prison.guardAlert=false;
  prison.caughtCooldown=4;updatePrisonUI();
  message(severe
    ?'🚨 HOCHSICHERHEIT! Das war Ausbruch-Versuch '+prison.escapeAttempts+' (mehr als 10 in diesem Besuch)! Schwere Strafe ohne Gewalt: Hochsicherheits-Zelle mit Extra-Gitter und Fußfessel, '+fine+' € Geldstrafe und 20 Minuten kein Ausbruch. Hofgang (E am Gitter): essen + Basketball bleibt erlaubt, der Wächter verfolgt dich dabei nicht.'
    :'👮 ERWISCHT! Zurück in Zelle 2 – wieder 10 Minuten kein Ausbruch. Ausbruch-Versuche: '+prison.escapeAttempts+'/10.'+
      (prison.escapeAttempts>=10?' ⚠️ Nächster gescheiterter Versuch = HOCHSICHERHEIT + 1000 € Strafe + 20 Min kein Ausbruch!':'')+
      ' Hofgang (E am Gitter): essen + Basketball, danach Schlüssel-Chance!');updatePrisonUI();
}
function escapePrison(){
  prison.phase='none';prison.prisoner=false;setHandcuffs(false);setHasKey(false);
  prison.escapeLock=0;prison.yardTime=false;prison.eating=0;
  prison.escapeAttempts=0;prison.highSecurity=false;
  prison.lying=false;window.__vrLying=false;
  save.stats.prison=(save.stats.prison||0)+1;saveGame();
  updateModeLabel();updatePrisonUI();
  message('🎉 AUSGEBROCHEN! Du bist frei! Handschellen ab, lebenslang vorbei – aber klau kein Auto mehr, sonst geht es zurück! 😄');
}

/* --- Interaktionen im Gefängnis (E) --- */
function nearPoint(x,z,d){return Math.hypot(state.pos.x-x,state.pos.z-z)<d;}
function prisonEat(seatX,seatZ,heading,where){
  if(!prison.hasKey)prison.guardAlert=false; // Essen = Hofgang, keine Jagd
  prison.eating=6;prison.eatSeat=[seatX,seatZ,heading];
  state.pos.set(seatX,.32,seatZ);player.position.copy(state.pos);
  player.rotation.set(0,heading,0);
  if(player.userData.legs)player.userData.legs.forEach(l=>l.rotation.x=-1.35);
  if(player.userData.arms)player.userData.arms.forEach(a=>a.rotation.x=-.9);
  save.stats.prisonFood=(save.stats.prisonFood||0)+1;saveGame();
  message('🍽️ '+where+': Du sitzt mit Tablett bei den Inhaftierten – Suppe, Nudeln und ein Apfel. Ben sagt: „Guten Appetit!“ E = früher aufstehen.');
  return true;
}
window.__vrPrisonInteract=function(){
  if(state.mode!=='walk')return false;
  if(prison.eating>0){prison.eating=0;
    if(player.userData.legs)player.userData.legs.forEach(l=>l.rotation.x=0);
    if(player.userData.arms)player.userData.arms.forEach(a=>a.rotation.x=prison.handcuffs?-.85:0);
    state.pos.y=0;message('🍽️ Satt! Weiter geht es im Hof.');return true;}
  // Basketball im großen Hof
  if(inPrison()&&nearPoint(PRISON_SPOTS.basketball.x,PRISON_SPOTS.basketball.z,7))
    return window.__vrStartBasketball();
  // Schlüssel NUR in der Zelle am Gitter klauen – niemals beim Hofgang.
  // (Sonst klaut ein E zum Essen/Basketball in Wächter-Nähe versehentlich
  // den Schlüssel und der Wächter jagt Vincent beim Hofgang.)
  if(prison.prisoner&&!prison.hasKey&&!prison.yardTime&&prison.escapeLock<=0&&
     inCell()&&state.pos.z>-73.8&&
     Math.hypot(guard.position.x-state.pos.x,guard.position.z-state.pos.z)<6.8){
    setHasKey(true);
    message('🔑 SCHLÜSSEL GEKLAUT! Ausbruch-Versuch '+prison.escapeAttempts+'/10. Jetzt leise: Zellentür, Korridortür und Gefängnis-Tor mit E aufschließen. Nicht vom Wächter erwischen lassen!'+(prison.escapeAttempts>10?' ⚠️ Wenn erwischt: HOCHSICHERHEIT + 1000 € Strafe + 20 Min kein Ausbruch!':''));
    updatePrisonUI();return true;
  }
  // Hofgang: aus der Zelle raus (essen/Basketball), Ausbruch bleibt gesperrt
  if(prison.prisoner&&!prison.hasKey&&inCell()&&nearPoint(PRISON.cell.doorX,PRISON.cell.doorZ,4.2)){
    prison.yardTime=true;prison.guardAlert=false; // Hofgang erlaubt: keine Jagd
    updatePrisonUI(); // Hochsicherheits-Gitter oeffnet fuer Hofgang
    setPrisonDoor(prisonDoors.cell,true,true);
    setPrisonDoor(prisonDoors.corridor,true,true);
    setPrisonDoor(prisonDoors.yard,true,true);
    const mm=Math.floor(prison.escapeLock/60),ss=String(Math.floor(prison.escapeLock%60)).padStart(2,'0');
    message(prison.escapeLock>0
      ?'🏀 HOFGANG!'+(prison.highSecurity?' Trotz Hochsicherheit:':'')+' Der Wächter schließt auf und verfolgt dich NICHT. Essen in der Kantine/im Hof (E) und Basketball im großen Hof (E am Platz). Ausbruch erst in '+mm+':'+ss+'! Versuche: '+prison.escapeAttempts+'/10'
      :'🏀 HOFGANG! Der Wächter verfolgt dich NICHT. Essen (E) und Basketball (E am Platz) – oder zurück in die Zelle für die Schlüssel-Chance!');
    return true;
  }
  // Zurück in die Zelle (Hofgang vorbei)
  if(prison.prisoner&&prison.yardTime&&!prison.hasKey&&
     nearPoint(PRISON.corridorDoor.x,PRISON.corridorDoor.z,4.2)&&state.pos.z>-64){
    prison.yardTime=false;
    state.pos.set(-244,0,-74.5);state.heading=Math.PI;player.rotation.set(0,Math.PI,0);
    setPrisonDoor(prisonDoors.cell,false,true);
    setPrisonDoor(prisonDoors.corridor,false,true);
    setPrisonDoor(prisonDoors.yard,false,true);
    message(prison.escapeLock>0?'🔒 Zurück in Zelle 2. Ausbruch-Sperre läuft noch … E am Gitter = wieder Hofgang.'
      :'🔒 Zurück in Zelle 2. Jetzt am Gitter auf den Wächter mit Schlüssel warten!');
    updatePrisonUI();
    updatePrisonUI();return true;
  }
  // Bett in der eigenen Zelle
  if(prison.prisoner&&inCell()&&nearPoint(PRISON.cell.bedX,PRISON.cell.bedZ,3)){
    if(prison.lying){
      prison.lying=false;window.__vrLying=false;
      state.pos.set(-245.6,0,-74.5);player.rotation.set(0,Math.PI,0);
      message('🛏️ Aufgestanden. Zeit für den Ausbruch!');
    }else{
      prison.lying=true;window.__vrLying=true;
      state.pos.set(PRISON.cell.bedX,.78,PRISON.cell.bedZ);
      player.position.copy(state.pos);player.rotation.set(-Math.PI/2,0,0);
      message('🛏️ Du liegst im Zellenbett. Decke drüber … E = wieder aufstehen.');
    }
    return true;
  }
  // Kantine / Duschen / Besuch (E) – auch als Gefangener im Hof
  if(nearPoint(PRISON_SPOTS.kantine.x,PRISON_SPOTS.kantine.z,4.2))
    return prisonEat(-256,-47.3,Math.PI,'KANTINE');
  if(nearPoint(PRISON_SPOTS.hofEssen.x,PRISON_SPOTS.hofEssen.z,17))
    return prisonEat(-250,-22.8,Math.PI,'ESSEN IM HOF');
  if(nearPoint(PRISON_SPOTS.duschen.x,PRISON_SPOTS.duschen.z,4.6)){
    save.stats.prisonShower=(save.stats.prisonShower||0)+1;saveGame();
    message('🚿 DUSCHEN: Warmes Wasser, Dampf und Handtuch. Jetzt bist du wieder sauber! 🧼');
    return true;
  }
  if(nearPoint(PRISON_SPOTS.besuch.x,PRISON_SPOTS.besuch.z,4.2)){
    save.stats.prisonVisit=(save.stats.prisonVisit||0)+1;saveGame();
    message('👨‍👩‍👧 BESUCH: Durchs Glas und mit Telefon sprichst du mit Mama, Papa, Schwester und Oma. „Wir vermissen dich! ❤️ Brich bald aus!“');
    return true;
  }
  if(!prison.prisoner)return false;
  // Schlüssel vom Wächter nehmen (nur durchs Zellengitter, nicht im Hofgang)
  if(!prison.hasKey&&!prison.yardTime&&inCell()&&prison.escapeLock>0&&
     Math.hypot(guard.position.x-state.pos.x,guard.position.z-state.pos.z)<7){
    const mm=Math.floor(prison.escapeLock/60),ss=String(Math.floor(prison.escapeLock%60)).padStart(2,'0');
    message('🔒 Noch kein Ausbruch! Erst in '+mm+':'+ss+' darfst du den Schlüssel nehmen. Bis dahin: Hofgang, essen 🍽️ und Basketball 🏀!');
    return true;
  }
  if(!prison.hasKey&&!prison.yardTime&&prison.escapeLock<=0&&
     inCell()&&state.pos.z>-73.8&&
     Math.hypot(guard.position.x-state.pos.x,guard.position.z-state.pos.z)<6.8){
    setHasKey(true);
    message('🔑 SCHLÜSSEL GENOMMEN! Ausbruch-Versuch '+prison.escapeAttempts+'/10. Der Wächter hat nichts gemerkt. Jetzt mit E die Zellentür aufschließen – und leise raus, er darf dich nicht sehen!'+(prison.escapeAttempts>10?' ⚠️ Wenn erwischt: HOCHSICHERHEIT + 1000 € Strafe + 20 Min kein Ausbruch!':''));
    return true;
  }
  // Türen aufschließen / öffnen
  const doorsToTry=[['cell','Zellentür'],['corridor','Korridortür'],['yard','Hof-Tor'],['gate','Gefängnis-Tor']]
    .sort((a,b)=>Math.hypot(state.pos.x-prisonDoors[a[0]].x,state.pos.z-prisonDoors[a[0]].z)-
                  Math.hypot(state.pos.x-prisonDoors[b[0]].x,state.pos.z-prisonDoors[b[0]].z));
  for(const [key,label] of doorsToTry){
    const d=prisonDoors[key];
    if(nearPoint(d.x,d.z,key==='gate'?5:4.4)){
      if(d.open){setPrisonDoor(d,false,d.locked);message('🚪 '+label+' zu.');return true;}
      if(prison.hasKey){
        setPrisonDoor(d,true,false);
        message(key==='gate'?'🔓 TOR OFFEN! Lauf raus in die Freiheit! 🏃':
          '🔓 '+label+' aufgeschlossen! '+(key==='cell'?'Leise in den Korridor – der Wächter darf dich nicht erwischen!':'Weiter zum Tor!'));
      }else{
        message('🔒 '+label+' ist abgeschlossen. Du brauchst den Wächter-Schlüssel! Stell dich ans Gitter, wenn der Wächter vorbeikommt, und drücke E.');
      }
      return true;
    }
  }
  return false;
};
window.__vrPrisonPrompt=function(){
  if(state.mode!=='walk')return '';
  if(prison.eating>0)return '🍽️ Du isst mit den Inhaftierten … E = aufstehen';
  if(inPrison()){
    if(nearPoint(PRISON_SPOTS.basketball.x,PRISON_SPOTS.basketball.z,7))
      return 'E – 🏀 Basketball mit den Inhaftierten spielen';
    if(nearPoint(PRISON_SPOTS.hofEssen.x,PRISON_SPOTS.hofEssen.z,17))
      return 'E – 🍽️ Im Hof essen (hinsetzen)';
    if(nearPoint(PRISON_SPOTS.kantine.x,PRISON_SPOTS.kantine.z,4.2))return 'E – 🍽️ In der Kantine essen (hinsetzen)';
    if(nearPoint(PRISON_SPOTS.duschen.x,PRISON_SPOTS.duschen.z,4.6))return 'E – 🚿 Duschen gehen';
    if(nearPoint(PRISON_SPOTS.besuch.x,PRISON_SPOTS.besuch.z,4.2))return 'E – 👨‍👩‍👧 Besuch: durchs Glas reden';
  }
  if(!prison.prisoner)return '';
  if(prison.lying)return 'E – 🛏️ Aus dem Bett aufstehen';
  if(inCell()&&nearPoint(PRISON.cell.bedX,PRISON.cell.bedZ,3)&&
     !(nearPoint(PRISON.cell.doorX,PRISON.cell.doorZ,3.6)))
    return 'E – 🛏️ Ins Zellenbett legen';
  if(prison.yardTime&&nearPoint(PRISON.corridorDoor.x,PRISON.corridorDoor.z,4.2)&&state.pos.z>-64)
    return 'E – 🔒 Zurück in die Zelle';
  if(!prison.hasKey&&inCell()&&nearPoint(PRISON.cell.doorX,PRISON.cell.doorZ,4.2)){
    if(prison.escapeLock>0){
      const mm=Math.floor(prison.escapeLock/60),ss=String(Math.floor(prison.escapeLock%60)).padStart(2,'0');
      return 'E – 🏀 Hofgang: essen + Basketball · Ausbruch erst in '+mm+':'+ss;
    }
    const gd0=Math.hypot(guard.position.x-PRISON.cell.doorX,guard.position.z+66);
    if(gd0<4.4)return 'E – 🔑 JETZT! Wächter-Schlüssel leise nehmen!';
    return 'E – 🏀 Hofgang (essen/Basketball) · oder am Gitter auf Wächter-Schlüssel warten';
  }
  if(!prison.hasKey&&inCell()){
    const gd=Math.hypot(guard.position.x-PRISON.cell.doorX,guard.position.z+66);
    if(state.pos.z<=-73.8)return '🔒 LEBENSLANG · Stell dich ans Gitter (nach vorne), der Wächter kommt mit dem Schlüssel vorbei!';
    if(gd<4.4)return 'E – 🔑 JETZT! Wächter-Schlüssel leise nehmen!';
    if(gd<11)return '👮 Der Wächter kommt … gleich am Gitter E drücken für den Schlüssel!';
    return '🔒 LEBENSLANG · Warte am Gitter auf den Wächter mit dem Schlüssel …';
  }
  if(prison.hasKey){
    if(inCell())return 'E – 🔓 Zellentür aufschließen (Schlüssel hast du!) · Tipp: Warte, bis der Wächter weit weg ist!';
    if(nearPoint(PRISON.corridorDoor.x,PRISON.corridorDoor.z,4)&&!prisonDoors.corridor.open)
      return 'E – 🔓 Korridortür aufschließen';
    if(nearPoint(PRISON.gateX,PRISON.gateZ,3.8)&&!prisonDoors.gate.open)
      return 'E – 🔓 Gefängnis-Tor aufschließen und raus!';
    return '🔑 Schlüssel hast du! Zum Tor im Osten – aber der Wächter darf dich nicht erwischen!';
  }
  return '🔒 Gefängnis · E = benutzen';
};

/* --- Gefängnis-Update: Verhaftungsfahrt, Wächter, Ausbruch --- */
window.__vrUpdatePrison=function(dt){
  if(prison.prisoner&&prison.phase==='cell'&&prison.escapeLock>0){
    prison.escapeLock=Math.max(0,prison.escapeLock-dt);
    if(prison.escapeLock===0){
      message(prison.yardTime
        ?'🔑 Die Sperre ist um! Geh zurück in die Zelle (E an der Korridortür) und nimm am Gitter den Wächter-Schlüssel mit E! Versuche: '+prison.escapeAttempts+'/10'
        :'🔑 Die Sperre ist um! Jetzt darfst du ausbrechen: Am Gitter auf den Wächter warten und mit E den Schlüssel nehmen! Versuche: '+prison.escapeAttempts+'/10');
    }
    updatePrisonUI();
  }
  if(prison.eating>0){
    prison.eating-=dt;
    if(prison.eatSeat){state.pos.set(prison.eatSeat[0],.32,prison.eatSeat[1]);
      player.position.copy(state.pos);player.rotation.y=prison.eatSeat[2];}
    if(player.userData.arms)player.userData.arms[1].rotation.x=-.9+Math.sin(elapsed*4)*.35;
    if(prison.eating<=0){
      if(player.userData.legs)player.userData.legs.forEach(l=>l.rotation.x=0);
      if(player.userData.arms)player.userData.arms.forEach(a=>a.rotation.x=prison.handcuffs?-.85:0);
      state.pos.y=0;message('🍽️ Satt und zufrieden! Weiter: 🏀 Basketball im großen Hof oder 🚿 Duschen.');
    }
  }
  if(window.__vrUpdateBasketball&&state.mode!=='basketball')window.__vrUpdateBasketball(dt);
  // Realismus-Animationen: Kameras, Suchscheinwerfer, Wachen, Dampf
  prisonReal.cameras.forEach(c=>{
    c.head.rotation.y=Math.sin(elapsed*.55+c.phase)*.75;
    c.head.rotation.x=Math.sin(elapsed*.8+c.phase)*.08;
  });
  prisonReal.leds.forEach((led,i)=>{led.visible=Math.floor(elapsed*2+i)%2===0;});
  prisonReal.searchlights.forEach(s=>{
    s.pivot.rotation.y=Math.sin(elapsed*.35+s.phase)*1.15;
    if(s.guard)s.guard.rotation.y=s.pivot.rotation.y;
  });
  prisonReal.guards.forEach(g=>{
    if(!g.route)return;
    // Hofgang/Essen/Basketball erlaubt: Hof-, Kantinen- und Basketball-Wachen
    // bleiben stehen und schauen nur zu – sie laufen Vincent nicht hinterher.
    if(yardAllowed()){g.mesh.userData.legs.forEach(l=>l.rotation.x=0);return;}
    if(g.pause>0){g.pause-=dt;g.mesh.userData.legs.forEach(l=>l.rotation.x=0);return;}
    const wp=g.route[g.wp];
    if(moveToward(g.mesh,wp[0],wp[1],g.speed,dt)){
      g.wp=(g.wp+1)%g.route.length;g.pause=1.1;
    }
  });
  prisonReal.prisoners.forEach((p,i)=>{
    p.mesh.position.y=p.baseY+Math.abs(Math.sin(elapsed*2.2+p.phase))*.05;
    if(p.mesh.userData.arms)p.mesh.userData.arms[1].rotation.x=Math.sin(elapsed*2.6+p.phase)*.45-.35;
  });
  prisonReal.steam.forEach(s=>{
    const t=(elapsed*.35+s.phase)%1;
    s.mesh.position.y=.65+t*2.5;
    s.mesh.position.x=s.x+Math.sin(elapsed+s.phase)*.18;
    s.mesh.scale.setScalar(.75+t*.9);
  });
  // Mitgefangene winken / schaukeln
  ['mate0','mate1'].forEach((k,i)=>{
    const m=prison[k];if(!m)return;
    m.rotation.y=Math.PI+Math.sin(elapsed*.8+i*2)*.4;
    if(m.userData.arms)m.userData.arms[1].rotation.x=Math.sin(elapsed*3+i)*.7-.6;
  });
  // Tür-Animationen
  Object.values(prisonDoors).forEach(d=>{
    const target=d.open?d.openAngle:d.closedAngle;
    d.pivot.rotation.y=lerp(d.pivot.rotation.y,target,Math.min(1,dt*5));
  });
  const car=prison.car;
  if(prison.phase==='cuffing'){
    prison.timer-=dt;
    officer.rotation.y=Math.atan2(state.pos.x-officer.position.x,state.pos.z-officer.position.z);
    if(prison.timer<1.4&&prison.timer+dt>=1.4)
      message('🔗 Handschellen sind dran! Jetzt auf die Rückbank vom Polizeiauto …');
    if(prison.timer<=0){prison.phase='toCar';prison.timer=0;
      message('🚔 Einsteigen! Du sitzt hinten, der Polizist fährt. C = Rückbank-Ansicht.');}
    return 0;
  }
  if(prison.phase==='toCar'){
    // Spieler + Polizist gehen zum Auto (Rückbank-Seite / Fahrertür)
    const sin=Math.sin(car.userData.heading),cos=Math.cos(car.userData.heading);
    const rearDoor={x:car.position.x+1.6*cos-1*sin,z:car.position.z-1.6*sin-1*cos};
    const frontDoor={x:car.position.x-1.6*cos+1*sin,z:car.position.z+1.6*sin+1*cos};
    const a=moveToward(player,rearDoor.x,rearDoor.z,3.4,dt);
    state.pos.copy(player.position);
    const b=moveToward(officer,frontDoor.x,frontDoor.z,3.8,dt);
    if(a&&b){
      prison.phase='drive';
      // Route über echte Straßen zum Gefängnis (Westen, Straße z=-60)
      const roadVals=[-120,-60,0,60,120];
      const nearRoad=v=>roadVals.reduce((a,b)=>Math.abs(b-v)<Math.abs(a-v)?b:a,0);
      let route;
      if(car.position.x>170)route=[[300,60],[120,60],[120,-60]];          // Flughafen
      else if(car.position.z>150)route=[[0,190],[0,120],[0,-60]];          // Seehafen
      else if(car.position.x<-150)route=[[-196,-60]];                       // schon nah dran
      else{
        const ix=nearRoad(clamp(car.position.x,-120,120));
        const iz=nearRoad(clamp(car.position.z,-120,120));
        route=Math.abs(car.position.x-ix)<Math.abs(car.position.z-iz)
          ?[[ix,car.position.z],[ix,-60]]
          :[[car.position.x,iz],[-120,iz],[-120,-60]];
      }
      prison.waypoints=route.concat([[-150,-60],[-196,-60]]);
      prison.wpI=0;
      message('🚨 Ab ins Gefängnis! Lebenslang wartet … oder brichst du aus? 🔑');
    }
    return 0;
  }
  if(prison.phase==='drive'){
    const wp=prison.waypoints[prison.wpI];
    const dx=wp[0]-car.position.x,dz=wp[1]-car.position.z,dist=Math.hypot(dx,dz);
    const targetHeading=Math.atan2(dx,dz);
    car.userData.heading=angleLerp(car.userData.heading,targetHeading,dt*2.4);
    const last=prison.wpI===prison.waypoints.length-1;
    const want=last?clamp(dist*1.1,3.5,20):23;
    car.userData.speed=lerp(car.userData.speed,want,dt*1.8);
    car.position.x+=Math.sin(car.userData.heading)*car.userData.speed*dt;
    car.position.z+=Math.cos(car.userData.heading)*car.userData.speed*dt;
    car.position.y=0;car.rotation.set(0,car.userData.heading,0);
    // kein collideMove: Transport fährt auf Straßen und darf nie festhängen
    car.userData.wheels.forEach(w=>w.rotation.x+=car.userData.speed*dt/.42);
    if(sirenOsc&&sirenGain){sirenTimer+=dt;
      sirenOsc.frequency.value=Math.floor(sirenTimer*1.7)%2?920:660;
      sirenGain.gain.value=.014;}
    // Spieler hinten rechts, Polizist vorne links (Fahrer)
    sitInCar(car,.42,-1.05,player,true);
    sitInCar(car,-.42,.1,officer,false);
    if(officer.userData.arms)officer.userData.arms.forEach(a=>a.rotation.x=-.95);
    if(dist<4){
      if(last){
        prison.phase='walkin';prison.wpI=0;car.userData.speed=0;
        car.position.set(-196,0,-60);car.userData.heading=-Math.PI/2;
        car.rotation.set(0,-Math.PI/2,0);sirenStop();
        state.pos.set(-197.5,0,-57.5);player.position.copy(state.pos);
        player.rotation.set(0,-Math.PI/2,0);
        player.userData.legs.forEach(l=>l.rotation.x=0);
        officer.position.set(-196.2,0,-62.2);
        officer.userData.legs.forEach(l=>l.rotation.x=0);
        prison.waypoints=[[-204,-60],[-214,-58.5],[-211,-59],[-211,-62],[-220,-66],[-239,-66.5],[-241,-70],[-244,-74.5]];
        message('🔒 Ankunft am Gefängnis! Der Polizist bringt dich in deine Zelle …');
      }else prison.wpI++;
    }
    return Math.abs(car.userData.speed)*3.6;
  }
  if(prison.phase==='walkin'){
    const wp=prison.waypoints[prison.wpI];
    // Türen unterwegs aufschließen
    if(prison.wpI===0)setPrisonDoor(prisonDoors.gate,true,false);
    if(prison.wpI===3)setPrisonDoor(prisonDoors.corridor,true,false);
    if(prison.wpI===6)setPrisonDoor(prisonDoors.cell,true,false);
    const done=moveToward(player,wp[0],wp[1],3.6,dt);
    state.pos.copy(player.position);state.heading=player.rotation.y;
    moveToward(officer,wp[0]+1.7,wp[1]+1.2,3.9,dt);
    if(done){
      prison.wpI++;
      if(prison.wpI>=prison.waypoints.length){enterCell();return 0;}
    }
    return 0;
  }
  /* Wächter patrouilliert im Korridor */
  if(prison.phase==='cell'||prison.phase==='none'){
    if(prison.caughtCooldown>0)prison.caughtCooldown-=dt;
    const guardDist=Math.hypot(guard.position.x-state.pos.x,guard.position.z-state.pos.z);
    const allowedYard=yardAllowed();
    // Wächter jagt NUR bei Ausbruch: Schlüssel geklaut UND draußen gesehen.
    // Hofgang/Essen/Basketball (ohne Schlüssel) ist erlaubt – niemals Jagd,
    // auch nicht, wenn Vincent dabei ganz nah am Wächter vorbeiläuft.
    if(allowedYard)prison.guardAlert=false;
    if(prison.prisoner&&prison.hasKey&&!allowedYard&&!inCell()&&inPrison()&&guardDist<11)prison.guardAlert=true;
    if(inCell()||!prison.prisoner||allowedYard)prison.guardAlert=false;
    const chasing=prison.guardAlert&&prison.prisoner&&prison.hasKey&&!allowedYard&&!inCell()&&inPrison();
    if(chasing){
      // Wächter rennt hinterher (durch Korridortür in den Hof)
      let tx=state.pos.x,tz=state.pos.z;
      if(guard.position.z<-62&&state.pos.z>-62){tx=PRISON.corridorDoor.x;tz=-60;}
      moveToward(guard,tx,tz,5.0,dt);
      if(Math.hypot(guard.position.x-state.pos.x,guard.position.z-state.pos.z)<1.9){
        caughtByGuard();return 0;
      }
      if(Math.floor(elapsed*2)!==Math.floor((elapsed-dt)*2))
        message('👮 WÄCHTER: „HALT! Ausbruch!“ Lauf zum Tor und schließ es auf!');
    }else if(allowedYard){
      // Hofgang: Wächter bleibt stehen und schaut in den Hof – er folgt nicht
      // in Kantine/Hof/Basketball-Platz und patrouilliert Vincent nicht hinterher.
      guard.rotation.y=angleLerp(guard.rotation.y,0,dt*5);
      guard.userData.legs.forEach(l=>l.rotation.x=0);
    }else if(prison.guardPause>0){
      prison.guardPause-=dt;
      guard.rotation.y=angleLerp(guard.rotation.y,0,dt*5); // schaut in den Hof (weg)
      guard.userData.legs.forEach(l=>l.rotation.x=0);
    }else{
      const targetX=prison.guardDir<0?-258:-213;
      const arrived=moveToward(guard,targetX,-66,2.5,dt);
      // Pause vor Vincents Zelle: Schlüssel-Chance!
      if(prison.prisoner&&!prison.hasKey&&prison.escapeLock<=0&&inCell()&&
         Math.abs(guard.position.x-PRISON.cell.doorX)<1.2&&prison.caughtCooldown<=0){
        prison.guardPause=3.2;prison.caughtCooldown=14;
        message('👮 Der Wächter steht an deiner Zelle und schaut weg … JETZT E drücken und Schlüssel nehmen! 🔑');
      }
      if(arrived){prison.guardDir*=-1;prison.guardPause=1.2;}
    }
  }
  // Ausbruch geschafft: draußen vor dem Tor
  if(prison.prisoner&&prison.phase==='cell'&&state.pos.x>PRISON.gateX+3&&
     Math.abs(state.pos.z-PRISON.gateZ)<14){
    escapePrison();
  }
  return 0;
};
updatePrisonUI();

/* ===== Interaktionen: E + Prompt + Aussteigen ===== */
function nearBillard(){
  return state.pos.y>3.5&&Math.hypot(state.pos.x-billard.cx,state.pos.z-billard.cz)<4.8;
}
window.__vrTryInteract=function(){
  if(window.__vrPrisonInteract&&window.__vrPrisonInteract())return true;
  if(window.__vrNearTennis&&window.__vrNearTennis())return window.__vrStartTennis();
  if(nearBillard()){enterBillard();return true;}
  const zone=nearestSwimZone();
  if(zone){enterSwim(zone);return true;}
  const member=nearestFamilyMember();
  if(member){talkFamily(member);return true;}
  return false;
};
window.__vrActivityPrompt=function(){
  if(!state.started)return '';
  if(state.mode==='basketball')return window.__vrBasketballPrompt?window.__vrBasketballPrompt():'';
  if(state.mode==='tennis')return window.__vrTennisPrompt?window.__vrTennisPrompt():'';
  if(state.mode==='billard')
    return '🎱 A/D zielen · W/S Kraft '+Math.round(billard.power*100)+' % · Leertaste/E stoßen · R neu · X aufhören';
  if(state.mode==='swim')
    return '🏊 WASD schwimmen · Shift schnell · Leertaste tauchen · X raus';
  if(state.mode==='arrest')return '🚔 Rückbank · Handschellen · C = Innenansicht · Es geht ins Gefängnis …';
  if(state.mode!=='walk')return '';
  if(window.__vrPrisonPrompt&&window.__vrPrisonPrompt())return window.__vrPrisonPrompt();
  const parts=[];
  if(window.__vrNearTennis&&window.__vrNearTennis())parts.push('E – 🎾 Tennis gegen den Tennis-Bot spielen');
  else if(nearBillard())parts.push('E – 🎱 Billard spielen');
  else{
    const zone=nearestSwimZone();
    if(zone)parts.push('E – '+zone.name+' baden gehen');
    else{
      const member=nearestFamilyMember();
      if(member)parts.push('E – '+member.icon+' mit '+member.name+' reden · F Familie folgt');
    }
  }
  const door=nearestDoor();
  if(door)parts.push('Q – 🚪 '+door.name+(door.open?' schließen':' öffnen'));
  return parts.join('  ·  ');
};
window.__vrExitActivity=function(){
  if(state.mode==='billard'){
    state.mode='walk';billard.aimLine.visible=false;billard.cueStick.visible=false;
    state.pos.set(81,5.2,100.2);player.rotation.set(0,Math.PI,0);
    message('🎱 Billard beendet. Versenkt: '+billard.sunk+'/10 · Stöße: '+billard.shots);
  }else if(state.mode==='swim'&&swimZone){
    const z=swimZone;swimZone=null;state.mode='walk';
    state.pos.set(z.exit[0],z.exit[2],z.exit[1]);
    player.rotation.set(0,state.heading,0);
    if(player.userData.arms)player.userData.arms.forEach(a=>a.rotation.x=0);
    player.userData.legs.forEach(l=>l.rotation.x=0);
    message('🏊 Aus dem Wasser raus. Handtuch gefällig? 😄');
  }
  updateModeLabel();
};
/* Menü-Knöpfe */
if($('billardBtn'))$('billardBtn').addEventListener('click',()=>{
  if(window.__vrPrisoner){message('🔒 Im Gefängnis gibt es kein Billard! Brich erst aus!');return;}
  if(state.mode!=='walk'){state.mode='walk';state.vehicle=null;player.visible=true;player.rotation.x=0;}
  state.pos.set(81,5.2,100.2);state.yaw=0;enterBillard();
});
if($('swimBtn'))$('swimBtn').addEventListener('click',()=>{
  if(window.__vrPrisoner){message('🔒 Im Gefängnis gibt es kein Schwimmbad! Brich erst aus!');return;}
  if(state.mode!=='walk'){state.mode='walk';state.vehicle=null;player.visible=true;player.rotation.x=0;}
  state.pos.set(218,0,226);enterSwim(swimZones[0]);
});
if($('familyBtn'))$('familyBtn').addEventListener('click',()=>window.__vrFamilyFollow());

/* ===== Zeitlimit: 30 Minuten pro Tag, dann Code eingeben =====
   Code wird nur als Hash verglichen (gleicher Hash wie slingshot_bwai),
   nie im Klartext gespeichert. Richtiger Code = Rest vom Tag frei. */
const playTime={limit:30*60,used:0,unlocked:false,locked:false,date:'',saveT:0,warned5:false,warned1:false};
window.__vrPlayTime=playTime;
function playTimeToday(){const d=new Date();
  return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
function playTimeSave(){
  try{localStorage.setItem('velocityRushPlayTimeV1',JSON.stringify(
    {date:playTime.date,used:Math.floor(playTime.used),unlocked:playTime.unlocked}));}catch(e){}
}
(function playTimeLoad(){
  playTime.date=playTimeToday();
  try{const raw=localStorage.getItem('velocityRushPlayTimeV1');
    if(raw){const d=JSON.parse(raw);
      if(d&&d.date===playTime.date){playTime.used=+d.used||0;playTime.unlocked=!!d.unlocked;}}
  }catch(e){}
})();
function playTimeFmt(sec){sec=Math.max(0,Math.ceil(sec));
  return Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0');}
function playTimeUI(){
  const el=$('playTimeLeft');if(!el)return;
  if(playTime.unlocked){el.textContent='∞ Code aktiv';}
  else el.textContent=playTimeFmt(playTime.limit-playTime.used)+' übrig';
  const box=el.closest('.hudbox');
  if(box)box.classList.toggle('warn',!playTime.unlocked&&playTime.limit-playTime.used<=300);
}
function playTimeLock(){
  if(playTime.locked||playTime.unlocked)return;
  playTime.locked=true;state.timeLocked=true;
  Object.keys(keys).forEach(k=>keys[k]=false);
  playTimeSave();playTimeUI();
  const panel=$('timeLimitPanel');if(panel)panel.classList.add('open');
  const input=$('timeCode');if(input){input.value='';setTimeout(()=>input.focus(),60);}
  message('⏱️ 30 Minuten sind um! Gib den Code ein, um weiterzuspielen.');
}
function playTimeUnlock(){
  playTime.unlocked=true;playTime.locked=false;state.timeLocked=false;
  const panel=$('timeLimitPanel');if(panel)panel.classList.remove('open');
  playTimeSave();playTimeUI();
  message('🔓 Code richtig! Du kannst heute weiterspielen. Viel Spaß! 🎮');
}
window.__vrUpdatePlayTime=function(dt){
  const today=playTimeToday();
  if(today!==playTime.date){ // neuer Tag: wieder 30 Minuten
    playTime.date=today;playTime.used=0;playTime.unlocked=false;
    playTime.warned5=false;playTime.warned1=false;playTimeSave();
    if(playTime.locked){playTime.locked=false;state.timeLocked=false;
      const panel=$('timeLimitPanel');if(panel)panel.classList.remove('open');}
    message('🌅 Neuer Tag: wieder 30 Minuten Spielzeit!');
  }
  if(!state.started||playTime.locked){playTimeUI();return;}
  if(!playTime.unlocked&&document.visibilityState!=='hidden'){
    playTime.used+=dt;playTime.saveT+=dt;
    const left=playTime.limit-playTime.used;
    if(left<=300&&left>60&&!playTime.warned5){playTime.warned5=true;
      message('⏱️ Noch 5 Minuten Spielzeit heute! Danach kommt das Code-Fenster.');}
    if(left<=60&&left>0&&!playTime.warned1){playTime.warned1=true;
      message('⏱️ Noch 1 Minute! Gleich musst du den Code eingeben.');}
    if(playTime.saveT>=5){playTime.saveT=0;playTimeSave();}
    if(left<=0){playTime.used=playTime.limit;playTimeLock();return;}
  }
  playTimeUI();
};
(function playTimeCodeUI(){
  const btn=$('timeCodeBtn'),input=$('timeCode'),msg=$('timeCodeMsg');
  function submit(){
    if(!input)return;
    if(hashProfilePass(input.value)===SLINGSHOT_PASS_HASH){
      if(msg)msg.textContent='';input.value='';playTimeUnlock();
    }else{
      if(msg)msg.textContent='❌ Falscher Code! Nochmal versuchen.';
      input.select();
    }
  }
  if(btn)btn.addEventListener('click',submit);
  if(input)input.addEventListener('keydown',e=>{
    if(e.key==='Enter')submit();e.stopPropagation();});
  addEventListener('beforeunload',playTimeSave);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)playTimeSave();});
  playTimeUI();
})();


function drawMinimap(){
  const c=$('minimap'),g=c.getContext('2d');
  g.clearRect(0,0,c.width,c.height);
  g.fillStyle='#7fae62';g.fillRect(0,0,c.width,c.height);
  const sx=x=>(x+800)/1680*c.width,sz=z=>(z+620)/1200*c.height;
  g.fillStyle='#1479a8';g.fillRect(sx(-490),sz(233),sx(490)-sx(-490),c.height-sz(233));
  g.strokeStyle='#4b5563';g.lineWidth=2;g.lineCap='round';
  const line=(x1,z1,x2,z2)=>{g.beginPath();g.moveTo(sx(x1),sz(z1));g.lineTo(sx(x2),sz(z2));g.stroke();};
  line(-560,-430,640,-430);line(-180,-430,-180,-120);line(760,-430,760,360);
  line(175,190,760,190);line(120,60,330,60);line(0,120,0,190);
  [-120,-60,0,60,120].forEach(v=>{line(-150,v,150,v);line(v,-150,v,150);});
  g.fillStyle='#9ca3af';g.fillRect(sx(378),sz(-215),sx(402)-sx(378),sz(215)-sz(-215));
  g.fillStyle='#475569';g.fillRect(sx(-266),sz(-84),sx(-204)-sx(-266),sz(24)-sz(-84));
  g.textAlign='center';
  CITIES.forEach(city=>{
    g.fillStyle=city.color;g.strokeStyle='#111827';g.lineWidth=1.4;
    g.beginPath();g.arc(sx(city.x),sz(city.z),6,0,7);g.fill();g.stroke();
    g.fillStyle='#f59e0b';g.beginPath();g.arc(sx(city.houseX),sz(city.houseZ),4,0,7);g.fill();g.stroke();
    g.fillStyle='#fff';g.font='bold 8px Arial';
    g.fillText(city.name,sx(city.x),sz(city.z)-9);
  });
  g.font='bold 8px Arial';g.fillStyle='#fff';
  g.fillText('✈️',sx(390),sz(-228));g.fillText('🔒',sx(-235),sz(-96));
  g.fillText('⚓ Seehafen',sx(0),sz(262));
  const p=state.pos;
  g.save();g.translate(sx(p.x),sz(p.z));
  g.rotate(-(state.mode==='walk'?state.heading:state.vehicle?state.vehicle.userData.heading:0));
  g.fillStyle='#fff';g.strokeStyle='#111827';g.lineWidth=1.4;g.beginPath();
  g.moveTo(0,-7);g.lineTo(5,6);g.lineTo(-5,6);g.closePath();g.fill();g.stroke();g.restore();
}

/* ===== MULTIPLAYER: alle sehen sich, L = Chat & Sprechen =====
   Verbindung zum eigenen Server (/ws, WebSocket). Gesendet werden Name,
   Look, Position/Modus/Fahrzeug (10x/s). Andere Spieler erscheinen als
   Figuren mit Namensschild + Sprechblase, im Fahrzeug als Auto/Flugzeug/Boot.
   L oeffnet den Chat (Text), 🎤-Knopf = Voice-Chat per WebRTC (Mikrofon
   nur nach ausdruecklichem Klick + Erlaubnis). */
(function multiplayer(){
const MP={ws:null,id:null,connected:false,started:false,peers:new Map(),
  sendTimer:0,lookTimer:0,reconnectTimer:0,voiceOn:false,micStream:null,pcs:new Map()};
window.__vrMultiplayer=MP;
const hexInt=h=>parseInt(String(h||'#2563eb').slice(1),16)||0x2563eb;
function myLook(){
  return save.look||{skin:'#f2c49b',hairColor:'#4a2c14',hair:'cap',shirt:'#2563eb',
    cap:'#dc2626',pants:'#1f2937',shoes:'#ffffff'};
}
function myState(){
  const v=state.vehicle;
  const inVehicle=v&&(state.mode==='car'||state.mode==='plane'||state.mode==='boat'||state.mode==='arrest');
  const pos=inVehicle?v.position:state.pos;
  const heading=inVehicle?(v.userData.heading||0):state.heading;
  const moving=inVehicle?Math.abs(v.userData.speed||0)>.5
    :!!(keys.KeyW||keys.KeyA||keys.KeyS||keys.KeyD);
  let vcolor='#2563eb';
  if(inVehicle&&typeof v.userData.color==='number')
    vcolor='#'+v.userData.color.toString(16).padStart(6,'0');
  return{x:+pos.x.toFixed(2),y:+pos.y.toFixed(2),z:+pos.z.toFixed(2),
    h:+heading.toFixed(3),mode:state.mode,moving:moving,
    vehicle:inVehicle?(v.userData.name||''):'' ,vcolor:vcolor};
}
function wsSend(obj){
  if(MP.ws&&MP.ws.readyState===1)MP.ws.send(JSON.stringify(obj));
}
function chatLog(html,sys){
  const log=$('chatLog');if(!log)return;
  const div=document.createElement('div');
  div.className='chatLine'+(sys?' chatSys':'');
  div.innerHTML=html;log.appendChild(div);
  while(log.children.length>80)log.removeChild(log.firstChild);
  log.scrollTop=log.scrollHeight;
}
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function setOnline(n){
  const c=$('onlineCount');if(c)c.textContent=n;
  const co=$('chatOnline');if(co)co.textContent='🌐 '+n+' online';
  const st=$('chatStatus');
  if(st)st.textContent=MP.connected
    ?('🌐 Verbunden! '+(n>1?(n-1)+' andere Spieler sind in deiner Welt – ihr seht euch gegenseitig! 🎉'
      :'Noch bist du allein – schick den Link an Freunde, dann seht ihr euch hier!'))
    :'Verbinde mit der Welt …';
}
/* --- Andere Spieler: Figur + Namensschild/Sprechblase + Fahrzeug --- */
function drawLabel(peer,text){
  const g=peer.labelCtx,W=512,H=190;g.clearRect(0,0,W,H);
  if(text){
    g.fillStyle='rgba(255,255,255,.97)';g.strokeStyle='#0f172a';g.lineWidth=5;
    const r=32,x=26,y=6,w=W-52,h=104;
    g.beginPath();g.moveTo(x+r,y);g.lineTo(x+w-r,y);g.quadraticCurveTo(x+w,y,x+w,y+r);
    g.lineTo(x+w,y+h-r);g.quadraticCurveTo(x+w,y+h,x+w-r,y+h);
    g.lineTo(x+w/2+22,y+h);g.lineTo(x+w/2,y+h+28);g.lineTo(x+w/2-22,y+h);
    g.lineTo(x+r,y+h);g.quadraticCurveTo(x,y+h,x,y+h-r);
    g.lineTo(x,y+r);g.quadraticCurveTo(x,y,x+r,y);g.closePath();g.fill();g.stroke();
    g.fillStyle='#111827';g.font='800 33px Arial';g.textAlign='center';
    const words=String(text).split(' ');let line='',lines=[];
    words.forEach(word=>{
      if((line+' '+word).trim().length>24){lines.push(line.trim());line=word;}
      else line+=' '+word;});
    if(line.trim())lines.push(line.trim());
    lines.slice(0,2).forEach((ln,i)=>g.fillText(ln,W/2,50+i*40));
  }
  g.fillStyle=peer.voice?'#dc2626':'#14532d';
  g.beginPath();
  if(g.roundRect)g.roundRect(W/2-150,142,300,42,21);else g.rect(W/2-150,142,300,42);
  g.fill();
  g.fillStyle='#fff';g.font='900 28px Arial';g.textAlign='center';
  g.fillText((peer.voice?'🎤 ':'👤 ')+peer.name,W/2,172);
  peer.labelTex.needsUpdate=true;
}
function makeVehicleProxy(kind,colorHex){
  const g=new THREE.Group();const paint=M(hexInt(colorHex),{roughness:.3,metalness:.4});
  if(kind==='plane'){
    const body=cyl(g,.9,.9,11,paint,0,1.6,0,14);body.rotation.x=Math.PI/2;
    sph(g,.9,paint,0,1.6,5.4);
    box(g,13,.22,2.2,paint,0,1.5,.4);               // Tragflaechen
    box(g,4.6,.18,1.4,paint,0,2.5,-5.2);            // Hoehenleitwerk
    box(g,.2,2.2,1.6,paint,0,3.1,-5.2);             // Seitenleitwerk
    box(g,1.5,.8,2.4,MAT.glass,0,2.35,2.6);
  }else if(kind==='boat'){
    box(g,3.4,1.2,10,paint,0,.7,0);
    box(g,2.8,1.5,3.4,MAT.white,0,1.9,-.6);
    box(g,2.9,.7,3.5,MAT.glass,0,2.3,-.6);
    cyl(g,.09,.09,4.6,MAT.dark,0,4.2,1.6,8);
  }else{ /* car / arrest */
    box(g,1.95,.75,4.7,paint,0,.62,0);
    box(g,1.65,.7,2.3,MAT.glass,0,1.28,-.1);
    box(g,1.72,.14,2.4,paint,0,1.68,-.1);
    [[-.85,1.55],[.85,1.55],[-.85,-1.55],[.85,-1.55]].forEach(p=>{
      const w=cyl(g,.42,.42,.3,MAT.tire,p[0],.42,p[1],16);w.rotation.z=Math.PI/2;});
    box(g,1.3,.2,.12,MAT.warmWindow,0,.78,2.38);
  }
  world.add(g);return g;
}
function addPeer(data){
  if(!data||data.id===MP.id||MP.peers.has(data.id))return;
  const look=data.look||{};
  const mesh=makePerson({shirt:hexInt(look.shirt),pants:hexInt(look.pants),
    skin:hexInt(look.skin),hair:hexInt(look.hairColor),cap:hexInt(look.cap),
    longHair:look.hair==='long',scale:1});
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=190;
  const labelTex=new THREE.CanvasTexture(canvas);
  const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:labelTex,transparent:true,depthTest:false}));
  sprite.scale.set(4.9,1.82,1);sprite.position.y=3.25;mesh.add(sprite);
  const st=data.state||{x:0,y:0,z:17,h:Math.PI,mode:'walk'};
  const peer={id:data.id,name:data.name||'Spieler',look:look,mesh:mesh,
    labelCtx:canvas.getContext('2d'),labelTex:labelTex,sprite:sprite,voice:!!data.voice,
    target:new THREE.Vector3(st.x,st.y,st.z),heading:st.h||0,mode:st.mode||'walk',
    moving:!!st.moving,vehicleName:st.vehicle||'',vcolor:st.vcolor||'#2563eb',
    proxy:null,proxyKind:'',phase:Math.random()*6,bubbleTimer:0};
  mesh.position.copy(peer.target);mesh.rotation.y=peer.heading;
  MP.peers.set(peer.id,peer);drawLabel(peer,'');
  chatLog('👋 <b>'+esc(peer.name)+'</b> ist in der Welt!',true);
  if(MP.voiceOn&&MP.id<peer.id)startPeerConnection(peer.id,true);
}
function removePeer(id){
  const peer=MP.peers.get(id);if(!peer)return;
  world.remove(peer.mesh);
  if(peer.proxy)world.remove(peer.proxy);
  closePeerConnection(id);
  MP.peers.delete(id);
  chatLog('👋 <b>'+esc(peer.name)+'</b> hat die Welt verlassen.',true);
}
function applyPeerState(peer,st){
  if(!st)return;
  peer.target.set(st.x,st.y,st.z);peer.heading=st.h;
  peer.mode=st.mode;peer.moving=!!st.moving;
  peer.vehicleName=st.vehicle||'';peer.vcolor=st.vcolor||'#2563eb';
}
function updatePeers(dt){
  MP.peers.forEach(peer=>{
    const inVehicle=['car','plane','boat','arrest'].includes(peer.mode);
    const kind=peer.mode==='arrest'?'car':peer.mode;
    if(inVehicle&&(!peer.proxy||peer.proxyKind!==kind)){
      if(peer.proxy)world.remove(peer.proxy);
      peer.proxy=makeVehicleProxy(kind,peer.vcolor);peer.proxyKind=kind;
      peer.proxy.position.copy(peer.target);
    }
    if(peer.proxy)peer.proxy.visible=inVehicle;
    peer.mesh.visible=!inVehicle;
    const obj=inVehicle?peer.proxy:peer.mesh;
    if(!obj)return;
    const dist=obj.position.distanceTo(peer.target);
    if(dist>60)obj.position.copy(peer.target);       // Schnellreise: springen
    else obj.position.lerp(peer.target,Math.min(1,dt*8));
    obj.rotation.y=angleLerp(obj.rotation.y,peer.heading,dt*8);
    if(!inVehicle){
      peer.mesh.rotation.x=peer.mode==='swim'?-1.1:0;
      peer.phase+=dt*(peer.moving?11:2);
      const swing=peer.moving?Math.sin(peer.phase)*.65:0;
      if(peer.mesh.userData.legs){
        peer.mesh.userData.legs[0].rotation.x=swing;
        peer.mesh.userData.legs[1].rotation.x=-swing;}
      if(peer.mesh.userData.arms){
        peer.mesh.userData.arms[0].rotation.x=-swing*.8;
        peer.mesh.userData.arms[1].rotation.x=swing*.8;}
      peer.mesh.position.y=obj.position.y+(peer.moving?Math.abs(Math.sin(peer.phase))*.07:0);
    }
    if(peer.bubbleTimer>0){peer.bubbleTimer-=dt;
      if(peer.bubbleTimer<=0)drawLabel(peer,'');}
  });
}
/* --- Voice-Chat (WebRTC, Mikrofon nur nach Klick) --- */
function closePeerConnection(id){
  const pc=MP.pcs.get(id);
  if(pc){try{pc.close();}catch(e){}MP.pcs.delete(id);}
  const audio=document.getElementById('vrVoice-'+id);
  if(audio)audio.remove();
}
function startPeerConnection(id,initiator){
  if(!MP.voiceOn||!MP.micStream||MP.pcs.has(id)||typeof RTCPeerConnection==='undefined')return;
  const pc=new RTCPeerConnection({iceServers:[{urls:'stun:stun.l.google.com:19302'}]});
  MP.pcs.set(id,pc);
  MP.micStream.getTracks().forEach(t=>pc.addTrack(t,MP.micStream));
  pc.onicecandidate=e=>{if(e.candidate)wsSend({t:'rtc',to:id,data:{ice:e.candidate}});};
  pc.ontrack=e=>{
    let audio=document.getElementById('vrVoice-'+id);
    if(!audio){audio=document.createElement('audio');audio.id='vrVoice-'+id;
      audio.autoplay=true;document.body.appendChild(audio);}
    audio.srcObject=e.streams[0];
  };
  if(initiator){
    pc.createOffer().then(o=>pc.setLocalDescription(o))
      .then(()=>wsSend({t:'rtc',to:id,data:{sdp:pc.localDescription}}))
      .catch(()=>{});
  }
}
function handleRtc(from,data){
  if(!MP.voiceOn||!MP.micStream)return;
  if(!MP.pcs.has(from))startPeerConnection(from,false);
  const pc=MP.pcs.get(from);if(!pc)return;
  if(data.sdp){
    pc.setRemoteDescription(data.sdp).then(()=>{
      if(data.sdp.type==='offer')
        return pc.createAnswer().then(a=>pc.setLocalDescription(a))
          .then(()=>wsSend({t:'rtc',to:from,data:{sdp:pc.localDescription}}));
    }).catch(()=>{});
  }else if(data.ice){
    pc.addIceCandidate(data.ice).catch(()=>{});
  }
}
function setVoice(on){
  const btn=$('voiceBtn');
  if(on){
    if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){
      chatLog('🎤 Voice geht in diesem Browser nicht – Text-Chat geht aber!',true);return;}
    navigator.mediaDevices.getUserMedia({audio:true}).then(stream=>{
      MP.micStream=stream;MP.voiceOn=true;
      if(btn){btn.textContent='🔴 Voice-Chat AN – nochmal drücken = stumm';btn.classList.add('on');}
      wsSend({t:'voice',on:true});
      chatLog('🎤 Du sprichst jetzt! Andere mit 🎤 hören dich.',true);
      MP.peers.forEach(peer=>{if(MP.id<peer.id)startPeerConnection(peer.id,true);});
    }).catch(()=>{
      chatLog('🎤 Mikrofon nicht erlaubt. Erlaube es im Browser, dann nochmal drücken.',true);});
  }else{
    MP.voiceOn=false;
    if(MP.micStream){MP.micStream.getTracks().forEach(t=>t.stop());MP.micStream=null;}
    [...MP.pcs.keys()].forEach(closePeerConnection);
    if(btn){btn.textContent='🎤 Voice-Chat an (sprechen)';btn.classList.remove('on');}
    wsSend({t:'voice',on:false});
    chatLog('🔇 Voice-Chat aus.',true);
  }
}
/* --- Verbindung --- */
function connect(){
  if(MP.ws&&(MP.ws.readyState===0||MP.ws.readyState===1))return;
  const proto=location.protocol==='https:'?'wss:':'ws:';
  let ws;
  try{ws=new WebSocket(proto+'//'+location.host+'/ws');}
  catch(e){MP.reconnectTimer=4;return;}
  MP.ws=ws;
  ws.onopen=()=>{
    MP.connected=true;
    wsSend({t:'hello',name:currentProfile.name,look:myLook(),state:myState()});
    setOnline(MP.peers.size+1);
  };
  ws.onmessage=ev=>{
    let m;try{m=JSON.parse(ev.data);}catch(e){return;}
    if(m.t==='welcome'){
      MP.id=m.id;
      (m.players||[]).forEach(addPeer);
      setOnline(MP.peers.size+1);
      if(MP.peers.size)message('🌐 Multiplayer: '+MP.peers.size+' andere Spieler sind in deiner Welt! L = 💬 Chat & Sprechen.');
    }else if(m.t==='join'){addPeer(m.player);setOnline(MP.peers.size+1);
      message('👋 '+m.player.name+' ist in der Welt! Ihr seht euch gegenseitig. L = Chat.');}
    else if(m.t==='leave'){removePeer(m.id);setOnline(MP.peers.size+1);}
    else if(m.t==='count'){setOnline(m.count);}
    else if(m.t==='state'){const peer=MP.peers.get(m.id);if(peer)applyPeerState(peer,m.state);}
    else if(m.t==='look'){const peer=MP.peers.get(m.id);
      if(peer&&JSON.stringify(peer.look)!==JSON.stringify(m.look)){
        peer.look=m.look;
        const lk=m.look||{};
        const mesh=makePerson({shirt:hexInt(lk.shirt),pants:hexInt(lk.pants),
          skin:hexInt(lk.skin),hair:hexInt(lk.hairColor),cap:hexInt(lk.cap),
          longHair:lk.hair==='long',scale:1});
        mesh.position.copy(peer.mesh.position);mesh.rotation.copy(peer.mesh.rotation);
        mesh.visible=peer.mesh.visible;
        peer.mesh.remove(peer.sprite);mesh.add(peer.sprite);
        world.remove(peer.mesh);peer.mesh=mesh;drawLabel(peer,'');}}
    else if(m.t==='voice'){const peer=MP.peers.get(m.id);
      if(peer){peer.voice=!!m.on;drawLabel(peer,'');
        if(m.on&&MP.voiceOn&&MP.id<m.id)startPeerConnection(m.id,true);
        chatLog((m.on?'🎤 ':'🔇 ')+'<b>'+esc(peer.name)+'</b> '+(m.on?'spricht jetzt (Voice an).':'ist stumm.'),true);}}
    else if(m.t==='rtc'){handleRtc(m.from,m.data);}
    else if(m.t==='chat'){
      chatLog('<span class="chatName">'+esc(m.name)+':</span> '+esc(m.text));
      const peer=MP.peers.get(m.id);
      if(peer){drawLabel(peer,m.text);peer.bubbleTimer=6;}
      else if(m.id===MP.id)message('💬 Du: '+m.text);
      if(!$('chatPanel').classList.contains('open')&&m.id!==MP.id)
        message('💬 '+m.name+': '+m.text+'  (L = antworten)');
    }
  };
  ws.onclose=()=>{
    MP.connected=false;MP.ws=null;MP.id=null;
    [...MP.peers.keys()].forEach(removePeer);
    setOnline(1);
    if(state.started)MP.reconnectTimer=4;
  };
  ws.onerror=()=>{try{ws.close();}catch(e){}};
}
/* --- Chat-Fenster (L) --- */
function toggleChat(show){
  const p=$('chatPanel');if(!p)return;
  const open=show===undefined?!p.classList.contains('open'):show;
  p.classList.toggle('open',open);window.__vrChatOpen=open;
  if(open){setOnline(MP.peers.size+1);
    const input=$('chatInput');if(input)setTimeout(()=>input.focus(),60);}
}
window.__vrToggleChat=toggleChat;
function sendChat(){
  const input=$('chatInput');if(!input)return;
  const text=input.value.trim();if(!text)return;
  if(!MP.connected){chatLog('🌐 Noch nicht verbunden – kurz warten …',true);return;}
  wsSend({t:'chat',text:text});input.value='';input.focus();
}
const chatBtn=$('chatBtn');if(chatBtn)chatBtn.addEventListener('click',()=>toggleChat());
const chatClose=$('chatClose');if(chatClose)chatClose.addEventListener('click',()=>toggleChat(false));
const chatSend=$('chatSend');if(chatSend)chatSend.addEventListener('click',sendChat);
const chatInput=$('chatInput');
if(chatInput)chatInput.addEventListener('keydown',e=>{
  e.stopPropagation();
  if(e.key==='Enter')sendChat();
  if(e.key==='Escape')toggleChat(false);
});
const voiceBtn=$('voiceBtn');
if(voiceBtn)voiceBtn.addEventListener('click',()=>setVoice(!MP.voiceOn));
const tChat=$('tChat');
if(tChat)tChat.addEventListener('click',e=>{e.preventDefault();toggleChat();});
/* --- Pro Frame: verbinden, Position senden, andere bewegen --- */
window.__vrUpdateMultiplayer=function(dt){
  if(state.started&&!MP.connected){
    MP.reconnectTimer-=dt;
    if(MP.reconnectTimer<=0){MP.reconnectTimer=4;connect();}
  }
  if(MP.connected&&state.started){
    MP.sendTimer-=dt;
    if(MP.sendTimer<=0){MP.sendTimer=.1;wsSend({t:'state',state:myState()});}
    MP.lookTimer-=dt;
    if(MP.lookTimer<=0){MP.lookTimer=5;wsSend({t:'look',look:myLook()});}
  }
  updatePeers(dt);
};
setOnline(1);
})();

let __frameEMA=16,__frameCount=0,__lastFrameMs=performance.now(),__hudMs=0;
function animate(){
  requestAnimationFrame(animate);
  const dt=Math.min(clock.getDelta(),.05);elapsed+=dt;const nowMs=performance.now();
  /* Adaptive Auflösung: ruckelt es auf dem Tablet, PixelRatio senken (bis 1.0),
     läuft es flüssig, wieder bis zum Cap hoch. */
  if(IS_TOUCH&&state.started){
    __frameEMA=__frameEMA*.95+Math.min(nowMs-__lastFrameMs,100)*.05;
    if(++__frameCount>=90){__frameCount=0;
      if(__frameEMA>36&&curPR>1){curPR=Math.max(1,curPR-.25);renderer.setPixelRatio(curPR);}
      else if(__frameEMA<17.5&&curPR<Math.min(devicePixelRatio||1,PR_CAP)){
        curPR=Math.min(Math.min(devicePixelRatio||1,PR_CAP),curPR+.25);renderer.setPixelRatio(curPR);}
      window.__vrQuality.pixelRatio=curPR;window.__vrQuality.frameMs=Math.round(__frameEMA);}
  }
  __lastFrameMs=nowMs;
  let kmh=0;
  if(window.__vrUpdatePlayTime)window.__vrUpdatePlayTime(dt);
  if(window.__vrUpdateMultiplayer)window.__vrUpdateMultiplayer(dt);
  if(state.started&&!state.timeLocked){
    if(state.mode==='walk')kmh=updateWalk(dt);
    else if(state.mode==='billard')kmh=window.__vrUpdateBillard?window.__vrUpdateBillard(dt):0;
    else if(state.mode==='swim')kmh=window.__vrUpdateSwim?window.__vrUpdateSwim(dt):0;
    else if(state.mode==='basketball')kmh=window.__vrUpdateBasketball?window.__vrUpdateBasketball(dt):0;
    else if(state.mode==='tennis')kmh=window.__vrUpdateTennis?window.__vrUpdateTennis(dt):0;
    else if(state.mode==='arrest')kmh=window.__vrUpdatePrison?window.__vrUpdatePrison(dt):0;
    else if(state.mode==='car')kmh=updateCar(dt);
    else if(state.mode==='boat')kmh=updateBoat(dt);
    else kmh=updatePlane(dt);
  }
  if(!state.timeLocked&&state.mode!=='tennis'&&window.__vrUpdateTennis)window.__vrUpdateTennis(dt);
  if(!state.timeLocked)updateAI(dt);if(state.started&&!state.timeLocked){updatePolice(dt);if(state.mode!=='arrest'&&window.__vrUpdatePrison)window.__vrUpdatePrison(dt);if(window.__vrUpdateFamily)window.__vrUpdateFamily(dt);if(window.__vrUpdateHearts)window.__vrUpdateHearts(dt);}
  animated.clouds.forEach((c,i)=>{c.position.x+=dt*(1.1+i%3*.35);
    if(c.position.x>760)c.position.x=-520;});
  animated.flags.forEach((f,i)=>{f.rotation.y=Math.sin(elapsed*2.4+i)*.22;
    f.scale.x=1+Math.sin(elapsed*5+i)*.05;});
  if(animated.fountain){
    animated.fountain.drops.rotation.y+=dt*.7;
    animated.fountain.drops.position.y=Math.sin(elapsed*3)*.12;
  }
  if(animated.windsock)animated.windsock.rotation.y=Math.sin(elapsed*.7)*.5;
  if(animated.seaTex){animated.seaTex.offset.x=elapsed*.008;animated.seaTex.offset.y=Math.sin(elapsed*.25)*.012;}
  animated.ships.forEach(sh=>{const u=sh.userData;
    sh.position.y=u.baseY+Math.sin(elapsed*.85+u.phase)*u.amp;
    sh.rotation.z=Math.sin(elapsed*.65+u.phase)*.012;});
  animated.waves.forEach(w=>{w.position.x=w.userData.x+Math.sin(elapsed*.8+w.userData.phase)*3.2;
    w.material.opacity=.42+Math.abs(Math.sin(elapsed+w.userData.phase))*.35;});
  if(animated.crane){const c=animated.crane;
    c.trolley.position.z=17+Math.sin(elapsed*.32+c.phase)*10;
    const lift=12.5+Math.sin(elapsed*.55+c.phase)*3.4;
    c.cable.scale.y=lift/13;c.cable.position.y=-lift/2;c.hook.position.y=-lift-1.4;}
  if(animated.lighthouseBeam)animated.lighthouseBeam.rotation.y=elapsed*.55;
  animated.gulls.forEach(gull=>{const u=gull.userData,a=elapsed*u.speed+u.phase;
    gull.position.set(u.cx+Math.cos(a)*u.r,u.h+Math.sin(elapsed*1.7+u.phase)*1.6,u.cz+Math.sin(a)*u.r);
    gull.rotation.y=-a+(u.speed>0?0:Math.PI);
    const flap=Math.sin(elapsed*9+u.phase)*.55;u.wl.rotation.z=flap;u.wr.rotation.z=-flap;});
  boats.forEach(b=>{if(b!==state.vehicle){
    b.position.y=Math.sin(elapsed*1.1+b.userData.phase)*.13;
    b.rotation.z=Math.sin(elapsed*.9+b.userData.phase)*.025;}});
  if(state.started&&!state.timeLocked){checkTasks(dt);updateCoins(dt);}
  planes.forEach(p=>{if(p!==state.vehicle)
    p.userData.props.forEach(pr=>pr.rotation.z+=dt*2);});
  if(nowMs-tvState.lastDraw>110){tvState.lastDraw=nowMs;drawTV(nowMs);}
  tvNote(nowMs);
  // Haustüren: mit Q öffnen/schließen (Animation im Tür-Modul)
  if(window.__vrUpdateDoors)window.__vrUpdateDoors(dt);
  // Sonne folgt Spieler für scharfe Schatten
  sun.position.set(state.pos.x+170,260,state.pos.z+110);
  sun.target.position.copy(state.pos);
  skyDome.position.copy(state.pos);
  sunGlow.position.set(state.pos.x+560,860,state.pos.z+365);
  updateCamera(dt);
  // HUD + Prompt + Minimap nur 10x/Sekunde (spart Tablet-CPU, Anzeige bleibt aktuell genug)
  if(nowMs-__hudMs<100){renderer.render(scene,camera);return;}
  __hudMs=nowMs;
  $('speed').textContent=Math.round(kmh);
  $('altitude').textContent=Math.max(0,Math.round(state.pos.y));
  $('place').textContent=placeName(state.pos);
  if(state.started&&(window.__vrActivityPrompt&&window.__vrActivityPrompt())){
    $('prompt').style.display='block';$('prompt').textContent=window.__vrActivityPrompt();
  }else if(state.mode==='walk'&&state.started){
    const v=nearestVehicle();const nearPC=window.__vrNearPC&&window.__vrNearPC();
    $('prompt').style.display=(v||nearPC)?'block':'none';
    if(nearPC)$('prompt').textContent='E / P – 💻 PC benutzen (Passwort, BlockWelt, Obby)';
    else if(v)$('prompt').textContent=(v.userData.kind==='car'&&v.userData.owner==='foreign'&&!v.userData.stolen)?'E – 🚨 '+v.userData.name+' KLAUEN (Polizei kommt!)'
      :(v.userData.kind==='car'&&v.userData.owner==='mine')?'E – '+v.userData.name+' einsteigen (dein Auto, keine Polizei)'
      :'E – '+v.userData.name+' einsteigen';
  }else $('prompt').style.display='none';
  if(audio&&gain){
    const target=soundOn?(state.mode==='walk'?.012:.05+kmh/900):0;
    gain.gain.value=lerp(gain.gain.value,target,dt*4);
    osc.frequency.value=state.mode==='plane'?70+kmh*.55:50+kmh*.8;
  }
  drawMinimap();
  renderer.render(scene,camera);
}
function startGame(){
  if(state.started)return;
  if(currentProfile.passHash&&!profileAuthed){
    $('start').style.display='grid';
    const su=$('startProfileUser');if(su)su.value=currentProfile.name;
    profileMsg('🔒 Gib erst das Passwort für '+currentProfile.name+' ein und klicke Anmelden.');
    const sp=$('startProfilePass');if(sp)sp.focus();
    return;}
  state.started=true;$('start').style.display='none';
  if(window.__vrUpdatePlayTime)window.__vrUpdatePlayTime(0);
  message('👤 '+currentProfile.name+' · 💰 '+save.money+' € · 🌐 Multiplayer: Ihr seht euch in der Welt! L = 💬 Chat & Sprechen, WASD laufen, E einsteigen, H Anleitung.');
}
window.__vrStartGame=startGame;
$('startBtn').addEventListener('click',startGame);
if(window.VR_BOOT){VR_BOOT.ready=true;VR_BOOT.error=null;
  let auto=false;try{auto=sessionStorage.getItem('vrAutoStart')==='1';
    sessionStorage.removeItem('vrAutoStart');}catch(e){}
  if(VR_BOOT.started||auto)startGame();}
function applyViewport(){
  camera.aspect=innerWidth/innerHeight;
  camera.fov=innerWidth<innerHeight?72:62; /* Hochformat: mehr Sichtfeld */
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth,innerHeight);
  curPR=Math.min(curPR,Math.min(devicePixelRatio||1,PR_CAP));
  renderer.setPixelRatio(curPR);
  if(window.__vrQuality)window.__vrQuality.pixelRatio=curPR;
}
addEventListener('resize',applyViewport);
addEventListener('orientationchange',()=>setTimeout(applyViewport,120));
if(window.visualViewport)visualViewport.addEventListener('resize',applyViewport);
updateModeLabel();
animate();

/* ---------- PC im Haus (Passwort, BlockWelt, Obby) + Look ändern ---------- */
(function pcAndLook(){
const DEFAULT_LOOK={skin:'#f2c49b',hairColor:'#4a2c14',hair:'cap',shirt:'#2563eb',cap:'#dc2626',pants:'#1f2937',shoes:'#ffffff'};
if(!save.look)save.look=Object.assign({},DEFAULT_LOOK);
function hashPass(s){let h=5381;for(let i=0;i<s.length;i++)h=((h<<5)+h+s.charCodeAt(i))>>>0;return 'h'+h.toString(36)+'_'+s.length;}
function applyLook(){
  const L=save.look;
  playerMats.skin.color.set(L.skin);playerMats.hair.color.set(L.hairColor);
  playerMats.shirt.color.set(L.shirt);playerMats.cap.color.set(L.cap);
  playerMats.pants.color.set(L.pants);playerMats.shoes.color.set(L.shoes);
  Object.entries(player.userData.hairStyles||{}).forEach(([k,g])=>g.visible=k===L.hair);
  drawLookPreview();
}
function drawLookPreview(){
  const c=$('lookPreview');if(!c)return;const g=c.getContext('2d'),L=save.look;
  g.clearRect(0,0,220,260);g.fillStyle='#86efac';g.fillRect(0,225,220,35);
  g.fillStyle=L.pants;g.fillRect(88,168,18,55);g.fillRect(114,168,18,55);
  g.fillStyle=L.shoes;g.fillRect(84,220,26,10);g.fillRect(110,220,26,10);
  g.fillStyle=L.shirt;g.fillRect(78,105,64,68);g.fillRect(58,108,18,58);g.fillRect(144,108,18,58);
  g.fillStyle=L.skin;g.beginPath();g.arc(110,72,34,0,7);g.fill();
  g.fillRect(58,164,18,14);g.fillRect(144,164,18,14);
  g.fillStyle='#111';g.beginPath();g.arc(98,70,4,0,7);g.arc(122,70,4,0,7);g.fill();
  g.strokeStyle='#111';g.lineWidth=3;g.beginPath();g.arc(110,82,12,.15*Math.PI,.85*Math.PI);g.stroke();
  if(L.hair==='cap'){g.fillStyle=L.cap;g.beginPath();g.arc(110,62,36,Math.PI,0);g.fill();g.fillRect(104,56,58,9);}
  else if(L.hair==='spiky'){g.fillStyle=L.hairColor;for(let i=0;i<6;i++){g.beginPath();g.moveTo(78+i*12,52);g.lineTo(86+i*12,14+(i%2)*8);g.lineTo(94+i*12,52);g.fill();}}
  else if(L.hair==='long'){g.fillStyle=L.hairColor;g.fillRect(72,38,76,28);g.fillRect(70,55,16,95);g.fillRect(134,55,16,95);}
  else if(L.hair==='mohawk'){g.fillStyle=L.hairColor;g.fillRect(102,8,16,48);}
}
const LOOK_OPTS=[
 ['skin','Hautfarbe',['#ffe0bd','#f2c49b','#d99a5c','#a96b3f','#6f4423']],
 ['hairColor','Haarfarbe',['#111827','#4a2c14','#92400e','#f59e0b','#e5e7eb','#dc2626','#2563eb','#a855f7','#ec4899']],
 ['shirt','Shirt',['#2563eb','#dc2626','#16a34a','#f59e0b','#a855f7','#ec4899','#111827','#ffffff','#14b8a6']],
 ['cap','Kappe',['#dc2626','#111827','#2563eb','#facc15','#16a34a','#ec4899','#ffffff']],
 ['pants','Hose',['#1f2937','#374151','#1d4ed8','#7c2d12','#14532d','#111827','#e5e7eb']],
 ['shoes','Schuhe',['#ffffff','#111827','#dc2626','#2563eb','#f59e0b','#a855f7']]];
function renderLook(){
  const box=$('lookOptions');box.innerHTML='';
  const hairRow=document.createElement('div');hairRow.className='lookRow';
  hairRow.innerHTML='<b>💇 Frisur / Kappe</b>';
  const hb=document.createElement('div');hb.className='hairBtns';
  [['cap','🧢 Kappe'],['spiky','⚡ Stachelhaare'],['long','💁 Lange Haare'],['mohawk','🔥 Irokese'],['bald','😀 Glatze']].forEach(([id,label])=>{
    const b=document.createElement('button');b.textContent=label;
    b.classList.toggle('active',save.look.hair===id);
    b.onclick=()=>{save.look.hair=id;saveGame();applyLook();renderLook();};
    hb.appendChild(b);});
  hairRow.appendChild(hb);box.appendChild(hairRow);
  LOOK_OPTS.forEach(([key,label,colors])=>{
    const row=document.createElement('div');row.className='lookRow';
    row.innerHTML='<b>'+label+'</b>';
    const sw=document.createElement('div');sw.className='swatches';
    colors.forEach(col=>{
      const b=document.createElement('button');b.style.background=col;b.title=col;
      b.classList.toggle('active',save.look[key]===col);
      b.onclick=()=>{save.look[key]=col;saveGame();applyLook();renderLook();};
      sw.appendChild(b);});
    row.appendChild(sw);box.appendChild(row);
  });
  drawLookPreview();
}
function openLook(show){
  const p=$('lookPanel');const open=show===undefined?!p.classList.contains('open'):show;
  p.classList.toggle('open',open);window.__vrLookOpen=open;
  if(open)renderLook();
}
$('lookBtn').addEventListener('click',()=>openLook());
$('lookClose').addEventListener('click',()=>openLook(false));
$('lookRandom').addEventListener('click',()=>{
  LOOK_OPTS.forEach(([k,,cols])=>save.look[k]=cols[Math.floor(Math.random()*cols.length)]);
  save.look.hair=['cap','spiky','long','mohawk','bald'][Math.floor(Math.random()*5)];
  saveGame();applyLook();renderLook();message('🎲 Neuer Zufalls-Look!');
});
$('lookReset').addEventListener('click',()=>{save.look=Object.assign({},DEFAULT_LOOK);saveGame();applyLook();renderLook();});
window.__vrOpenLook=openLook;

/* PC-Standorte im Haus: Schreibtisch Schlafzimmer, Spielzimmer oben, Schreibtisch oben */
const PC_SPOTS=[[79.8,79,0],[80,80.5,5.2],[101.5,88,5.2]];
window.__vrNearPC=function(){
  return state.mode==='walk'&&PC_SPOTS.some(s=>
    Math.hypot(state.pos.x-s[0],state.pos.z-s[1])<4.2&&Math.abs(state.pos.y-s[2])<2.6);
};
let pcUnlocked=false,pcApp=null,pcTimer=null;
function pcClock(){
  const t=new Date().toLocaleTimeString('de-DE',{hour:'2-digit',minute:'2-digit'});
  $('pcClock').textContent=t;$('pcTaskClock').textContent=t;
}
function showLock(){
  pcUnlocked=false;stopGame();
  $('pcLock').style.display='block';$('pcDesktop').style.display='none';
  $('pcPass').value='';$('pcPass2').value='';$('pcLockMsg').textContent='';
  if(save.pcPass){$('pcLockTitle').textContent='Willkommen zurück!';
    $('pcLockHint').textContent='Gib dein PC-Passwort ein.';
    $('pcPass2').style.display='none';$('pcLoginBtn').textContent='🔓 Anmelden';}
  else{$('pcLockTitle').textContent='Neuer PC!';
    $('pcLockHint').textContent='Setze dein eigenes Passwort (mind. 3 Zeichen). Merke es dir gut!';
    $('pcPass2').style.display='block';$('pcLoginBtn').textContent='💾 Passwort setzen & anmelden';}
}
function showDesktop(){
  pcUnlocked=true;$('pcLock').style.display='none';$('pcDesktop').style.display='block';
  $('pcWindow').style.display='none';$('pcTaskApp').textContent='Desktop';pcApp=null;
}
function openPC(){
  if(window.__vrPrisoner){message('🔒 Kein PC im Gefängnis! Nimm dem Wächter den Schlüssel und brich aus!');return;}
  if(state.mode!=='walk'){message('Steige erst aus, dann kannst du an den PC im Haus.');return;}
  if(!window.__vrNearPC()){
    state.pos.set(79.8,0,81.5);state.yaw=0;state.velY=0;
    message('💻 Du sitzt jetzt am PC in deinem Haus. Passwort eingeben!');
  }
  $('pcPanel').classList.add('open');window.__vrPcOpen=true;pcClock();
  clearInterval(pcTimer);pcTimer=setInterval(pcClock,5000);
  if(pcUnlocked)showDesktop();else showLock();
  setTimeout(()=>$('pcPass').focus(),60);
}
function closePC(){
  stopGame();$('pcPanel').classList.remove('open');window.__vrPcOpen=false;
  clearInterval(pcTimer);
  message('PC verlassen. WASD laufen, E einsteigen.');
}
window.__vrOpenPC=openPC;
window.__vrClosePanels=function(){if(window.__vrPcOpen)closePC();openLook(false);};
$('pcBtn').addEventListener('click',openPC);
$('pcClose').addEventListener('click',closePC);
$('pcLoginBtn').addEventListener('click',()=>{
  const pw=$('pcPass').value;
  if(!save.pcPass){
    if(pw.length<3){$('pcLockMsg').textContent='Passwort braucht mind. 3 Zeichen.';return;}
    if(pw!==$('pcPass2').value){$('pcLockMsg').textContent='Die Passwörter sind nicht gleich!';return;}
    save.pcPass=hashPass(pw);saveGame();showDesktop();
    message('🔐 PC-Passwort gesetzt. Viel Spaß mit BlockWelt & Obby!');
  }else if(hashPass(pw)===save.pcPass){showDesktop();message('🔓 Am PC angemeldet!');}
  else $('pcLockMsg').textContent='❌ Falsches Passwort! Nochmal versuchen.';
});
$('pcPass').addEventListener('keydown',e=>{if(e.key==='Enter')$('pcLoginBtn').click();e.stopPropagation();});
$('pcPass2').addEventListener('keydown',e=>{if(e.key==='Enter')$('pcLoginBtn').click();e.stopPropagation();});
$('pcForgot').addEventListener('click',()=>{
  if(!save.pcPass)return;
  save.pcPass=null;saveGame();showLock();
  $('pcLockMsg').textContent='Passwort zurückgesetzt – setze ein neues.';
});
$('pcChangePass').addEventListener('click',()=>{
  const pw=$('pcNewPass').value;
  if(pw.length<3){$('pcSetMsg').textContent='Mind. 3 Zeichen!';return;}
  save.pcPass=hashPass(pw);saveGame();$('pcNewPass').value='';
  $('pcSetMsg').textContent='✅ Neues Passwort gespeichert.';
});
$('pcLockBtn').addEventListener('click',showLock);

/* --- Mini-Spiele auf dem PC (eigene Spiele, keine Marken) --- */
const cv=$('pcCanvas'),ctx=cv.getContext('2d');
let raf=null,gameKeys={},lastT=0;
addEventListener('keydown',e=>{if(window.__vrPcOpen&&pcApp){gameKeys[e.code]=true;
  if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code))e.preventDefault();}});
addEventListener('keyup',e=>gameKeys[e.code]=false);
function stopGame(){if(raf)cancelAnimationFrame(raf);raf=null;gameKeys={};}
function openApp(app){
  stopGame();pcApp=app;
  $('pcWindow').style.display='flex';
  $('pcSettings').style.display=app==='settings'?'block':'none';
  $('pcGameWrap').style.display=app==='settings'?'none':'flex';
  const titles={block:'🧱 BlockWelt – baue deine Welt!',obby:'🏃 Obby – springe ins Ziel!',settings:'⚙️ Einstellungen'};
  $('pcWinTitle').textContent=titles[app];$('pcTaskApp').textContent=titles[app];
  if(app==='block')startBlock();else if(app==='obby')startObby();
}
document.querySelectorAll('[data-pc-app]').forEach(b=>b.addEventListener('click',()=>{
  if(b.dataset.pcApp==='look'){closePC();openLook(true);}else openApp(b.dataset.pcApp);
}));
$('pcWinClose').addEventListener('click',()=>{stopGame();pcApp=null;
  $('pcWindow').style.display='none';$('pcTaskApp').textContent='Desktop';});

/* BlockWelt: Blöcke abbauen/bauen, Figur läuft & springt */
const BW={cols:36,rows:21,cell:20,grid:null,sel:'grass',mode:'place',
  px:60,py:200,vy:0,onGround:false,
  types:{grass:'#22c55e',dirt:'#92400e',stone:'#9ca3af',wood:'#b45309',leaves:'#15803d',sand:'#fde68a',glass:'#bae6fd',brick:'#b91c1c',gold:'#fbbf24'}};
function bwInit(){
  try{const d=save.blockWelt||JSON.parse(localStorage.getItem('vrBlockWelt')||'null');
    if(d&&d.length===BW.rows)BW.grid=d;}catch(e){}
  if(!BW.grid){BW.grid=[];
    for(let y=0;y<BW.rows;y++){BW.grid.push([]);
      for(let x=0;x<BW.cols;x++)
        BW.grid[y].push(y===16?'grass':y>16?(y<19?'dirt':'stone'):null);}
    // Baum + kleines Haus
    for(let y=12;y<16;y++)BW.grid[y][6]='wood';
    for(let y=10;y<12;y++)for(let x=4;x<9;x++)BW.grid[y][x]='leaves';
    for(let y=12;y<16;y++){BW.grid[y][24]='brick';BW.grid[y][29]='brick';}
    for(let x=23;x<31;x++)BW.grid[11][x]='wood';
    BW.grid[13][26]='glass';BW.grid[13][27]='glass';
  }
}
function bwSave(){save.blockWelt=BW.grid;saveGame();}
function startBlock(){
  bwInit();BW.px=60;BW.py=280;BW.vy=0;
  const bar=$('pcGameBar');bar.innerHTML='';
  const info=document.createElement('span');
  info.textContent='A/D laufen · W/Leertaste springen · Klick = Block setzen, Rechtsklick = abbauen:';
  bar.appendChild(info);
  Object.entries(BW.types).forEach(([id,col])=>{
    const b=document.createElement('button');b.textContent='⬛';b.style.color=col;b.title=id;
    b.classList.toggle('active',BW.sel===id);
    b.onclick=()=>{BW.sel=id;startBlockBarOnly();};b.dataset.bw=id;bar.appendChild(b);});
  const reset=document.createElement('button');reset.textContent='🗑️ Welt neu';
  reset.onclick=()=>{BW.grid=null;save.blockWelt=null;saveGame();bwInit();};
  bar.appendChild(reset);
  function startBlockBarOnly(){bar.querySelectorAll('[data-bw]').forEach(b=>
    b.classList.toggle('active',b.dataset.bw===BW.sel));}
  cv.oncontextmenu=e=>e.preventDefault();
  cv.onpointerdown=e=>{
    if(pcApp!=='block')return;
    const r=cv.getBoundingClientRect();
    const x=Math.floor((e.clientX-r.left)/r.width*cv.width/BW.cell);
    const y=Math.floor((e.clientY-r.top)/r.height*cv.height/BW.cell);
    if(x<0||y<0||x>=BW.cols||y>=BW.rows)return;
    if(e.button===2||BW.grid[y][x]===BW.sel&&e.shiftKey)BW.grid[y][x]=null;
    else if(!BW.grid[y][x]){BW.grid[y][x]=BW.sel;save.stats.block=(save.stats.block||0)+1;saveGame();}
    else BW.grid[y][x]=null;
    bwSave();
  };
  lastT=performance.now();
  const loop=t=>{if(pcApp!=='block')return;raf=requestAnimationFrame(loop);
    const dt=Math.min(.033,(t-lastT)/1000);lastT=t;
    const sp=190;
    if(gameKeys.KeyA||gameKeys.ArrowLeft)BW.px-=sp*dt;
    if(gameKeys.KeyD||gameKeys.ArrowRight)BW.px+=sp*dt;
    BW.px=clamp(BW.px,4,cv.width-24);
    if((gameKeys.KeyW||gameKeys.ArrowUp||gameKeys.Space)&&BW.onGround){BW.vy=-430;BW.onGround=false;}
    BW.vy+=1150*dt;BW.py+=BW.vy*dt;BW.onGround=false;
    const feetY=BW.py+38,cellX=Math.floor((BW.px+10)/BW.cell),cellY=Math.floor(feetY/BW.cell);
    if(BW.vy>=0&&cellY<BW.rows&&BW.grid[cellY]&&BW.grid[cellY][cellX]){
      BW.py=cellY*BW.cell-38;BW.vy=0;BW.onGround=true;}
    if(BW.py>cv.height-40){BW.py=cv.height-40;BW.vy=0;BW.onGround=true;}
    // zeichnen
    ctx.fillStyle='#87ceeb';ctx.fillRect(0,0,cv.width,cv.height);
    ctx.fillStyle='#fef08a';ctx.beginPath();ctx.arc(650,55,30,0,7);ctx.fill();
    ctx.fillStyle='#fff';[[90,55],[300,40],[520,75]].forEach(p=>{
      ctx.beginPath();ctx.arc(p[0],p[1],24,0,7);ctx.arc(p[0]+28,p[1]+4,19,0,7);ctx.fill();});
    for(let y=0;y<BW.rows;y++)for(let x=0;x<BW.cols;x++){
      const b=BW.grid[y][x];if(!b)continue;
      ctx.fillStyle=BW.types[b];ctx.fillRect(x*BW.cell,y*BW.cell,BW.cell-1,BW.cell-1);
      if(b==='grass'){ctx.fillStyle='#92400e';ctx.fillRect(x*BW.cell,y*BW.cell+7,BW.cell-1,12);}
      if(b==='gold'){ctx.fillStyle='#fff7cc';ctx.fillRect(x*BW.cell+4,y*BW.cell+4,5,5);}
    }
    // Figur mit deinem Look
    const L=save.look;
    ctx.fillStyle=L.pants;ctx.fillRect(BW.px+2,BW.py+24,7,14);ctx.fillRect(BW.px+11,BW.py+24,7,14);
    ctx.fillStyle=L.shirt;ctx.fillRect(BW.px,BW.py+10,20,16);
    ctx.fillStyle=L.skin;ctx.fillRect(BW.px+2,BW.py-4,16,15);
    ctx.fillStyle=L.hair==='cap'?L.cap:L.hairColor;ctx.fillRect(BW.px+1,BW.py-7,18,7);
    ctx.fillStyle='#111';ctx.fillRect(BW.px+6,BW.py+2,3,3);ctx.fillRect(BW.px+12,BW.py+2,3,3);
  };
  raf=requestAnimationFrame(loop);
}

/* Obby: Parcours mit Lava, Checkpoints, Ziel */
const OB={level:0,px:40,py:300,vy:0,onGround:false,cp:0,time:0,done:false};
const OB_LEVELS=[
 {name:'Level 1: Erste Sprünge',plats:[[0,380,180,40],[220,340,110,18],[370,300,110,18],[520,340,200,80]],
  lava:[[180,405,340,15]],goal:[640,285],cps:[[390,265]]},
 {name:'Level 2: Lava-Sprung',plats:[[0,380,140,40],[190,320,90,16],[330,270,90,16],[470,320,90,16],[600,270,120,150]],
  lava:[[140,405,460,15]],goal:[655,215],cps:[[350,235],[490,285]]},
 {name:'Level 3: Treppe zum Himmel',plats:[[0,380,120,40],[160,340,80,15],[280,300,80,15],[400,260,80,15],[520,220,80,15],[620,180,100,15]],
  lava:[[120,405,600,15]],goal:[665,125],cps:[[300,265],[540,185]]}];
function obReset(toCp){
  const lv=OB_LEVELS[OB.level];
  if(toCp&&OB.cp>0){OB.px=lv.cps[OB.cp-1][0];OB.py=lv.cps[OB.cp-1][1];}
  else{OB.px=40;OB.py=330;OB.cp=0;OB.time=0;}
  OB.vy=0;OB.done=false;
}
function startObby(){
  OB.level=Math.min(save.stats.obby||0,OB_LEVELS.length-1);obReset(false);
  const bar=$('pcGameBar');bar.innerHTML='';
  const info=document.createElement('span');
  info.textContent='A/D laufen · W/Leertaste springen · Lava = zurück zum Checkpoint · Fahne = Ziel (+50 €)!';
  bar.appendChild(info);
  OB_LEVELS.forEach((lv,i)=>{
    const b=document.createElement('button');b.textContent='Level '+(i+1);
    b.onclick=()=>{OB.level=i;obReset(false);};bar.appendChild(b);});
  const restart=document.createElement('button');restart.textContent='↻ Neustart';
  restart.onclick=()=>obReset(false);bar.appendChild(restart);
  cv.onpointerdown=null;cv.oncontextmenu=null;
  lastT=performance.now();
  const loop=t=>{if(pcApp!=='obby')return;raf=requestAnimationFrame(loop);
    const dt=Math.min(.033,(t-lastT)/1000);lastT=t;
    const lv=OB_LEVELS[OB.level];
    if(!OB.done)OB.time+=dt;
    const sp=230;
    if(gameKeys.KeyA||gameKeys.ArrowLeft)OB.px-=sp*dt;
    if(gameKeys.KeyD||gameKeys.ArrowRight)OB.px+=sp*dt;
    OB.px=clamp(OB.px,2,cv.width-24);
    if((gameKeys.KeyW||gameKeys.ArrowUp||gameKeys.Space)&&OB.onGround){OB.vy=-520;OB.onGround=false;}
    OB.vy+=1300*dt;OB.py+=OB.vy*dt;OB.onGround=false;
    lv.plats.forEach(p=>{
      if(OB.px+20>p[0]&&OB.px<p[0]+p[2]&&OB.py+38>=p[1]&&OB.py+38<=p[1]+22&&OB.vy>=0){
        OB.py=p[1]-38;OB.vy=0;OB.onGround=true;}});
    lv.lava.forEach(l=>{
      if(OB.px+18>l[0]&&OB.px<l[0]+l[2]&&OB.py+38>l[1])obReset(true);});
    if(OB.py>cv.height)obReset(true);
    lv.cps.forEach((c,i)=>{
      if(Math.hypot(OB.px-c[0],OB.py-c[1])<42&&OB.cp<i+1)OB.cp=i+1;});
    if(!OB.done&&Math.hypot(OB.px-lv.goal[0],OB.py-lv.goal[1])<44){
      OB.done=true;
      if((save.stats.obby||0)<=OB.level){save.stats.obby=OB.level+1;saveGame();earn(50,'Obby '+lv.name+' geschafft 🏃');}
      setTimeout(()=>{if(pcApp==='obby'){
        OB.level=Math.min(OB.level+1,OB_LEVELS.length-1);obReset(false);}},1600);
    }
    ctx.fillStyle='#1e3a8a';ctx.fillRect(0,0,cv.width,cv.height);
    ctx.fillStyle='#fff';for(let i=0;i<40;i++)ctx.fillRect((i*97)%720,(i*53)%200,3,3);
    ctx.fillStyle='#f8fafc';ctx.font='bold 22px Arial';
    ctx.fillText(lv.name+'   ⏱ '+OB.time.toFixed(1)+' s',18,34);
    lv.plats.forEach(p=>{ctx.fillStyle='#22c55e';ctx.fillRect(p[0],p[1],p[2],Math.min(p[3],18));
      ctx.fillStyle='#78716c';ctx.fillRect(p[0],p[1]+18,p[2],Math.max(0,p[3]-18));});
    lv.lava.forEach(l=>{ctx.fillStyle='#ef4444';ctx.fillRect(l[0],l[1],l[2],l[3]);
      ctx.fillStyle='#f97316';for(let x=l[0]+8;x<l[0]+l[2];x+=34)
        ctx.fillRect(x,l[1]+3+Math.sin(t/180+x)*2,16,5);});
    lv.cps.forEach((c,i)=>{ctx.fillStyle=OB.cp>i?'#22c55e':'#94a3b8';
      ctx.fillRect(c[0],c[1],5,38);ctx.beginPath();
      ctx.moveTo(c[0]+5,c[1]);ctx.lineTo(c[0]+30,c[1]+9);ctx.lineTo(c[0]+5,c[1]+18);ctx.fill();});
    ctx.fillStyle='#fbbf24';ctx.fillRect(lv.goal[0],lv.goal[1],6,55);
    ctx.fillStyle='#dc2626';ctx.beginPath();ctx.moveTo(lv.goal[0]+6,lv.goal[1]);
    ctx.lineTo(lv.goal[0]+42,lv.goal[1]+13);ctx.lineTo(lv.goal[0]+6,lv.goal[1]+26);ctx.fill();
    const L=save.look;
    ctx.fillStyle=L.pants;ctx.fillRect(OB.px+2,OB.py+24,7,14);ctx.fillRect(OB.px+11,OB.py+24,7,14);
    ctx.fillStyle=L.shirt;ctx.fillRect(OB.px,OB.py+10,20,16);
    ctx.fillStyle=L.skin;ctx.fillRect(OB.px+2,OB.py-4,16,15);
    ctx.fillStyle=L.hair==='cap'?L.cap:L.hairColor;ctx.fillRect(OB.px+1,OB.py-7,18,7);
    if(OB.done){ctx.fillStyle='#00000088';ctx.fillRect(0,0,cv.width,cv.height);
      ctx.fillStyle='#fde68a';ctx.font='bold 44px Arial';ctx.textAlign='center';
      ctx.fillText('🎉 GESCHAFFT!',cv.width/2,200);ctx.textAlign='left';}
  };
  raf=requestAnimationFrame(loop);
}
applyLook();
})();
