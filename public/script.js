
// Первый ответ в каждом вопросе — правильный
const questionsData = [
["Какой город считается родиной турнира The International 2011?","Кёльн","Сиэтл","Шанхай","Франкфурт"],
["Какой герой Dota 2 изначально был известен под именем Nevermore?","Shadow Fiend","Shadow Demon","Night Stalker","Spectre"],
["Какой герой имеет врождённую способность, связанную с накоплением интеллекта после убийства?","Silencer","Pudge","Legion Commander","Slark"],
["Какой из этих героев не может самостоятельно создавать иллюзии обычными способностями?","Sniper","Chaos Knight","Terrorblade","Phantom Lancer"],
["Какой герой может использовать способность Meat Hook для притягивания юнита?","Pudge","Tusk","Magnus","Marci"],
["Какая планета Солнечной системы находится ближе всех к Солнцу?","Меркурий","Земля","Марс","Венера"],
["Какой артефакт пассивно даёт эффект Spell Block?","Linken's Sphere","Lotus Orb","Eternal Shroud","Pipe of Insight"],
["Какой герой может создавать копию вражеского героя благодаря Aghanim's Scepter?","Morphling","Rubick","Invoker","Pugna"],
["Какой герой наносит чистый урон по области при получении атак по себе?","Axe","Timbersaw","Bristleback","Centaur Warrunner"],
["Какой герой получил способность Mischief после добавления в игру?","Monkey King","Pangolier","Hoodwink","Snapfire"],
["Какая команда стала первым двукратным чемпионом The International?","OG","Team Liquid","Natus Vincere","Team Spirit"],
["Кто на профессиональной сцене искал варды на Сларке без ультимейта на пятом уровне?","Daxak","Fng","RAMZES666","Malr1ne"],
["Какая способность Techies позволяла взрывать невидимые мины дистанционно в старой Доте?","Remote Mines","Stasis Trap","Proximity Mines","Blast Off!"],
["Как назывался предмет в оригинальной DotA, ставший прототипом нынешнего Аганима?","Ultimate Scepter","Aghanim's Rod","Staff of Wizardry","Mystic Staff"],
["Какую команду OG победила в гранд-финале The International 2018 со счётом 3:2?","PSG.LGD","Evil Geniuses","Team Liquid","Virtus.pro"]
].map(([q,...answers])=>({q,answers}));

const moneyLadder=["500","1 000","2 000","3 000","5 000","10 000","15 000","25 000","50 000","100 000","200 000","400 000","800 000","1 500 000","3 000 000"];
const $=id=>document.getElementById(id);
const SAVE='wwtbam-save';
const fresh=()=>({q:0,options:[],correct:-1,selected:null,revealed:false,hidden:[],used:[],toast:'',toastId:0,cam:false,campos:'small'});
let S=fresh(),role=null,room='',ws,players=0,showCode=false,shown={},toastTimer;
const shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const replay=el=>{el.classList.remove('enter');void el.offsetWidth;el.classList.add('enter')};

/* ---------- отрисовка (общая для ведущего и игрока) ---------- */
function render(){
 const el=$('ladder');
 if(!el.children.length)for(let i=14;i>=0;i--)el.insertAdjacentHTML('beforeend',`<div id="ladder-${i}"><b>${i+1}</b><span>◆</span><em>${moneyLadder[i]} ₽</em></div>`);
 for(let i=0;i<15;i++)$(`ladder-${i}`).className=`row${[4,9,14].includes(i)?' safe':''}${i<S.q?' done':''}${i===S.q?' current':''}`;
 $('marker').style.transform=`translateY(${(14-S.q)*63.4}px)`;
 const key=S.q+S.options.join('|'),isNew=key!==shown.key;
 $('question-text').textContent=`${S.q+1}. ${questionsData[S.q].q}`;
 if(isNew)replay($('question-text'));
 S.options.forEach((text,i)=>{
  const b=$(`ans-${i}`),c=b.classList;
  b.querySelector('.text').textContent=text;
  c.toggle('hidden',S.hidden.includes(i));
  c.toggle('selected',!S.revealed&&S.selected===i);
  c.toggle('correct',S.revealed&&S.correct===i);
  c.toggle('wrong',S.revealed&&S.selected===i&&S.correct!==i);
  c.toggle('answer-key',role==='host'&&S.correct===i);
  if(isNew)replay(b);
  if(S.selected!==null||S.hidden.length)c.remove('enter');
 });
 ['50','call','chat'].forEach(n=>$('btn-'+n).classList.toggle('used',S.used.includes(n)));
 if(S.toastId!==shown.toastId){
  $('toast').textContent=S.toast;$('toast').classList.toggle('on',!!S.toast);
  clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('on'),4000);
 }
 $('cam2').hidden=!S.cam;$('cam2').className='cam cam2 '+S.campos;
 $('stage').classList.toggle('bigcam',S.cam&&S.campos==='big');
 shown={key,toastId:S.toastId};
}

