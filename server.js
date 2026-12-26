'use strict';
/* Velocity Rush 3D – statische Dateien + Multiplayer (WebSocket, ohne Pakete).
   Spieler sehen sich gegenseitig (Position/Modus/Fahrzeug/Look), Text-Chat
   und Voice-Signaling (WebRTC) laufen über /ws. Kein Framework, Render Free. */
const http=require('http');
const fs=require('fs');
const path=require('path');
const crypto=require('crypto');
const PORT=process.env.PORT||3000;
const TYPES={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8',
  '.js':'text/javascript; charset=utf-8','.json':'application/json',
  '.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.ico':'image/x-icon'};
const ALLOWED=new Set(['index.html','style.css','app.js','README.md']);
const server=http.createServer((req,res)=>{
  let urlPath=decodeURIComponent((req.url||'/').split('?')[0]);
  if(urlPath==='/health'){res.writeHead(200,{'Content-Type':'application/json'});
    res.end(JSON.stringify({ok:true,players:players.size}));return;}
  if(urlPath==='/')urlPath='/index.html';
  const name=path.basename(urlPath);
  if(!ALLOWED.has(name)){res.writeHead(404,{'Content-Type':'text/plain; charset=utf-8'});res.end('Nicht gefunden');return;}
  fs.readFile(path.join(__dirname,name),(err,data)=>{
    if(err){res.writeHead(404);res.end('Nicht gefunden');return;}
    res.writeHead(200,{'Content-Type':TYPES[path.extname(name)]||'application/octet-stream',
      'Cache-Control':'no-cache'});
    res.end(data);
  });
});

