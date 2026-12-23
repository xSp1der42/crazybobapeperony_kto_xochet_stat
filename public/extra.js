const $=id=>document.getElementById(id);
const TIERS=[['S','#ff6b6b'],['A','#ffa94d'],['B','#ffd43b'],['C','#8ce99a'],['D','#74c0fc']];
const NAME=Object.fromEntries(HEROES);
const load=k=>{try{return JSON.parse(localStorage.getItem(k))}catch(e){return null}};
const keep=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
let role,ws,room,key,players=0,S={mode:'wait'};
let H=load('extra-host')||{mode:'tier',placed:{},live:false,i:0},history=[],sel=null,slides=[];

/* картинки хранятся в браузере ведущего (IndexedDB) */
const db=new Promise((ok,no)=>{const r=indexedDB.open('extra',1);r.onupgradeneeded=()=>r.result.createObjectStore('s');r.onsuccess=()=>ok(r.result);r.onerror=no});
const saveSlides=async()=>(await db).transaction('s','readwrite').objectStore('s').put(slides,'all');
const loadSlides=async()=>{const d=await db;return new Promise(ok=>{const r=d.transaction('s').objectStore('s').get('all');r.onsuccess=()=>ok(r.result||[])})};

/* ---------- отрисовка ---------- */
const img=id=>`<img class="h${S.sel===id?' sel':''}" data-id="${id}" alt="${NAME[id]}" title="${NAME[id]}" src="https://cdn.cloudflare.steamstatic.com/apps/dota2/images/dota_react/heroes/${id}.png">`;
function render(){
 const g=S.mode==='guess';
 $('tier').hidden=S.mode!=='tier';$('guess').hidden=S.mode==='tier';
 if(S.mode==='tier'){
  const used=Object.values(S.placed).flat();
  $('rows').innerHTML=TIERS.map(([n,c],t)=>`<div class="row" data-t="${t}"><b style="background:${c}">${n}</b><div>${(S.placed[t]||[]).map(img).join('')}</div></div>`).join('');
  $('pool').innerHTML=HEROES.filter(h=>!used.includes(h[0])).map(h=>img(h[0])).join('');
  $('title').textContent='Тир-лист\nгероев Dota 2';
  return;
 }
 $('art').hidden=!(g&&S.img);$('art').src=S.img||'';
 $('wait').textContent=g?(S.img?'':'Картинок пока нет'):'Ждём ведущего…';
 $('title').textContent=g?`Кто это?\nКартинка ${S.n} из ${S.total}\nУгадано: ${S.score}`:'';
 $('answers').innerHTML=(S.options||[]).map((id,i)=>{
  const c=S.revealed?(id===S.correct?'correct':id===S.selected?'wrong':''):id===S.selected?'selected':'';
  return `<button data-a="${id}" class="${c}${role==='host'&&id===S.correct?' key':''}">${'ABCD'[i]}: ${NAME[id]}</button>`}).join('');
}

