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
scene.fog=new THREE.Fog(0xa8cfe8,180,720);
const camera=new THREE.PerspectiveCamera(62,innerWidth/innerHeight,.1,1600);
const renderer=new THREE.WebGLRenderer({canvas:$('game'),antialias:true});
renderer.setSize(innerWidth,innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio,2));
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=THREE.PCFSoftShadowMap;
renderer.outputEncoding=THREE.sRGBEncoding;
scene.add(new THREE.HemisphereLight(0xdff3ff,0x5d7a4a,.95));
const sun=new THREE.DirectionalLight(0xfff2d6,1.35);
sun.position.set(180,260,120);sun.castShadow=true;
sun.shadow.mapSize.set(2048,2048);
sun.shadow.camera.left=-260;sun.shadow.camera.right=260;
sun.shadow.camera.top=260;sun.shadow.camera.bottom=-260;sun.shadow.camera.far=700;
scene.add(sun);scene.add(sun.target);

/* ---------- prozedurale Texturen ---------- */
function tex(w,h,fn,rx,ry){
  const c=document.createElement('canvas');c.width=w;c.height=h;
  fn(c.getContext('2d'),w,h);
  const t=new THREE.CanvasTexture(c);
  t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(rx||1,ry||1);
  t.encoding=THREE.sRGBEncoding;t.anisotropy=4;return t;
}
function noise(g,w,h,base,cols,n,s){
  g.fillStyle=base;g.fillRect(0,0,w,h);
  for(let i=0;i<n;i++){g.fillStyle=cols[i%cols.length];g.globalAlpha=rand(.12,.4);
    g.fillRect(rand(0,w),rand(0,h),rand(1,s),rand(1,s));}
  g.globalAlpha=1;
}
const TEX={
 grass:tex(256,256,(g,w,h)=>noise(g,w,h,'#5d9b47',['#4c8739','#71b356','#86c468','#3f7531'],9000,3),90,90),
 asphalt:tex(256,256,(g,w,h)=>noise(g,w,h,'#34383e',['#262a30','#454b53','#565d66'],7000,2),8,8),
 concrete:tex(256,256,(g,w,h)=>{noise(g,w,h,'#b8b4aa',['#a49f93','#cbc6ba','#98938a'],3500,3);
   g.strokeStyle='#8f8a80';g.lineWidth=3;g.strokeRect(0,0,w,h);g.beginPath();g.moveTo(w/2,0);g.lineTo(w/2,h);g.moveTo(0,h/2);g.lineTo(w,h/2);g.stroke();},10,10),
 cobble:tex(256,256,(g,w,h)=>{g.fillStyle='#7c766c';g.fillRect(0,0,w,h);
   for(let y=0;y<8;y++)for(let x=0;x<8;x++){g.fillStyle=['#9a9488','#8b857a','#aaa397','#7f796e'][(x+y)%4];
     g.beginPath();g.ellipse(x*32+16+(y%2)*8,y*32+16,14,12,0,0,7);g.fill();}},14,14),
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
 blanket2:tex(256,256,(g,w,h)=>{for(let i=0;i<10;i++){g.fillStyle=['#dc2626','#f97316','#facc15','#ffffff'][i%4];
     g.fillRect(0,i*26,w,26);}},1,1)
};
function M(color,opt){return new THREE.MeshStandardMaterial(Object.assign({color:color,roughness:.82,metalness:.04},opt||{}));}
const MAT={
 grass:M(0xffffff,{map:TEX.grass,roughness:1}),asphalt:M(0xffffff,{map:TEX.asphalt,roughness:.96}),
 concrete:M(0xffffff,{map:TEX.concrete}),cobble:M(0xffffff,{map:TEX.cobble}),
 brick:M(0xffffff,{map:TEX.brick}),plaster:M(0xffffff,{map:TEX.plaster}),
 roof:M(0xffffff,{map:TEX.roof,roughness:.95}),wood:M(0xffffff,{map:TEX.wood,roughness:.75}),
 marble:M(0xffffff,{map:TEX.marble,roughness:.28,metalness:.08}),
 white:M(0xf8fafc),cream:M(0xf3e5cf),dark:M(0x1f2937),black:M(0x111827,{roughness:.55}),
 glass:M(0x9fd8f2,{roughness:.12,metalness:.25,transparent:true,opacity:.72}),
 window:M(0xbfe6ff,{roughness:.15,metalness:.3,emissive:0x29465e,emissiveIntensity:.35}),
 warmWindow:M(0xffd98a,{emissive:0xffb84d,emissiveIntensity:.75,roughness:.3}),
 gold:M(0xd9a441,{roughness:.28,metalness:.75}),chrome:M(0xd7dde5,{roughness:.18,metalness:.85}),
 tire:M(0x15181c,{roughness:.95}),leaf:M(0x3e7d35,{roughness:1}),leaf2:M(0x579c46,{roughness:1}),
 trunk:M(0x6b4a2f,{roughness:1}),water:M(0x38bdf8,{transparent:true,opacity:.72,roughness:.12,metalness:.1}),
 red:M(0xdc2626),blue:M(0x2563eb),green:M(0x16a34a),yellow:M(0xfacc15)
};
const colliders=[];
function collide(x,z,w,d){colliders.push({x1:x-w/2,x2:x+w/2,z1:z-d/2,z2:z+d/2});}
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
  const m=new THREE.Mesh(new THREE.SphereGeometry(r,20,14),mat);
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
plane(world,1400,1400,MAT.grass,120,-.05,0);
const animated={clouds:[],flags:[],aiCars:[],props:[],fountain:null,windsock:null,traffic:[]};
function road(x,z,w,d,ry){
  plane(world,w,d,MAT.asphalt,x,.02,z,ry);
  const horiz=w>d,len=Math.max(w,d);
  for(let s=-len/2+4;s<len/2-2;s+=8){
    if(horiz)plane(world,3.4,.28,MAT.white,x+s,.045,z);
    else plane(world,.28,3.4,MAT.white,x,.045,z+s);
  }
  if(horiz){plane(world,w,.22,MAT.white,x,.04,z-d/2+.5);plane(world,w,.22,MAT.white,x,.04,z+d/2-.5);}
  else{plane(world,.22,d,MAT.white,x-w/2+.5,.04,z);plane(world,.22,d,MAT.white,x+w/2-.5,.04,z);}
}
function sidewalk(x,z,w,d){plane(world,w,d,MAT.concrete,x,.035,z);}
// Straßennetz Stadt + Verbindung Flughafen
[-120,-60,0,60,120].forEach(z=>road(0,z,300,13));
[-120,-60,0,60,120].forEach(x=>road(x,0,13,300));
road(205,60,190,14);              // Stadt -> Flughafen
road(300,20,14,110);
sidewalk(0,0,54,54);
function tree(x,z,s){
  s=s||1;const g=new THREE.Group();g.position.set(x,0,z);world.add(g);
  cyl(g,.22*s,.32*s,2.6*s,MAT.trunk,0,1.3*s,0,8);
  sph(g,1.7*s,MAT.leaf,0,3.7*s,0);sph(g,1.25*s,MAT.leaf2,-1*s,3*s,.4*s);
  sph(g,1.15*s,MAT.leaf,1*s,3.1*s,-.3*s);collide(x,z,.8,.8);return g;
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
    box(g,1.25,1.55,.1,mat,x,y,frontZ);
    box(g,1.45,.12,.16,MAT.white,x,y-.86,frontZ);
    box(g,.08,1.55,.12,MAT.white,x,y,frontZ+.02);
  }
}
function building(x,z,w,d,h,color,ry,opts){
  opts=opts||{};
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
  if(bx===-90&&bz===90)continue;                         // Garage
  const tall=Math.random()<.3;
  const h=tall?rand(17,30):rand(7,13);
  const isShop=Math.abs(bx)<=90&&Math.abs(bz)<=90&&Math.random()<.55;
  building(bx+rand(-3,3),bz+rand(-3,3),rand(17,24),rand(15,21),h,
    houseColors[Math.floor(rand(0,houseColors.length))],bz>0?Math.PI:0,
    {flat:tall,brick:Math.random()<.25,shop:isShop?shops[shopI++%shops.length]:null,
     shopColor:[0xdc2626,0x2563eb,0x16a34a,0xf59e0b][shopI%4]});
  tree(bx+13,bz+12,rand(.8,1.2));
}