/* ---------------- Multiplayer ---------------- */
const MAX_PLAYERS=50;
const players=new Map(); // id -> {id,sock,name,look,state,lastChat,lastState,alive}
let nextId=1;
const BAD_WORDS=['arschloch','wichser','hurensohn','fick','scheisse','scheiße','nazi','hitler'];
function cleanText(s,max){
  s=String(s==null?'':s).replace(/[\u0000-\u001f\u007f]/g,' ').replace(/\s+/g,' ').trim().slice(0,max);
  BAD_WORDS.forEach(w=>{s=s.replace(new RegExp(w,'gi'),'***');});
  return s;
}
function cleanName(s){
  s=cleanText(s,24).replace(/[<>]/g,'');
  return s||'Spieler';
}
function cleanLook(l){
  const hex=v=>/^#[0-9a-fA-F]{6}$/.test(v||'')?v:'#2563eb';
  l=l&&typeof l==='object'?l:{};
  return{skin:hex(l.skin),hairColor:hex(l.hairColor),shirt:hex(l.shirt),cap:hex(l.cap),
    pants:hex(l.pants),shoes:hex(l.shoes),
    hair:['cap','spiky','long','mohawk','bald'].includes(l.hair)?l.hair:'cap'};
}
const num=(v,a,b)=>{v=Number(v);return Number.isFinite(v)?Math.max(a,Math.min(b,v)):0;};
function cleanState(s){
  s=s&&typeof s==='object'?s:{};
  const modes=['walk','car','plane','boat','swim','billard','basketball','tennis','arrest'];
  return{x:num(s.x,-900,900),y:num(s.y,-20,400),z:num(s.z,-900,900),
    h:num(s.h,-20,20),mode:modes.includes(s.mode)?s.mode:'walk',
    moving:!!s.moving,vehicle:cleanText(s.vehicle,32),
    vcolor:/^#[0-9a-fA-F]{6}$/.test(s.vcolor||'')?s.vcolor:'#2563eb'};
}
function publicPlayer(p){return{id:p.id,name:p.name,look:p.look,state:p.state,voice:!!p.voice};}
function send(p,obj){if(p&&p.sock&&!p.sock.destroyed)wsSend(p.sock,JSON.stringify(obj));}
function broadcast(obj,exceptId){
  const data=JSON.stringify(obj);
  players.forEach(p=>{if(p.id!==exceptId&&p.sock&&!p.sock.destroyed)wsSend(p.sock,data);});
}
function handleMessage(p,raw){
  let m;try{m=JSON.parse(raw);}catch(e){return;}
  if(!m||typeof m!=='object')return;
  if(m.t==='hello'){
    p.name=cleanName(m.name);p.look=cleanLook(m.look);
    if(m.state)p.state=cleanState(m.state);
    send(p,{t:'welcome',id:p.id,players:[...players.values()].filter(q=>q.id!==p.id).map(publicPlayer)});
    broadcast({t:'join',player:publicPlayer(p)},p.id);
    broadcast({t:'count',count:players.size});
  }else if(m.t==='state'){
    const now=Date.now();if(now-p.lastState<50)return;p.lastState=now; // max 20/s
    p.state=cleanState(m.state);
    broadcast({t:'state',id:p.id,state:p.state},p.id);
  }else if(m.t==='look'){
    p.look=cleanLook(m.look);broadcast({t:'look',id:p.id,look:p.look},p.id);
  }else if(m.t==='chat'){
    const now=Date.now();if(now-p.lastChat<700)return;p.lastChat=now;
    const text=cleanText(m.text,240);if(!text)return;
    broadcast({t:'chat',id:p.id,name:p.name,text:text});
  }else if(m.t==='voice'){
    p.voice=!!m.on;broadcast({t:'voice',id:p.id,on:p.voice},p.id);
  }else if(m.t==='rtc'){
    // WebRTC-Signaling (Offer/Answer/ICE) nur an den Ziel-Spieler weiterleiten
    const to=players.get(Number(m.to));
    if(to&&to.id!==p.id&&m.data&&typeof m.data==='object'&&JSON.stringify(m.data).length<20000)
      send(to,{t:'rtc',from:p.id,data:m.data});
  }else if(m.t==='ping'){
    send(p,{t:'pong'});
  }
}
function dropPlayer(p){
  if(!players.has(p.id))return;
  players.delete(p.id);
  broadcast({t:'leave',id:p.id});
  broadcast({t:'count',count:players.size});
}

/* --- WebSocket (RFC 6455) minimal, ohne Abhängigkeiten --- */
function wsSend(sock,text){
  const data=Buffer.from(text,'utf8');
  let head;
  if(data.length<126){head=Buffer.from([0x81,data.length]);}
  else if(data.length<65536){head=Buffer.alloc(4);head[0]=0x81;head[1]=126;head.writeUInt16BE(data.length,2);}
  else{head=Buffer.alloc(10);head[0]=0x81;head[1]=127;head.writeBigUInt64BE(BigInt(data.length),2);}
  try{sock.write(Buffer.concat([head,data]));}catch(e){}
}
function wsFrame(sock,opcode,payload){
  const head=Buffer.from([0x80|opcode,payload.length<126?payload.length:126]);
  try{sock.write(payload.length<126?Buffer.concat([head,payload]):head);}catch(e){}
}
server.on('upgrade',(req,sock)=>{
  const urlPath=(req.url||'').split('?')[0];
  const key=req.headers['sec-websocket-key'];
  if(urlPath!=='/ws'||!key||players.size>=MAX_PLAYERS){sock.destroy();return;}
  const accept=crypto.createHash('sha1')
    .update(key+'258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
  sock.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\n'+
    'Connection: Upgrade\r\nSec-WebSocket-Accept: '+accept+'\r\n\r\n');
  sock.setNoDelay(true);
  const p={id:nextId++,sock:sock,name:'Spieler',look:cleanLook(null),
    state:cleanState(null),lastChat:0,lastState:0,voice:false,alive:true};
  players.set(p.id,p);
  let buf=Buffer.alloc(0),fragments=[];
  sock.on('data',chunk=>{
    buf=Buffer.concat([buf,chunk]);
    if(buf.length>262144){sock.destroy();return;}
    while(buf.length>=2){
      const fin=(buf[0]&0x80)!==0,opcode=buf[0]&0x0f,masked=(buf[1]&0x80)!==0;
      let len=buf[1]&0x7f,off=2;
      if(len===126){if(buf.length<4)return;len=buf.readUInt16BE(2);off=4;}
      else if(len===127){if(buf.length<10)return;
        const big=buf.readBigUInt64BE(2);if(big>262144n){sock.destroy();return;}
        len=Number(big);off=10;}
      const maskOff=off;if(masked)off+=4;
      if(buf.length<off+len)return;
      let payload=buf.slice(off,off+len);
      if(masked){const mask=buf.slice(maskOff,maskOff+4);
        payload=Buffer.from(payload.map((b,i)=>b^mask[i%4]));}
      buf=buf.slice(off+len);
      if(opcode===0x8){sock.end();dropPlayer(p);return;}        // Close
      else if(opcode===0x9){wsFrame(sock,0xA,payload);}        // Ping -> Pong
      else if(opcode===0xA){p.alive=true;}                     // Pong
      else if(opcode===0x1||opcode===0x0){                     // Text / Fortsetzung
        fragments.push(payload);
        if(fin){handleMessage(p,Buffer.concat(fragments).toString('utf8'));fragments=[];}
      }
    }
  });
  sock.on('close',()=>dropPlayer(p));
  sock.on('error',()=>dropPlayer(p));
});
/* Tote Verbindungen aufräumen (Render/Free: keine Geister-Spieler) */
setInterval(()=>{
  players.forEach(p=>{
    if(!p.alive){try{p.sock.destroy();}catch(e){}dropPlayer(p);return;}
    p.alive=false;wsFrame(p.sock,0x9,Buffer.alloc(0));
  });
},30000).unref();

server.listen(PORT,()=>console.log('Velocity Rush 3D läuft auf Port '+PORT+' (Multiplayer /ws)'));
