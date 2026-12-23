const NAME=Object.fromEntries(HEROES);
const cfg=load('guess-cfg')||{title:'Кто это?',score:true,i:0};
let slides=[];
const db=new Promise((ok,no)=>{const r=indexedDB.open('extra',1);r.onupgradeneeded=()=>r.result.createObjectStore('s');r.onsuccess=()=>ok(r.result);r.onerror=no});
const save=async()=>{keep('guess-cfg',cfg);(await db).transaction('s','readwrite').objectStore('s').put(slides,'all')};
// переносит картинки из прежней версии
const upgrade=s=>s.opts?s:{img:s.img,q:'',opts:[0,1,2,3].map(i=>NAME[s.options?.[i]]||''),right:s.options?.includes(s.hero)?s.options.indexOf(s.hero):null,selected:null,revealed:false};
async function init(){const d=await db;slides=await new Promise(ok=>{const r=d.transaction('s').objectStore('s').get('all');r.onsuccess=()=>ok((r.result||[]).map(upgrade))})}
const ready=s=>s&&s.right!==null&&s.opts.every(o=>o.trim());
const esc=t=>String(t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

function view(S){
 $('art').hidden=!S.img;if(S.img)$('art').src=S.img;
 $('wait').textContent=S.img?'':S.note||'Ждём ведущего…';
 $('title').textContent=S.img?`${S.title}\n${S.n} из ${S.total}${S.score===null?'':`\nУгадано: ${S.score}`}`:'';
 $('answers').innerHTML=(S.opts||[]).map((o,i)=>{
  const c=S.revealed?(i===S.right?'correct':i===S.selected?'wrong':''):i===S.selected?'selected':'';
  return `<button data-a="${i}" class="${c}${role==='host'&&i===S.right?' key':''}">${'ABCD'[i]}: ${esc(o)}</button>`}).join('');
}
function host(){
 const s=slides[cfg.i];
 const S=ready(s)?{img:s.img,title:s.q||cfg.title,n:cfg.i+1,total:slides.length,opts:s.opts,right:s.right,selected:s.selected,revealed:s.revealed,
  score:cfg.score?slides.filter(x=>x.revealed&&x.selected===x.right).length:null}
  :{note:slides.length?`Картинка ${cfg.i+1} не настроена: нажмите «Настроить»`:'Нажмите «Настроить» и добавьте картинки'};
 view(S);publish(!ready(s)?{wait:true}:{...S,right:s.revealed?s.right:null});
 $('reveal').disabled=!ready(s)||s.selected===null||s.revealed;
}

/* ---------- редактор (виден только ведущему) ---------- */
function list(){
 $('list').innerHTML=slides.map((s,n)=>`<div class="item" data-n="${n}"><img src="${s.img}" alt=""><div>
  <input data-f="q" placeholder="Свой вопрос (необязательно)" value="${esc(s.q)}">
  ${s.opts.map((o,i)=>`<span><input type="radio" name="r${n}" data-right="${i}" ${s.right===i?'checked':''} title="Правильный"><input data-opt="${i}" list="heroes" placeholder="Вариант ${'ABCD'[i]}" value="${esc(o)}"></span>`).join('')}
  <span><button data-do="up">↑ Раньше</button><button data-do="down">↓ Позже</button><button data-do="fill">Дозаполнить героями</button><button data-do="mix">Перемешать варианты</button><button data-do="del">Удалить</button></span>
 </div></div>`).join('')||'<p>Картинок пока нет.</p>';
}
const reset=s=>Object.assign(s,{selected:null,revealed:false});
$('list').oninput=e=>{
 const s=slides[e.target.closest('.item')?.dataset.n],d=e.target.dataset;if(!s)return;
 if(d.f)s.q=e.target.value;
 if(d.opt){s.opts[d.opt]=e.target.value;reset(s)}
 if(d.right){s.right=+d.right;reset(s)}
 save();
};
$('list').onclick=e=>{
 const act=e.target.dataset.do;if(!act)return;
 const n=+e.target.closest('.item').dataset.n,s=slides[n];
 if(act==='up'&&n)[slides[n-1],slides[n]]=[s,slides[n-1]];
 if(act==='down'&&n<slides.length-1)[slides[n+1],slides[n]]=[s,slides[n+1]];
 if(act==='del'&&confirm('Удалить картинку?'))slides.splice(n,1);
 if(act==='fill'){s.opts=s.opts.map(o=>{if(o.trim())return o;let x;do x=HEROES[Math.floor(Math.random()*HEROES.length)][1];while(s.opts.includes(x));return x});reset(s)}
 if(act==='mix'){const a=s.opts.map((o,i)=>[Math.random(),o,i===s.right]).sort((x,y)=>x[0]-y[0]);s.opts=a.map(x=>x[1]);s.right=s.right===null?null:a.findIndex(x=>x[2]);reset(s)}
 cfg.i=Math.max(0,Math.min(cfg.i,slides.length-1));save();list();
};
const clean=t=>t.toLowerCase().replace(/\.[a-z0-9]+$/,'').replace(/[^a-zа-яё0-9]/g,'');
$('files').onchange=async e=>{
 for(const f of e.target.files){
  const bmp=await createImageBitmap(f),k=Math.min(1,1100/Math.max(bmp.width,bmp.height));
  const c=Object.assign(document.createElement('canvas'),{width:bmp.width*k,height:bmp.height*k});
  c.getContext('2d').drawImage(bmp,0,0,c.width,c.height);
  const hero=HEROES.find(h=>clean(f.name)===clean(h[1]))?.[1];
  slides.push({img:c.toDataURL('image/jpeg',.82),q:'',opts:[hero||'','','',''],right:hero?0:null,selected:null,revealed:false});
 }
 e.target.value='';save();list();
};
$('edit').onclick=()=>{$('editor').hidden=false;$('gtitle').value=cfg.title;$('showscore').checked=cfg.score;list()};
$('close').onclick=()=>{$('editor').hidden=true;host()};
$('gtitle').oninput=e=>{cfg.title=e.target.value;save()};
$('showscore').onchange=e=>{cfg.score=e.target.checked;save()};
$('clear').onclick=()=>{if(confirm('Удалить все картинки?')){slides=[];cfg.i=0;save();list()}};
$('export').onclick=()=>{
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({cfg,slides})]));a.download='ugadaika.json';a.click();
};
$('import').onchange=async e=>{
 try{const d=JSON.parse(await e.target.files[0].text());slides=d.slides.map(upgrade);Object.assign(cfg,d.cfg);save();list()}catch(x){alert('Не удалось прочитать файл')}
 e.target.value='';
};
$('heroes').innerHTML=HEROES.map(h=>`<option value="${esc(h[1])}">`).join('');

const go=d=>{cfg.i=Math.max(0,Math.min(slides.length-1,cfg.i+d));save();host()};
$('prev').onclick=()=>go(-1);$('next').onclick=()=>go(1);
$('reveal').onclick=()=>{slides[cfg.i].revealed=true;save();host()};
$('retry').onclick=()=>{if(slides[cfg.i]){reset(slides[cfg.i]);save();host()}};
$('answers').onclick=e=>{const a=e.target.dataset.a,s=slides[cfg.i];if(role==='host'&&a!==undefined&&!s.revealed){s.selected=+a;save();host()}};
startShow({init,host,view});