/* ---------- Marktplatz ---------- */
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
  const tower=new THREE.Group();tower.position.set(0,0,-42);world.add(tower);
  box(tower,6,27,6,MAT.brick,0,13.5,4);
  cone(tower,5,7,M(0x31556e),0,30.5,4,4).rotation.y=Math.PI/4;
  const clock=cyl(tower,2.05,2.05,.25,MAT.white,0,22.5,7.15,32);clock.rotation.x=Math.PI/2;
  box(tower,.18,1.55,.12,MAT.black,0,23,7.32);
  const hand=box(tower,1.25,.16,.12,MAT.black,.5,22.5,7.32);hand.rotation.z=-.7;
  sign(rh,'RATHAUS',10,1.6,0,10.5,8.18,0,'#12355b','#ffffff');
  for(let i=0;i<8;i++){const a=i/8*Math.PI*2+.2;bench(Math.cos(a)*13.5,Math.sin(a)*13.5,-a-Math.PI/2);lamp(Math.cos(a)*24,Math.sin(a)*24);}
  // Fahnen
  for(let i=-1;i<=1;i++){
    cyl(g,.07,.07,11,MAT.chrome,i*9,5.5,-25,8);
    const flag=box(g,3.2,1.8,.06,M([0x2563eb,0xf59e0b,0xdc2626][i+1]),i*9+1.65,9.9,-25);
    animated.flags.push(flag);
  }
})();

