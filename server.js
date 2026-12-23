const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto');
const {WebSocketServer}=require('ws');
const questions=require('./questions');
const PASSWORD=process.env.HOST_PASSWORD;
const newCode=()=>{let c;do c=String(crypto.randomInt(100000,1000000));while(rooms.has(c));return c};
const fails=new Map();setInterval(()=>fails.clear(),600000); // защита от перебора
const FILES={'/':['index.html','text/html'],'/style.css':['style.css','text/css'],'/script.js':['script.js','text/javascript'],
 '/tier':['tier.html','text/html'],
 '/guess':['guess.html','text/html'],
 '/extra.css':['extra.css','text/css'],
 '/common.js':['common.js','text/javascript'],
 '/tier.js':['tier.js','text/javascript'],
 '/guess.js':['guess.js','text/javascript'],
 '/heroes.js':['heroes.js','text/javascript']};
const server=http.createServer((req,res)=>{
 const f=FILES[req.url.split('?')[0]];
 if(!f){res.writeHead(404);return res.end('Not found')}
 res.writeHead(200,{'Content-Type':f[1]+'; charset=utf-8','Cache-Control':'no-cache'});
 fs.createReadStream(path.join(__dirname,'public',f[0])).pipe(res);
});
const rooms=new Map();
const send=(ws,m)=>ws?.readyState===1&&ws.send(JSON.stringify(m));
const count=r=>send(r.host,{type:'count',n:r.players.size});
new WebSocketServer({server,maxPayload:4e6}).on('connection',(ws,req)=>{
 let room;
 const ip=String(req.headers['x-forwarded-for']||req.socket.remoteAddress).split(',')[0];
 ws.alive=true;ws.on('pong',()=>ws.alive=true);ws.on('error',()=>{});
 ws.on('message',data=>{
  let m;try{m=JSON.parse(data)}catch{return}
  if(!m)return;
  const kick=r=>{r.players.forEach(p=>send(p,{type:'kicked'}));r.players.clear()};
  if(m.type==='create'){
   const tries=fails.get(ip)||0;
   if(!PASSWORD)return send(ws,{type:'denied',reason:'На сервере не задан HOST_PASSWORD (Render → Environment).'});
   if(tries>30||m.password!==PASSWORD){fails.set(ip,tries+1);return send(ws,{type:'denied',reason:'Неверный пароль ведущего.'})}
   const old=m.drop&&rooms.get(m.drop.room);
   if(old&&old.key===m.drop.key){kick(old);rooms.delete(m.drop.room)}
   let code=/^\d{6}$/.test(m.room)?m.room:newCode();
   let r=rooms.get(code);
   if(r&&r.key!==m.key){code=newCode();r=null}
   if(!r)rooms.set(code,r={code,key:typeof m.key==='string'?m.key:crypto.randomUUID(),players:new Set(),state:null});
   if(r.host&&r.host!==ws)send(r.host,{type:'replaced'});
   r.app=m.app||'main';r.host=ws;room=r;send(ws,{type:'created',room:r.code,key:r.key,questions});count(r);
  }else if(m.type==='newcode'&&room&&room.host===ws){
   kick(room);rooms.delete(room.code);room.code=newCode();rooms.set(room.code,room);
   send(ws,{type:'created',room:room.code,key:room.key,questions});count(room);
  }else if(m.type==='join'){
   const tries=fails.get(ip)||0;
   if(tries>30)return ws.close();
   const r=rooms.get(m.room);
   if(!r||r.app!==(m.app||'main')){fails.set(ip,tries+1);return send(ws,{type:'notfound'})}
   for(const p of r.players)if(p.playerId===m.id&&p!==ws){r.players.delete(p);p.terminate()}
   if(r.players.size&&!r.players.has(ws))return send(ws,{type:'full'});
   ws.playerId=m.id;room=r;r.players.add(ws);send(ws,{type:'joined'});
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
