(()=>{
'use strict';
const $=id=>document.getElementById(id),{rows,common,map} = JSON.parse($('districtData').textContent),
 names=JSON.parse($('local').textContent).areas.map(a=>a.name),
 norm=s=>s.normalize('NFKC').replace(/[〒\s−-]/g,'').replace(/ヶ/g,'ケ').replace(/[ァ-ヶ]/g,x=>String.fromCharCode(x.charCodeAt(0)-96)).toLowerCase();
 function bind(rows,menu,filter,sel,reset){
  const opt=(v,t)=>{const o=document.createElement('option');o.value=v;o.textContent=t;return o;};
  const clear=s=>{while(s.firstChild)s.removeChild(s.firstChild);};
  const ok=n=>Number.isInteger(n)&&n>0;
  const routes=()=>{
    clear(sel);sel.append(opt('', '該当する区分を選択してください'));
    const r=rows[menu.value];if(!r)return;
    const rs=r[2].filter(x=>ok(x[0]));
    rs.forEach(([n,c])=>sel.append(opt(String(n-1),names[n-1]+(c?'　'+c:''))));
    if(rs.length===1)sel.value=String(rs[0][0]-1);
  };
  const fill=()=>{
    const q=norm(String(filter.value).trim()),cur='';
    clear(menu);menu.append(opt('', '地区名を選択してください'));
    rows.forEach((r,i)=>{if(!q||norm(String(r[0])).includes(q)||norm(String(r[1])).includes(q)||r[2].some(([i,d])=>norm(d+names[i-1]).includes(q)))menu.append(opt(String(i),r[0]));});
    menu.value=cur;if(menu.value!==cur)menu.value='';
    routes();
  };
  filter.addEventListener('input',()=>{fill();reset();});
  menu.addEventListener('change',()=>{routes();reset();});
  sel.addEventListener('change',()=>reset());
  fill();
}
const box=document.createElement('div');
box.innerHTML=`<label for="neighborhood">地区名・町名を選ぶ</label>
<select id="neighborhood" style="width:100%;max-width:100%"></select>
<label for="districtQuery">候補を絞る（任意）</label>
<div class="line"><input id="districtQuery" type="search" autocomplete="off" placeholder="地区名・読み・自治会名など"><button type="button" id="districtClear">消去</button></div>
<small id="countRoutes" role="status"></small>
<p id="scopeNote"></p><div id="routeList"></div>
<div id="routeChoice" hidden><label for="branchRoute">番地・自治会・建物などで区分を選ぶ</label><select style="width:100%;max-width:100%" id="branchRoute"></select></div>
<div id="references"></div><small>情報が合わない場合は選択せず、公式資料と集積所の掲示をご確認ください。町名・読み・郵便番号の補助情報は日本郵便（2026年12月版）。入力は端末内のみです。</small>`;
const old=$('area'),f=$('filter'),postal=$('postalInput'),anchor=postal?postal.closest('.line').parentElement:document.querySelector('label[for=filter]');
anchor.before(box);
const menu=$('neighborhood'),sel=$('branchRoute'),query=$('districtQuery');
if(rows.some(r=>/\d{7}/.test(r[1])))query.placeholder='町名・読み・郵便番号など';
$('scopeNote').textContent=common?'町名は検索用です。個別の収集区は判定できません。共通表の掲載品目だけを表示します。':'地区が複数の区分にまたがる場合は、下の条件を確認して区分を選んでください。';
const link=(url,title)=>{const a=document.createElement('a');a.href=url;a.target='_blank';a.rel='noopener noreferrer';a.textContent=title;a.className='row';$('references').append(a)};
function sync(){
 const r=rows[menu.value],rs=r?r[2]:[],list=$('routeList');
 $('routeChoice').hidden=rs.length<2;
 $('countRoutes').textContent=menu.options.length>1?(menu.options.length-1)+'件の候補':'該当なし。消去して一覧から選ぶか公式資料をご確認ください。';
 list.replaceChildren();$('references').replaceChildren();
 for(const [i,d,u]of rs){
  const p=document.createElement('p'),b=document.createElement('strong');b.textContent=names[i-1];p.append(b,document.createElement('br'),d||r[0]);list.append(p);
 }
 const urls=[...new Set(rs.map(x=>x[2]))];
 urls.forEach(u=>link(u,urls.length>1?names[rs.find(x=>x[2]===u)[0]-1]+' の公式資料':'公式資料で確認する'));
 if(map)link(map,'公式の区分図を開く');
 old.value=sel.value;old.dispatchEvent(new Event('change'));
}
bind(rows,menu,query,sel,sync);
const clear=()=>{query.value='';query.dispatchEvent(new Event('input'))};
$('districtClear').onclick=()=>{clear();menu.focus()};
function init(){f.value='';f.dispatchEvent(new Event('input'));clear()}
window.addEventListener('pageshow',init);
init();
if(postal&&!rows.some(r=>/\d{7}/.test(r[1]))){
  const note=document.createElement('p');note.textContent='郵便番号からは町名の確認だけができます。収集地区は上の一覧から選んでください。';
  anchor.before(note);
  for(const [id,event]of [['postalInput','input'],['postalTown','change'],['postalClear','click']])$(id).addEventListener(event,init);
}else anchor.style.display='none';
if($('districtLookup'))$('districtLookup').addEventListener('change',init);
for(const el of [f,old,$('matches'),...document.querySelectorAll('label[for=filter],label[for=area]')])el.style.display='none';
})();
