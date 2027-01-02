const byId=id=>document.getElementById(id);
const target=byId(location.hash.slice(1));
if(target?.classList.contains('case')){
  target.open=true;
  target.scrollIntoView();
}
const form=document.querySelector('form');
if(form) start();
async function start(){
  const years=[...document.querySelectorAll('.year')];
  const key=location.pathname;
  const status=document.querySelector('[role=status]');
  const controls=[...form.querySelectorAll('input,select')];
  const loading=new Map();
  function load(el){
    const box=el.querySelector('div');
    if(box.firstElementChild)return Promise.resolve();
    if(loading.has(el))return loading.get(el);
    box.textContent='読み込み中…';
    const job=fetch(el.id.slice(1)+'.html?v='+el.dataset.rev,{cache:'no-cache'})
      .then(async res=>{
        if(!res.ok)throw Error();
        const doc=new DOMParser().parseFromString(await res.text(),'text/html');
        const items=[...doc.querySelectorAll('.case')];
        if(!items.length || doc.querySelector('meta[name=revision]')?.content!==el.dataset.rev)throw Error();
        box.replaceChildren(...items);
      }).catch(()=>{box.textContent='取得できませんでした。年別の固定ページをご利用ください。'})
      .finally(()=>loading.delete(el));
    loading.set(el,job);
    return job;
  }
  let version=0;
  async function apply(){
    const token=++version;
    const vals=controls.map(c=>c.value);
    const norm=s=>s.normalize('NFKC').toLowerCase().replace(/\s/g,'');
    const active=vals.some(Boolean);
    if(active){
      status.textContent='全期間を確認中…';
      await Promise.all(years.map(load));
    }
    if(token!==version)return;
    let n=0,missing=false;
    for(const year of years){
      let count=0;
      const cases=year.querySelectorAll('.case');
      if(!cases.length && active)missing=true;
      for(const item of cases){
        item.hidden=!norm(item.textContent).includes(norm(vals[0])) ||
          controls.slice(1).some((c,i)=>vals[i+1]&&!item.dataset[c.name].split('|').includes(vals[i+1]));
        if(!item.hidden)count++;
      }
      n+=count;
      year.hidden=active && !!cases.length && !count;
      year.open=active?!year.hidden:year===years[0];
      if(!year.dataset.original)year.dataset.original=year.querySelector('summary').textContent;
      year.querySelector('summary').textContent=active?year.id.slice(1)+'年　該当 '+count+'件':year.dataset.original;
    }
    status.textContent=active?'該当 '+n+'件'+(missing?'（未取得の年があります）':''):'';
  }
  form.hidden=false;
  form.onsubmit=e=>e.preventDefault();
  form.oninput=apply;
  form.onreset=()=>setTimeout(apply,0);
  for(const el of years)el.ontoggle=()=>{if(el.open)load(el)};
  byId('expand').onclick=()=>years.forEach(el=>{if(!el.hidden){el.open=true;load(el)}});
  byId('close').onclick=()=>years.forEach(el=>el.open=false);
  for(const a of document.querySelectorAll('[data-y]'))a.onclick=async e=>{
    if(e.ctrlKey||e.metaKey||e.shiftKey)return;
    e.preventDefault();
    const el=byId('y'+a.dataset.y);
    if(el.hidden){controls.forEach(c=>c.value="");await apply()}
    el.open=true;
    await load(el);el.open=true;el.scrollIntoView();
  };
  let state;
  try{state=JSON.parse(sessionStorage.getItem(key))}catch{}
  if(state){
    controls.forEach((c,i)=>c.value=state.filters[i]||'');
    await apply();
    await Promise.all(years.map(el=>{el.open=state.open.includes(el.id);if(el.open)return load(el)}));
    for(const id of state.items)if(byId(id))byId(id).open=true;
    requestAnimationFrame(()=>scrollTo(0,state.top));
  }
  addEventListener('pagehide',()=>{
    const ids=selector=>[...document.querySelectorAll(selector)].map(e=>e.id);
    try{sessionStorage.setItem(key,JSON.stringify({filters:controls.map(c=>c.value),top:scrollY,open:ids('.year[open]'),items:ids('.case[open]')}))}catch{}
  });
}
