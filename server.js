'use strict';
const http=require('http');
const fs=require('fs');
const path=require('path');
const PORT=process.env.PORT||3000;
const TYPES={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8',
  '.js':'text/javascript; charset=utf-8','.json':'application/json',
  '.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.ico':'image/x-icon'};
const ALLOWED=new Set(['index.html','style.css','app.js','README.md']);
const server=http.createServer((req,res)=>{
  let urlPath=decodeURIComponent((req.url||'/').split('?')[0]);
  if(urlPath==='/')urlPath='/index.html';
  const name=path.basename(urlPath);
  if(!ALLOWED.has(name)){res.writeHead(404,{'Content-Type':'text/plain; charset=utf-8'});res.end('Nicht gefunden');return;}
  fs.readFile(path.join(__dirname,name),(err,data)=>{
    if(err){res.writeHead(404);res.end('Nicht gefunden');return;}
    res.writeHead(200,{'Content-Type':TYPES[path.extname(name)]||'application/octet-stream',
      'Cache-Control':'public, max-age=300'});
    res.end(data);
  });
});
server.listen(PORT,()=>console.log('Velocity Rush 3D läuft auf Port '+PORT));
