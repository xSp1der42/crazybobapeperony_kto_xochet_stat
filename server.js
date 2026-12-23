const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto');
const {WebSocketServer}=require('ws');
const FILES={'/':['index.html','text/html'],'/style.css':['style.css','text/css'],'/script.js':['script.js','text/javascript']};
const server=http.createServer((req,res)=>{
 const f=FILES[req.url.split('?')[0]];
 if(!f){res.writeHead(404);return res.end('Not found')}
 res.writeHead(200,{'Content-Type':f[1]+'; charset=utf-8','Cache-Control':'no-cache'});
 fs.createReadStream(path.join(__dirname,'public',f[0])).pipe(res);
});
const rooms=new Map();
const ABC='ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const send=(ws,m)=>ws?.readyState===1&&ws.send(JSON.stringify(m));
const count=r=>send(r.host,{type:'count',n:r.players.size});
new WebSocketServer({server,maxPayload:16384}).on('connection',ws=>{
 let room,fails=0;
 ws.alive=true;ws.on('pong',()=>ws.alive=true);ws.on('error',()=>{});
 ws.on('message',data=>{
  let m;try{m=JSON.parse(data)}catch{return}
  if(!m)return;
  if(m.type==='create'){
   let code=/^[A-Z0-9]{5}$/.test(m.room)?m.room:Array.from({length:5},()=>ABC[crypto.randomInt(ABC.length)]).join('');
   let r=rooms.get(code);
   if(r&&r.key!==m.key)return;
   if(!r)rooms.set(code,r={key:typeof m.key==='string'?m.key:crypto.randomUUID(),players:new Set(),state:null});
   if(r.host&&r.host!==ws)send(r.host,{type:'replaced'});
   r.host=ws;room=r;send(ws,{type:'created',room:code,key:r.key});count(r);
  }else if(m.type==='join'){
   const r=rooms.get(m.room);
   if(!r){if(++fails>10)return ws.close();return send(ws,{type:'notfound'})}
   room=r;r.players.add(ws);send(ws,{type:'joined'});
   if(r.state)send(ws,{type:'state',state:r.state});
   count(r);
  }else if(m.type==='state'&&room&&room.host===ws){
   room.state=m.state;room.players.forEach(p=>send(p,{type:'state',state:m.state}));
  }
 });
 ws.on('close',()=>{
  if(!room)return;
  if(room.players.delete(ws))count(room);
 });
});
// пинг раз в 25 секунд, чтобы не рвались соединения
setInterval(()=>rooms.forEach(r=>[r.host,...r.players].forEach(ws=>{
 if(!ws||ws.readyState!==1)return;
 if(!ws.alive)return ws.terminate();
 ws.alive=false;ws.ping();send(ws,{type:'ping'});
})),25000);
server.listen(process.env.PORT||3000,'0.0.0.0');