/* ---------- ведущий ---------- */
const send=m=>ws?.readyState===1&&ws.send(JSON.stringify(m));
const cur=()=>slides[H.i];
function update(){
 keep('extra-host',H);
 const s=cur();
 S=H.mode==='tier'?{mode:'tier',placed:H.placed,sel}:{mode:'guess',img:s?.img,n:s?H.i+1:0,total:slides.length,
  options:s?.options||[],selected:s?.selected,revealed:s?.revealed,correct:s?.hero,score:slides.filter(x=>x.revealed&&x.selected===x.hero).length};
 render();
 const out=!H.live?{mode:'wait'}:{...S,correct:S.revealed?S.correct:null};
 send({type:'state',state:out});
 document.querySelector('.t').hidden=H.mode!=='tier';document.querySelector('.g').hidden=H.mode!=='guess';
 $('live').textContent='Показ игроку: '+(H.live?'вкл':'выкл');$('live').classList.toggle('on',H.live);
 $('hero').value=s?.hero||'';$('reveal').disabled=!s?.selected||s.revealed;
 $('info').textContent=`Код скрыт · игроков: ${players}`;
}
const shuffle=a=>a.map(x=>[Math.random(),x]).sort((a,b)=>a[0]-b[0]).map(x=>x[1]);
function setHero(s,id){
 const wrong=shuffle(HEROES.map(h=>h[0]).filter(h=>h!==id)).slice(0,3);
 Object.assign(s,{hero:id,options:id?shuffle([id,...wrong]):[],selected:null,revealed:false});
}
const clean=t=>t.toLowerCase().replace(/\.[a-z0-9]+$/,'').replace(/[^a-z]/g,'');
async function addFile(f){
 const bmp=await createImageBitmap(f),k=Math.min(1,1100/Math.max(bmp.width,bmp.height));
 const c=Object.assign(document.createElement('canvas'),{width:bmp.width*k,height:bmp.height*k});
 c.getContext('2d').drawImage(bmp,0,0,c.width,c.height);
 const s={img:c.toDataURL('image/jpeg',.82)};
 // если файл назван по герою (pudge.png), ответ подставится сам
 setHero(s,HEROES.find(([id,n])=>clean(f.name)===clean(n)||clean(f.name)===clean(id))?.[0]);
 slides.push(s);
}
function move(tier){
 history.push(JSON.stringify(H.placed));
 for(const t in H.placed)H.placed[t]=H.placed[t].filter(x=>x!==sel);
 if(tier!==null)(H.placed[tier]??=[]).push(sel);
 sel=null;update();
}
$('stage').onclick=e=>{
 if(role!=='host')return;
 const hero=e.target.dataset.id,a=e.target.dataset.a,row=e.target.closest('.row');
 if(a){const s=cur();if(!s.revealed){s.selected=a;saveSlides();update()}return}
 if(H.mode!=='tier')return;
 if(hero&&!sel){sel=hero;return update()}
 if(hero===sel&&hero){sel=null;return update()}
 if(sel&&row)return move(row.dataset.t);
 if(sel&&e.target.closest('#pool'))return move(null);
 if(hero){sel=hero;update()}
};
const sure=(id,fn)=>$(id).onclick=()=>{if(confirm('Точно?'))fn()};
$('undo').onclick=()=>{if(history.length){H.placed=JSON.parse(history.pop());update()}};
sure('reset',()=>{history.push(JSON.stringify(H.placed));H.placed={};sel=null;update()});
sure('del',()=>{slides.splice(H.i,1);H.i=Math.max(0,Math.min(H.i,slides.length-1));saveSlides();update()});
sure('clear',()=>{slides=[];H.i=0;saveSlides();update()});
$('live').onclick=()=>{H.live=!H.live;update()};
$('mTier').onclick=()=>{H.mode='tier';update()};
$('mGuess').onclick=()=>{H.mode='guess';update()};
$('prev').onclick=()=>{H.i=Math.max(0,H.i-1);update()};
$('next').onclick=()=>{H.i=Math.max(0,Math.min(slides.length-1,H.i+1));update()};
$('reveal').onclick=()=>{cur().revealed=true;saveSlides();update()};
$('files').onchange=async e=>{for(const f of e.target.files)await addFile(f);e.target.value='';saveSlides();update()};
$('hero').innerHTML='<option value="">— кто на картинке? —</option>'+HEROES.map(([id,n])=>`<option value="${id}">${n}</option>`).join('');
$('hero').onchange=e=>{if(cur()){setHero(cur(),e.target.value);saveSlides();update()}};
$('copycode').onclick=()=>navigator.clipboard.writeText(room);

/* ---------- связь ---------- */
function enter(r){role=r;document.body.className=r;$('menu').hidden=true;$('dock').hidden=r!=='host';resize()}
function connect(hello,on){
 if(ws){ws.onclose=null;ws.close()}
 const sock=ws=new WebSocket(location.origin.replace(/^http/,'ws'));
 sock.onopen=()=>send(hello());sock.onmessage=e=>on(JSON.parse(e.data));
 sock.onclose=()=>setTimeout(()=>ws===sock&&connect(hello,on),3000);
}
const stop=t=>{ws.onclose=null;ws.close();role=null;$('menu').hidden=false;$('dock').hidden=true;$('status').textContent=t};
$('create').onclick=async()=>{
 const password=$('pass').value,saved=load('extra-room')||{};
 slides=await loadSlides();
 connect(()=>({type:'create',app:'extra',password,room:saved.room,key:saved.key}),m=>{
  if(m.type==='denied')stop(m.reason);
  if(m.type==='created'){room=saved.room=m.room;saved.key=m.key;keep('extra-room',saved);enter('host');update()}
  if(m.type==='count'){players=m.n;update()}
  if(m.type==='replaced')stop('Пульт открыт в другой вкладке.');
 });
};
function join(){
 const id=load('extra-id')||Math.random().toString(36).slice(2);keep('extra-id',id);
 const hello={type:'join',app:'extra',room:$('code').value,id};
 connect(()=>hello,m=>{
  if(m.type==='joined'){enter('viewer');render()}
  if(m.type==='state'){S=m.state;render()}
  if(m.type==='notfound'||m.type==='full'||m.type==='kicked')stop(m.type==='full'?'Игрок уже подключён.':'Комната не найдена. Проверьте код.');
 });
}
$('code').oninput=e=>{e.target.value=e.target.value.replace(/\D/g,'').slice(0,6);if(e.target.value.length===6)join()};
function resize(){
 const h=innerHeight-(role==='host'?150:0);
 $('stage').style.cssText=`top:${h/2}px;transform:translate(-50%,-50%) scale(${Math.min(innerWidth/1920,h/1080)})`;
}
addEventListener('resize',resize);resize();
