const $=id=>document.getElementById(id);
const LOCAL=location.protocol==='file:';
const load=k=>{try{return JSON.parse(localStorage.getItem(k))}catch(e){return null}};
const keep=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
const APP=location.pathname.includes('guess')?'guess':'tier';
let role,ws,room,key,players=0,live=false,showCode=false;
const send=m=>ws?.readyState===1&&ws.send(JSON.stringify(m));
const publish=state=>send({type:'state',state:live?state:{wait:true}});
const msg=t=>$('msg').textContent=t;
function info(){
 $('info').textContent=LOCAL?'Проверка с диска: игрок не подключится':`Комната ${showCode?room:'••••••'} · игроков: ${players}`;
 $('showcode').textContent=showCode?'Скрыть код':'Показать код';
 $('live').textContent='Показ игроку: '+(live?'вкл':'выкл');$('live').classList.toggle('on',live);
}
function resize(){
 const h=innerHeight-(role==='host'?120:0);
 $('stage').style.cssText=`top:${h/2}px;transform:translate(-50%,-50%) scale(${Math.min(innerWidth/1920,h/1080)})`;
}
function enter(r){role=r;document.body.className=r;$('menu').hidden=true;$('dock').hidden=r!=='host';resize()}
const status=t=>$('status').textContent=t;
const stop=t=>{ws.onclose=null;ws.close();role=null;$('menu').hidden=false;$('dock').hidden=true;status(t)};
function connect(hello,on){
 if(ws){ws.onclose=null;ws.close()}
 const sock=ws=new WebSocket(location.origin.replace(/^http/,'ws'));
 sock.onopen=()=>send(hello());sock.onmessage=e=>on(JSON.parse(e.data));
 sock.onclose=()=>{status('Нет связи с сервером, пробую снова…');msg('Нет связи, переподключаюсь…');setTimeout(()=>ws===sock&&connect(hello,on),3000)};
}
// hooks: host() при входе ведущего и изменениях, view(state) у игрока
function startShow(hooks){
 const ROOM=APP+'-room';
 async function create(resume){
  await hooks.init?.();
  if(LOCAL){enter('host');info();msg('Код и ссылка появятся, когда откроете сайт на Render');return hooks.host()}
  const password=$('pass').value||load('wwtbam-pass')||'';
  if(!password){$('pass').hidden=false;$('pass').focus();return status('Введите пароль ведущего и нажмите кнопку ещё раз')}
  status('Подключаюсь… (сервер может просыпаться около минуты)');
  const old=load(ROOM);
  let mine=resume?old:null,drop=resume?null:old;
  connect(()=>({type:'create',app:APP,password,room:mine?.room,key:mine?.key,drop}),m=>{
   if(m.type==='denied'){keep('wwtbam-pass','');$('pass').value='';$('pass').hidden=false;stop(m.reason)}
   if(m.type==='created'){
    keep('wwtbam-pass',password);room=m.room;mine={room,key:m.key};drop=null;keep(ROOM,mine);
    enter('host');info();msg('');hooks.host();
   }
   if(m.type==='count'){players=m.n;info()}
   if(m.type==='replaced')stop('Пульт открыт в другой вкладке.');
  });
 }
 $('create').onclick=()=>create(false);
 $('resume').onclick=()=>create(true);
 $('resume').hidden=LOCAL||!load(ROOM);
 $('pass').onkeydown=e=>{if(e.key==='Enter')create(false)};
 function join(code){
  const id=load('extra-id')||Math.random().toString(36).slice(2);keep('extra-id',id);
  const hello={type:'join',app:APP,room:code,id};
  connect(()=>hello,m=>{
   if(m.type==='joined'){keep(APP+'-player',code);enter('viewer');hooks.view({wait:true})}
   if(m.type==='state')hooks.view(m.state);
   if(m.type==='full')stop('Игрок уже подключён.');
   if(m.type==='kicked'){keep(APP+'-player','');$('code').value='';stop('Ведущий сменил код. Введите новый.')}
   if(m.type==='notfound'){
    if(role==='viewer')return setTimeout(()=>send(hello),3000);
    stop('Комната не найдена. Проверьте код.');$('code').select();
   }
  });
 }
 $('code').oninput=e=>{
  const code=e.target.value=e.target.value.replace(/\D/g,'').slice(0,6);
  status(code?`Введено цифр: ${code.length} из 6`:'');
  if(code.length!==6)return;
  if(LOCAL)return status('Для входа по коду откройте сайт на Render, а не файл с диска');
  join(code);
 };
 const copy=(text,done)=>LOCAL?msg('Код и ссылка работают только на Render'):navigator.clipboard.writeText(text).then(()=>msg(done),()=>msg('Не удалось скопировать'));
 $('link').onclick=()=>copy(location.origin+location.pathname,'Ссылка скопирована (без кода)');
 $('copycode').onclick=()=>copy(room,'Код скопирован, отправьте стримеру в личные сообщения');
 $('showcode').onclick=()=>{showCode=!showCode;info()};
 $('newcode').onclick=()=>{if(!LOCAL&&confirm('Сменить код и отключить игрока?'))send({type:'newcode'})};
 $('live').onclick=()=>{live=!live;info();hooks.host()};
 addEventListener('resize',resize);resize();
 const last=load(APP+'-player');
 if(!LOCAL&&last){$('code').value=last;join(last)}
}
