const TIERS=[['S','#ff6b6b'],['A','#ffa94d'],['B','#ffd43b'],['C','#8ce99a'],['F','#74c0fc']];
const NAME=Object.fromEntries(HEROES);
let placed=load('tier-placed')||{},sel=null,history=[];
const img=(id,s)=>`<img class="h${s===id?' sel':''}" data-id="${id}" alt="${NAME[id]}" title="${NAME[id]}" src="https://cdn.cloudflare.steamstatic.com/apps/dota2/images/dota_react/heroes/${id}.png">`;
// самый крупный размер иконки, при котором все n помещаются в W×H
function fit(el,n,W,H){
 let s=170;
 while(s>40&&Math.floor(W/(s+2))*Math.floor(H/(s*.5625+2))<n)s-=2;
 el.style.setProperty('--w',s+'px');
}
function view(S){
 const p=S.placed||{},used=Object.values(p).flat();
 $('board').hidden=!!S.wait;$('title').textContent=S.wait?'Ждём ведущего…':'';
 $('rows').innerHTML=TIERS.map(([n,c],t)=>`<div class="row" data-t="${t}"><b style="background:${c}">${n}</b><div>${(p[t]||[]).map(id=>img(id,S.sel)).join('')}</div></div>`).join('');
 $('pool').innerHTML=HEROES.filter(h=>!used.includes(h[0])).map(h=>img(h[0],S.sel)).join('');
 [...$('rows').children].forEach((row,t)=>fit(row,(p[t]||[]).length,1346,100));
 fit($('pool'),HEROES.length-used.length,1874,494);
}
function host(){keep('tier-placed',placed);view({placed,sel});publish({placed,sel})}
function move(t){
 history.push(JSON.stringify(placed));
 for(const k in placed)placed[k]=placed[k].filter(x=>x!==sel);
 if(t!==null)(placed[t]??=[]).push(sel);
 sel=null;host();
}
$('stage').onclick=e=>{
 if(role!=='host')return;
 const id=e.target.dataset.id,row=e.target.closest('.row');
 if(sel&&id!==sel&&row)return move(row.dataset.t);
 if(sel&&id!==sel&&e.target.closest('#pool'))return move(null);
 if(id){sel=sel===id?null:id;host()}
};
$('undo').onclick=()=>{if(history.length){placed=JSON.parse(history.pop());host()}};
$('reset').onclick=()=>{if(confirm('Очистить тир-лист?')){history.push(JSON.stringify(placed));placed={};sel=null;host()}};
startShow({host,view});
