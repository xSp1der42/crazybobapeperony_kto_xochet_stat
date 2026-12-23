
// Первый ответ в каждом вопросе — правильный
let questionsData=[];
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
 $('question-text').textContent=S.question?`${S.q+1}. ${S.question}`:'';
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
 Object.assign(S,{q,question:questionsData[q].q,options:a.map(x=>x[0]),correct:a.findIndex(x=>x[1]),selected:null,revealed:false,hidden:[],toast:'',toastId:S.toastId+1});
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
const PLAYER='wwtbam-player',PASS='wwtbam-pass';
const store=(k,v)=>{try{if(v===undefined)return JSON.parse(localStorage.getItem(k));localStorage.setItem(k,JSON.stringify(v))}catch(e){return null}};
const status=t=>$('status').textContent=t;
const send=m=>ws?.readyState===1&&ws.send(JSON.stringify(m));
function enter(r){role=r;document.body.className=r;$('menu').hidden=true;$('dock').hidden=r!=='host';resize()}
// код комнаты скрыт, пока ведущий сам его не покажет
const info=()=>$('info').textContent=`Комната ${showCode?room:'••••••'} · игроков: ${players}`;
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
let hostData=null;
function createRoom(resume){
 if(location.protocol==='file:')return status('Это файл с диска. Миллионер работает на Render или через npm start (localhost:3000).');
 const password=$('pass').value||store(PASS)||'';
 if(!password){$('pass').hidden=false;$('pass').focus();return status('Введите пароль ведущего и нажмите кнопку ещё раз')}
 status('Подключаюсь… (сервер может просыпаться около минуты)');
 const save=store(SAVE);
 hostData=resume?save:null;
 let old=save;
 connect(()=>({type:'create',password,room:hostData?.room,key:hostData?.key,drop:old&&!resume?{room:old.room,key:old.key}:null}),m=>{
  if(m.type==='denied'){store(PASS,'');$('pass').value='';$('pass').hidden=false;return stop(m.reason)}
  if(m.type==='created'){
   store(PASS,password);questionsData=m.questions;room=m.room;old=null;
   const first=role!=='host';enter('host');$('msg').textContent='';
   if(first&&hostData?.S){S=hostData.S;$('campos').value=S.campos;$('camera').classList.toggle('on',S.cam);$('camera').textContent='Место под мою камеру: '+(S.cam?'вкл':'выкл')}
   hostData={room,key:m.key};
   if(S.options.length&&S.question)sync();else loadQuestion(0);
   info();
  }
  if(m.type==='count'){players=m.n;info()}
  if(m.type==='replaced')stop('Пульт открыт в другой вкладке.');
 });
}
const hostKey=()=>hostData?.key;
// один игрок на комнату; свой id нужен, чтобы после обновления страницы вернуться на своё место
const playerId=store('wwtbam-id')||Math.random().toString(36).slice(2);store('wwtbam-id',playerId);
function joinRoom(code){
 room=code.replace(/\D/g,'');
 if(room.length!==6)return status('Код состоит из 6 цифр');
 status('Подключаюсь…');
 connect(()=>({type:'join',room,id:playerId}),m=>{
  if(m.type==='joined'){store(PLAYER,room);status('Ждём ведущего…')}
  if(m.type==='state'){if(role!=='viewer')enter('viewer');S=m.state;render()}
  if(m.type==='full')stop('В этой комнате уже есть игрок.');
  if(m.type==='kicked'){store(PLAYER,'');$('code').value='';stop('Ведущий сменил код. Введите новый.')}
  if(m.type==='notfound'){
   if(role==='viewer')return setTimeout(()=>send({type:'join',room,id:playerId}),3000);
   stop('Комната не найдена. Проверьте код.');$('code').select();
  }
 });
}

/* ---------- кнопки ---------- */
$('create').onclick=()=>createRoom(false);
$('resume').onclick=()=>createRoom(true);
$('resume').hidden=!store(SAVE);
$('newcode').onclick=()=>send({type:'newcode'});
$('code').oninput=e=>{
 const v=e.target.value.replace(/\D/g,'').slice(0,6);e.target.value=v;
 status(v?`Введено цифр: ${v.length} из 6`:'');
 if(v.length===6)joinRoom(v);
};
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
$('pass').onkeydown=e=>{if(e.key==='Enter')createRoom(false)};
$('copy').onclick=()=>copy(location.origin,'Ссылка скопирована (код в ней не содержится)');
$('copycode').onclick=()=>copy(room,'Код скопирован, отправьте его стримеру в личные сообщения');
$('showcode').onclick=e=>{showCode=!showCode;e.target.textContent=showCode?'Скрыть код':'Показать код';info()};
$('camera').onclick=e=>{S.cam=!S.cam;e.target.textContent='Место под мою камеру: '+(S.cam?'вкл':'выкл');e.target.classList.toggle('on',S.cam);sync()};
$('code').onkeydown=e=>{if(e.key==='Enter')joinRoom(e.target.value)};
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
if(/^\d{6}$/.test(lastRoom)){$('code').value=lastRoom;joinRoom(lastRoom)}