/* ---------- логика игры (только ведущий) ---------- */
// игрок не получает номер правильного ответа до вскрытия
const publicState=()=>({...S,correct:S.revealed?S.correct:-1});
function sync(){
 render();
 $('reveal').disabled=S.selected===null||S.revealed;
 $('reveal').title=S.selected===null?'Сначала выберите ответ':'';
 $('prev').disabled=S.q===0;$('next').disabled=S.q===questionsData.length-1;
 send({type:'state',state:publicState()});
 try{localStorage.setItem(SAVE,JSON.stringify({room,key:hostKey(),S}))}catch(e){}
}
function loadQuestion(q){
 const a=shuffle(questionsData[q].answers.map((t,i)=>[t,i===0]));
 Object.assign(S,{q,options:a.map(x=>x[0]),correct:a.findIndex(x=>x[1]),selected:null,revealed:false,hidden:[],toast:'',toastId:S.toastId+1});
 sync();
}
function selectAnswer(i){
 if(S.revealed||S.hidden.includes(i))return;
 S.selected=i;sync();
}
function revealAnswer(){
 if(S.selected===null||S.revealed)return;
 S.revealed=true;sync();
}
const nextQuestion=()=>{if(S.q<questionsData.length-1)loadQuestion(S.q+1)};
const prevQuestion=()=>{if(S.q>0)loadQuestion(S.q-1)};
function restartGame(){S.used=[];loadQuestion(0)}
function lifeline(n){
 if(S.used.includes(n)||S.revealed)return;
 S.used.push(n);
 if(n==='50'){
  S.hidden=shuffle([0,1,2,3].filter(i=>i!==S.correct)).slice(0,2);
  if(S.hidden.includes(S.selected))S.selected=null;
 }else{S.toast=n==='call'?'Звонок другу':'Помощь зала';S.toastId++}
 sync();
}

/* ---------- комната ---------- */
const PLAYER='wwtbam-player';
const store=(k,v)=>{try{if(v===undefined)return JSON.parse(localStorage.getItem(k));localStorage.setItem(k,JSON.stringify(v))}catch(e){return null}};
const status=t=>$('status').textContent=t;
const send=m=>ws?.readyState===1&&ws.send(JSON.stringify(m));
function enter(r){role=r;document.body.className=r;$('menu').hidden=true;$('dock').hidden=r!=='host';resize()}
// код комнаты скрыт, пока ведущий сам его не покажет
const info=()=>$('info').textContent=`Комната ${showCode?room:'•••••'} · игроков: ${players}`;
function stop(text){ws.onclose=null;ws.close();role=null;$('menu').hidden=false;$('dock').hidden=true;status(text)}
function connect(hello,onMessage){
 if(ws){ws.onclose=null;ws.close()}
 const sock=ws=new WebSocket(location.origin.replace(/^http/,'ws'));
 sock.onopen=()=>send(hello());
 sock.onmessage=e=>onMessage(JSON.parse(e.data));
 sock.onclose=()=>{
  status('Нет связи с сервером, пробую снова…');$('msg').textContent='Нет связи, переподключаюсь…';
  setTimeout(()=>ws===sock&&connect(hello,onMessage),2000);
 };
}
function createRoom(){
 status('Создаю комнату… (бесплатный сервер может просыпаться около минуты)');
 let save=store(SAVE);
 connect(()=>({type:'create',room:save?.room,key:save?.key}),m=>{
  if(m.type==='created'){
   room=m.room;const first=role!=='host';enter('host');$('msg').textContent='';
   if(first&&save?.S){S=save.S;$('campos').value=S.campos;$('camera').classList.toggle('on',S.cam);$('camera').textContent='Место под мою камеру: '+(S.cam?'вкл':'выкл')}
   save={room,key:m.key};
   if(S.options.length)sync();else loadQuestion(0);
   info();
  }
  if(m.type==='count'){players=m.n;info()}
  if(m.type==='replaced')stop('Пульт открыт в другой вкладке.');
 });
 hostKey=()=>save?.key;
}
let hostKey=()=>null;
function joinRoom(code){
 room=code.trim().toUpperCase();
 if(room.length!==5)return status('Введите код из 5 символов');
 status('Подключаюсь…');
 connect(()=>({type:'join',room}),m=>{
  if(m.type==='joined'){store(PLAYER,room);status('Ждём ведущего…')}
  if(m.type==='state'){if(role!=='viewer')enter('viewer');S=m.state;render()}
  if(m.type==='notfound'){
   // после перезапуска сервера ждём, пока ведущий вернёт комнату
   if(role==='viewer')return setTimeout(()=>send({type:'join',room}),2000);
   $('code').value='';stop('Комната не найдена. Проверьте код.');
  }
 });
}