/* ---------- Palast ---------- */
(function palace(){
  const g=new THREE.Group();g.position.set(0,0,-150);world.add(g);
  plane(g,150,58,MAT.concrete,0,.045,12);
  plane(g,16,58,MAT.cobble,0,.07,18);
  // Hauptbau + Flügel
  box(g,76,20,24,M(0xf3e6cf,{map:TEX.plaster}),0,10,0);
  box(g,80,1.6,27,MAT.white,0,20.6,0);
  gableRoof(g,79,27,7,M(0x496a7d),0,21.3,0);
  [-52,52].forEach(x=>{
    box(g,28,14,20,M(0xeeddc0,{map:TEX.plaster}),x,7,2);
    gableRoof(g,30,22,5,M(0x496a7d),x,14,2);
  });
  // Säulenfront, Treppe, Balkon
  for(let i=0;i<11;i++){
    const x=-35+i*7;
    cyl(g,.85,1,17,MAT.white,x,9.5,14.5,18);
    box(g,2.2,.8,2.2,MAT.white,x,18.4,14.5);
    box(g,2.2,.8,2.2,MAT.white,x,.7,14.5);
  }
  box(g,78,1.5,4,MAT.white,0,19.2,14.5);
  for(let i=0;i<6;i++)box(g,34-i*2,.55,2.2,MAT.marble,0,.28+i*.5,23-i*1.55);
  box(g,7,10,.4,M(0x4a2f1d,{map:TEX.wood}),0,5,12.25);
  sph(g,.22,MAT.gold,-.6,5,12.6);sph(g,.22,MAT.gold,.6,5,12.6);
  for(let f=0;f<3;f++)for(let i=0;i<10;i++){
    if(f===0&&i>=4&&i<=5)continue;
    box(g,2.4,3.6,.18,f===1?MAT.warmWindow:MAT.window,-32+i*7.1,4.5+f*5.6,12.15);
    const arch=cyl(g,1.2,1.2,.18,MAT.white,-32+i*7.1,6.35+f*5.6,12.15,20);arch.rotation.x=Math.PI/2;
  }
  // Kuppel + Goldspitze
  cyl(g,9,10,5,MAT.white,0,25,0,28);
  const dome=sph(g,9,M(0x3d6e8c,{roughness:.35,metalness:.35}),0,27,0,1,.82,1);
  cone(g,1.2,6,MAT.gold,0,37,0,14);sph(g,.75,MAT.gold,0,40.3,0);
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
  collide(0,-150,78,26);collide(-52,-148,29,21);collide(52,-148,29,21);
  for(let x=-60;x<=60;x+=15){tree(x,-112,1.25);lamp(x+5,-118);}
})();