/* ---------- кнопки ---------- */
$('create').onclick=createRoom;
$('join').onclick=()=>joinRoom($('code').value);
[0,1,2,3].forEach(i=>$(`ans-${i}`).onclick=()=>role==='host'&&selectAnswer(i));
['50','call','chat'].forEach(n=>$('btn-'+n).onclick=()=>role==='host'&&lifeline(n));
$('reveal').onclick=revealAnswer;$('next').onclick=nextQuestion;$('prev').onclick=prevQuestion;
let armed;
$('restart').onclick=e=>{
 const b=e.target;
 if(armed){clearTimeout(armed);armed=null;b.textContent='Заново';return restartGame()}
 b.textContent='Точно? Нажмите ещё раз';armed=setTimeout(()=>{armed=null;b.textContent='Заново'},3000);
};
const copy=(text,done)=>navigator.clipboard.writeText(text).then(()=>$('msg').textContent=done,()=>$('msg').textContent='Не удалось скопировать');
$('copy').onclick=()=>copy(location.origin,'Ссылка скопирована (код в ней не содержится)');
$('copycode').onclick=()=>copy(room,'Код скопирован, отправьте его стримеру в личные сообщения');
$('showcode').onclick=e=>{showCode=!showCode;e.target.textContent=showCode?'Скрыть код':'Показать код';info()};
$('camera').onclick=e=>{S.cam=!S.cam;e.target.textContent='Место под мою камеру: '+(S.cam?'вкл':'выкл');e.target.classList.toggle('on',S.cam);sync()};
$('code').onkeydown=e=>e.key==='Enter'&&joinRoom(e.target.value);
$('campos').value='small';
$('campos').onchange=e=>{S.campos=e.target.value;sync()};
const canvas=$('snow'),ctx=canvas.getContext('2d');
let flakes=[];
function resize(){
 const h=innerHeight-(role==='host'?150:0);
 $('stage').style.top=h/2+'px';
 $('stage').style.transform=`translate(-50%,-50%) scale(${Math.min(innerWidth/1920,h/1080)})`;
 canvas.width=innerWidth;canvas.height=innerHeight;
 flakes=Array.from({length:90},()=>({x:Math.random()*innerWidth,y:Math.random()*innerHeight,r:Math.random()*1.8+.6,s:Math.random()*.7+.3}));
}
addEventListener('resize',resize);resize();
(function snow(){
 ctx.clearRect(0,0,canvas.width,canvas.height);ctx.fillStyle='#dff2ff';ctx.beginPath();
 for(const f of flakes){
  f.y+=f.s;f.x+=Math.sin(f.y*.012)*.4;
  if(f.y>canvas.height){f.y=-5;f.x=Math.random()*canvas.width}
  ctx.moveTo(f.x+f.r,f.y);ctx.arc(f.x,f.y,f.r,0,7);
 }
 ctx.fill();requestAnimationFrame(snow);
})();
render();
const lastRoom=store(PLAYER);
if(lastRoom){$('code').value=lastRoom;joinRoom(lastRoom)}