/* ---------- Autos ---------- */
const cars=[];
function makeCar(color,opts){
  opts=opts||{};
  const g=new THREE.Group();
  const paint=M(color,{roughness:.24,metalness:.55});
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
  g.userData={kind:'car',name:opts.name||'Auto',speed:0,heading:opts.heading||0,
    wheels,steerWheel:wheelT,color};
  g.rotation.y=g.userData.heading;
  world.add(g);cars.push(g);return g;
}
function placeCar(car,x,z,heading){car.position.set(x,0,z);car.userData.heading=heading;car.rotation.y=heading;}
/* ---------- Luxus-Garage ---------- */
const garagePos=new THREE.Vector3(-90,0,90);
(function garage(){
  const g=new THREE.Group();g.position.copy(garagePos);world.add(g);
  plane(g,46,38,MAT.marble,0,.07,0);
  plane(g,13,42,MAT.asphalt,0,.045,38); // Zufahrt zur Straße
  box(g,46,9,1,M(0x2b3442),0,4.5,-19);
  box(g,1,9,38,M(0x39465a),-23,4.5,0);box(g,1,9,38,M(0x39465a),23,4.5,0);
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
  collide(-90,71,47,2);collide(-113,90,2,39);collide(-67,90,2,39);
  const cols=[0xdc2626,0x2563eb,0xf59e0b,0x111827,0x16a34a,0xe5e7eb];
  const names=['Roter Sportwagen','Blauer GT','Goldenes Luxusauto','Schwarze Limousine','Grüner Rennwagen','Weißer SUV'];
  for(let i=0;i<6;i++){
    const x=-105+(i%3)*15,z=i<3?82:98;
    const ring=new THREE.Mesh(new THREE.RingGeometry(3.1,3.45,40),
      new THREE.MeshBasicMaterial({color:0xfbbf24,side:THREE.DoubleSide}));
    ring.rotation.x=-Math.PI/2;ring.position.set(x,.1,z);world.add(ring);
    placeCar(makeCar(cols[i],{name:names[i],spoiler:i===0||i===4,suv:i===5}),x,z,0);
  }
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

/* ---------- Mein Haus (innen eingerichtet) ---------- */
const homePos=new THREE.Vector3(90,0,90);
let homeDoor=null;
function cushion(parent,w,h,d,color,x,y,z,ry){
  const m=sph(parent,.5,M(color,{roughness:.95}),x,y,z,w,h,d);
  if(ry)m.rotation.y=ry;return m;
}
(function home(){
  const g=new THREE.Group();g.position.copy(homePos);world.add(g);
  const W=30,D=24,H=6.4;
  plane(g,44,36,MAT.grass,0,.055,4);
  plane(g,5,18,MAT.concrete,0,.08,20);
  box(g,W,.28,D,MAT.wood,0,.14,0);                       // Holzboden
  const wall=M(0xf6ead6,{map:TEX.plaster});
  const inner=M(0xfdf6e9);
  // Außenwände, Südwand mit Türlücke (z=+12)
  box(g,W,H,.45,wall,0,H/2,-D/2);
  box(g,.45,H,D,wall,-W/2,H/2,0);box(g,.45,H,D,wall,W/2,H/2,0);
  box(g,12.8,H,.45,wall,-8.6,H/2,D/2);box(g,12.8,H,.45,wall,8.6,H/2,D/2);
  box(g,4.4,2.4,.45,wall,0,H-1.2,D/2);
  // Innenwände: Schlafzimmer links, Bad rechts hinten
  box(g,.35,4.6,13,inner,-4,2.3,-5.5);
  box(g,9,4.6,.35,inner,-10.5,2.3,1);
  box(g,.35,4.6,9,inner,6,2.3,-7.5);
  box(g,9,4.6,.35,inner,10.5,2.3,-3);
  collide(90,78,31,1);collide(75,90,1,25);collide(105,90,1,25);
  collide(81.4,102,13,1);collide(98.6,102,13,1);
  collide(86,84.5,1,13);collide(79.5,91,9,1);
  collide(96,82.5,1,9);collide(100.5,87,9,1);
  // Dach, Fenster, Tür, Terrasse
  gableRoof(g,W+2.4,D+2.4,5.2,M(0x7c3f35,{map:TEX.roof}),0,H,0);
  box(g,1,2.4,1,MAT.brick,9,H+3.4,-4);
  [[-10,3.4,D/2+.28],[10,3.4,D/2+.28],[-W/2-.28,3.4,-5],[-W/2-.28,3.4,6],
   [W/2+.28,3.4,-7],[W/2+.28,3.4,5]].forEach(p=>{
    const side=Math.abs(p[0])>14;
    box(g,side?.16:3.2,2.5,side?3.2:.16,MAT.window,p[0],p[1],p[2]);
    box(g,side?.2:3.5,.18,side?3.5:.2,MAT.white,p[0],p[1]-1.35,p[2]);
    // Vorhänge
    if(!side){box(g,.55,2.5,.1,M(0x93c5fd),p[0]-1.35,p[1],p[2]-.18);
              box(g,.55,2.5,.1,M(0x93c5fd),p[0]+1.35,p[1],p[2]-.18);}
  });
  homeDoor=box(g,2.1,3.9,.18,M(0x6b3f22,{map:TEX.wood}),0,1.95,D/2);
  sph(g,.11,MAT.gold,.75,1.95,D/2+.2);
  sign(g,'MEIN HAUS',7,1.25,0,5.25,D/2+.35,0,'#7c2d12','#ffffff');
  box(g,12,.35,5,MAT.wood,0,.18,D/2+2.7);
  [-5,5].forEach(x=>cyl(g,.16,.16,3.6,MAT.white,x,1.8,D/2+4.8,10));
  box(g,12,.22,5.4,M(0x8a4a3c),0,3.75,D/2+2.7);
  bench(90-4,90+15.5,0);tree(72,108,1.25);tree(108,108,1.1);tree(70,78,1);
  for(let i=0;i<14;i++)sph(g,.32,M([0xef4444,0xf59e0b,0xec4899,0xffffff][i%4]),
    rand(-14,14),.45,14.5+rand(-.6,.6));
  const warm=new THREE.PointLight(0xffd9a8,.85,34);warm.position.set(0,4.8,2);g.add(warm);
  const warm2=new THREE.PointLight(0xffd9a8,.55,24);warm2.position.set(-9,4.4,-6);g.add(warm2);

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
  const tv=box(g,5.45,2.9,.06,M(0x0ea5e9,{emissive:0x0369a1,emissiveIntensity:.85}),1,2.75,1.67);
  sign(g,'VELOCITY TV',3.4,.75,1,2.75,1.73,0,'#082f49','#7dd3fc');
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
  g.userData={kind:'plane',type,name,speed:0,throttle:0,pitch:0,roll:0,heading:0,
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

/* ---------- Spieler & Steuerung ---------- */
const player=new THREE.Group();scene.add(player);
(function buildPlayer(){
  cyl(player,.34,.42,1.05,M(0x2563eb),0,1.05,0,14);
  sph(player,.34,M(0xf2c49b),0,1.92,0);
  const cap=sph(player,.37,M(0xdc2626),0,2.03,0,1,.55,1);
  box(player,.55,.08,.5,M(0xdc2626),0,1.98,.38);
  [-.48,.48].forEach(x=>{
    const arm=cyl(player,.13,.13,.95,M(0x2563eb),x,1.12,0,10);arm.rotation.z=x>0?-.18:.18;
    sph(player,.15,M(0xf2c49b),x*1.18,.62,0);
  });
  player.userData.legs=[];
  [-.2,.2].forEach(x=>{
    const leg=new THREE.Group();leg.position.set(x,.62,0);player.add(leg);
    cyl(leg,.16,.14,.62,M(0x1f2937),0,-.3,0,10);
    box(leg,.3,.16,.55,MAT.white,0,-.62,.1);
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
  keys[e.code]=true;
  if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code))e.preventDefault();
  if(e.code==='KeyE')tryEnter();
  if(e.code==='KeyX')exitVehicle();
  if(e.code==='KeyC')cycleCamera();
  if(e.code==='KeyG'&&state.mode==='plane'&&state.vehicle){
    const u=state.vehicle.userData;u.gearDown=!u.gearDown;u.gear.visible=u.gearDown;
    message(u.gearDown?'Fahrwerk ausgefahren.':'Fahrwerk eingefahren.');
  }
});
addEventListener('keyup',e=>keys[e.code]=false);
let dragging=false,lastMX=0,lastMY=0;
const canvas=$('game');
canvas.addEventListener('pointerdown',e=>{dragging=true;lastMX=e.clientX;lastMY=e.clientY;canvas.setPointerCapture(e.pointerId);});
canvas.addEventListener('pointermove',e=>{
  if(!dragging)return;
  state.yaw-=(e.clientX-lastMX)*.005;
  state.pitch=clamp(state.pitch+(e.clientY-lastMY)*.004,-.25,1.25);
  lastMX=e.clientX;lastMY=e.clientY;
});
canvas.addEventListener('pointerup',()=>dragging=false);
canvas.addEventListener('wheel',e=>{state.zoom=clamp(state.zoom+e.deltaY*.02,4,42);},{passive:true});
function bindTouch(id,code){
  const el=$(id);
  const on=e=>{e.preventDefault();keys[code]=true;};
  const off=e=>{e.preventDefault();keys[code]=false;};
  el.addEventListener('pointerdown',on);el.addEventListener('pointerup',off);
  el.addEventListener('pointerleave',off);el.addEventListener('pointercancel',off);
}
bindTouch('tUp','KeyW');bindTouch('tDown','KeyS');bindTouch('tLeft','KeyA');bindTouch('tRight','KeyD');
$('tAction').addEventListener('click',()=>state.mode==='walk'?tryEnter():exitVehicle());
$('panelToggle').addEventListener('click',()=>$('panel').classList.toggle('open'));
let msgTimer=null;
function message(t){
  $('message').textContent=t;$('message').style.opacity=1;
  clearTimeout(msgTimer);msgTimer=setTimeout(()=>$('message').style.opacity=.92,5000);
}
function nearestVehicle(){
  let best=null,bd=1e9;
  [...cars,...planes].forEach(v=>{
    const d=v.position.distanceTo(state.pos);
    const limit=v.userData.kind==='plane'?(v.userData.type==='jet'?24:13):6;
    if(d<limit&&d<bd){bd=d;best=v;}
  });
  return best;
}
function tryEnter(){
  if(state.mode!=='walk')return;
  const v=nearestVehicle();if(!v){message('Kein Auto oder Flugzeug in der Nähe.');return;}
  state.vehicle=v;state.mode=v.userData.kind;state.cameraMode=0;
  player.visible=false;
  if(state.mode==='car'){
    message(v.userData.name+' – W Gas, A/D lenken, C Innenkamera, X aussteigen.');
  }else{
    message(v.userData.name+' – W Schub geben, bei Tempo ↑ Nase hoch. C Cockpit, G Fahrwerk, X aussteigen.');
    if(Math.abs(v.position.x-390)>8)message(v.userData.name+' – rolle mit W zur Startbahn (x=390) oder nutze Schnellreise Flughafen und das Startflugzeug.');
  }
  updateModeLabel();
}
function exitVehicle(){
  if(state.mode==='walk'||!state.vehicle)return;
  const v=state.vehicle;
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
  const names=state.mode==='plane'?['Außenkamera','Cockpit wie GeoFS','Verfolger weit']:
    state.mode==='car'?['Außenkamera','Innenkamera Fahrersitz','Verfolger weit']:
    ['Verfolgerkamera','Nahansicht','Weitansicht'];
  message(names[state.cameraMode]);
}
$('cameraBtn').addEventListener('click',cycleCamera);
$('enterBtn').addEventListener('click',tryEnter);
$('exitBtn').addEventListener('click',exitVehicle);
function updateModeLabel(){
  $('mode').textContent=state.mode==='walk'?'Zu Fuß':state.mode==='car'?'Auto':'Flugzeug';
}
const places={
 market:[0,17,0,'Marktplatz: Brunnen, Stände und Rathaus.'],
 palace:[0,-104,0,'Palast: Säulen, Kuppel und Garten.'],
 home:[90,116,0,'Dein Haus: Gehe durch die Tür – Sofa, Decken, Küche, Bett und Bad sind drin.'],
 garage:[-90,116,0,'Luxus-Garage: Steige mit E in ein Auto ein.'],
 airport:[372,168,-Math.PI/4,'Flughafen: Das Startflugzeug steht auf der Bahn. E einsteigen, W Schub, ↑ abheben.'],
 city:[34,34,Math.PI/4,'Stadt: Häuser, Geschäfte, Straßen und Autos.']
};
document.querySelectorAll('[data-place]').forEach(btn=>{
  btn.addEventListener('click',()=>{
    const p=places[btn.dataset.place];
    if(state.mode!=='walk'){state.mode='walk';state.vehicle=null;player.visible=true;updateModeLabel();}
    state.pos.set(p[0],0,p[1]);state.yaw=p[2];state.velY=0;
    message(p[3]);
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
function collideMove(pos,radius){
  for(const c of colliders){
    if(pos.x>c.x1-radius&&pos.x<c.x2+radius&&pos.z>c.z1-radius&&pos.z<c.z2+radius){
      const dxl=Math.abs(pos.x-(c.x1-radius)),dxr=Math.abs(pos.x-(c.x2+radius));
      const dzl=Math.abs(pos.z-(c.z1-radius)),dzr=Math.abs(pos.z-(c.z2+radius));
      const m=Math.min(dxl,dxr,dzl,dzr);
      if(m===dxl)pos.x=c.x1-radius;else if(m===dxr)pos.x=c.x2+radius;
      else if(m===dzl)pos.z=c.z1-radius;else pos.z=c.z2+radius;
    }
  }
  pos.x=clamp(pos.x,-260,520);pos.z=clamp(pos.z,-280,280);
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
function updateWalk(dt){
  const run=keys.ShiftLeft||keys.ShiftRight;
  const speed=run?11:5.6;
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
  if(keys.Space&&state.onGround){state.velY=6.2;state.onGround=false;}
  state.velY-=18*dt;state.pos.y+=state.velY*dt;
  if(state.pos.y<=0){state.pos.y=0;state.velY=0;state.onGround=true;}
  collideMove(state.pos,.55);
  player.position.copy(state.pos);
  player.rotation.y=state.heading;
  const swing=len>0?Math.sin(state.walkPhase)*.65:0;
  player.userData.legs[0].rotation.x=swing;
  player.userData.legs[1].rotation.x=-swing;
  player.position.y=state.pos.y+(len>0?Math.abs(Math.sin(state.walkPhase))*.07:0);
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
  state.pos.copy(v.position);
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
  state.pos.copy(v.position);
  return u.speed*3.6;
}
function updateAI(dt){
  for(const r of aiRoutes){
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
  if(p.x>225)return'Flughafen';
  if(Math.hypot(p.x-90,p.z-90)<24)return'Mein Haus';
  if(Math.hypot(p.x+90,p.z-90)<30)return'Garage';
  if(p.z<-104&&Math.abs(p.x)<82)return'Palast';
  if(Math.hypot(p.x,p.z)<34)return'Marktplatz';
  return'Stadt';
}
function updateCamera(dt){
  const v=state.vehicle;
  if(state.mode!=='walk'&&v&&state.cameraMode===1){
    // Innen: Auto-Fahrersitz bzw. Flugzeug-Cockpit
    v.updateMatrixWorld();
    const local=state.mode==='car'
      ?new THREE.Vector3(-.42,1.55,.35)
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
  if(state.mode==='walk')dist=state.cameraMode===1?5.5:state.cameraMode===2?20:state.zoom;
  if(state.mode==='car')dist=state.cameraMode===2?24:11;
  if(state.mode==='plane')dist=state.cameraMode===2?58:(state.vehicle.userData.type==='jet'?46:28);
  const height=state.mode==='walk'?2.2:state.mode==='plane'?5:3.2;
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
function drawMinimap(){
  const c=$('minimap'),g=c.getContext('2d');
  g.clearRect(0,0,c.width,c.height);
  g.fillStyle='#7fae62';g.fillRect(0,0,c.width,c.height);
  const sx=x=>(x+190)/690*c.width,sz=z=>(z+240)/480*c.height;
  g.strokeStyle='#4b5563';g.lineWidth=3;
  [-120,-60,0,60,120].forEach(v=>{
    g.beginPath();g.moveTo(sx(-150),sz(v));g.lineTo(sx(150),sz(v));g.stroke();
    g.beginPath();g.moveTo(sx(v),sz(-150));g.lineTo(sx(v),sz(150));g.stroke();
  });
  g.beginPath();g.moveTo(sx(120),sz(60));g.lineTo(sx(330),sz(60));g.stroke();
  g.fillStyle='#9ca3af';g.fillRect(sx(375),sz(-215),sx(405)-sx(375),sz(215)-sz(-215));
  g.fillStyle='#fbbf24';g.beginPath();g.arc(sx(0),sz(0),5,0,7);g.fill();
  g.fillStyle='#a855f7';g.fillRect(sx(-38),sz(-162),sx(38)-sx(-38),7);
  g.fillStyle='#ef4444';g.fillRect(sx(82),sz(82),9,9);
  g.fillStyle='#2563eb';g.fillRect(sx(-100),sz(82),11,9);
  g.fillStyle='#fff';g.font='bold 9px Arial';
  g.fillText('Stadt',sx(-28),sz(-132));g.fillText('Flughafen',sx(300),sz(-190));
  const p=state.pos;
  g.save();g.translate(sx(p.x),sz(p.z));
  g.rotate(-(state.mode==='walk'?state.heading:state.vehicle?state.vehicle.userData.heading:0));
  g.fillStyle='#fff';g.strokeStyle='#111827';g.beginPath();
  g.moveTo(0,-7);g.lineTo(5,6);g.lineTo(-5,6);g.closePath();g.fill();g.stroke();g.restore();
}
function animate(){
  requestAnimationFrame(animate);
  const dt=Math.min(clock.getDelta(),.05);elapsed+=dt;
  let kmh=0;
  if(state.started){
    if(state.mode==='walk')kmh=updateWalk(dt);
    else if(state.mode==='car')kmh=updateCar(dt);
    else kmh=updatePlane(dt);
  }
  updateAI(dt);
  animated.clouds.forEach((c,i)=>{c.position.x+=dt*(1.1+i%3*.35);
    if(c.position.x>760)c.position.x=-520;});
  animated.flags.forEach((f,i)=>{f.rotation.y=Math.sin(elapsed*2.4+i)*.22;
    f.scale.x=1+Math.sin(elapsed*5+i)*.05;});
  if(animated.fountain){
    animated.fountain.drops.rotation.y+=dt*.7;
    animated.fountain.drops.position.y=Math.sin(elapsed*3)*.12;
  }
  if(animated.windsock)animated.windsock.rotation.y=Math.sin(elapsed*.7)*.5;
  planes.forEach(p=>{if(p!==state.vehicle)
    p.userData.props.forEach(pr=>pr.rotation.z+=dt*2);});
  // Haustür öffnet sich automatisch
  if(homeDoor){
    const near=state.mode==='walk'&&Math.hypot(state.pos.x-90,state.pos.z-102)<5;
    homeDoor.position.x=lerp(homeDoor.position.x,near?-1.85:0,dt*5);
  }
  // Sonne folgt Spieler für scharfe Schatten
  sun.position.set(state.pos.x+170,260,state.pos.z+110);
  sun.target.position.copy(state.pos);
  updateCamera(dt);
  // HUD + Prompt
  $('speed').textContent=Math.round(kmh);
  $('altitude').textContent=Math.max(0,Math.round(state.pos.y));
  $('place').textContent=placeName(state.pos);
  if(state.mode==='walk'&&state.started){
    const v=nearestVehicle();
    $('prompt').style.display=v?'block':'none';
    if(v)$('prompt').textContent='E – '+v.userData.name+' einsteigen';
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
  state.started=true;$('start').style.display='none';
  message('Marktplatz: Laufe mit WASD. Schnellreise links: Haus, Garage, Flughafen.');
}
window.__vrStartGame=startGame;
$('startBtn').addEventListener('click',startGame);
if(window.VR_BOOT){VR_BOOT.ready=true;VR_BOOT.error=null;
  if(VR_BOOT.started)startGame();}
addEventListener('resize',()=>{
  camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();
  renderer.setSize(innerWidth,innerHeight);
});
updateModeLabel();
animate();
