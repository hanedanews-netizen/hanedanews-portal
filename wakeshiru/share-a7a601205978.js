(()=>{
'use strict'
const resources=document.currentScript.dataset.resources.split(',')
const ids=document.currentScript.dataset.routes.split(','),g=id=>document.getElementById(id)
const incoming=new URL(location.href),params=incoming.searchParams
const requested=params.has('ws'),index=requested?ids.indexOf(params.get('ws')):-1
// The ward calendar expects a month. Never persist it or trust legacy ym.
const jstToday=new Date(Date.now()+32400000).toISOString().slice(0,10)
const ym=jstToday.slice(0,7)
const valid=index>=0&&!!ids[index]&&params.getAll('ws').length===1
if(requested&&params.has('ym')){
 params.delete('ym')
 history.replaceState(history.state,'',incoming)
}
let ready=false,last=null,active='',restoring=requested
const css=document.createElement('style')
css.textContent=`
.ws-links{margin:14px 0;border:1px solid #b9d5cd;border-radius:14px;padding:14px;background:#f6faf9;color:#143b34}
.ws-links p{margin:6px 0;font-size:14px;line-height:1.55;overflow-wrap:anywhere}
.ws-links .ws-copy{display:flex;gap:6px;align-items:center;margin-top:10px}
.ws-links input{font-size:16px;flex:1;min-width:0;border:1px solid #87a69f;padding:10px;border-radius:8px;color:#193a35;background:#fff}
.ws-links button{font:600 15px sans-serif;min-height:44px;background:white;color:#143b34;border:1px solid #8daea6;border-radius:9px;padding:8px 5px;min-width:0;width:auto;cursor:pointer}
.ws-links .ws-copy button,.ws-links button[data-share="native"]{padding:8px 12px;background:#006852;color:white}
.ws-links .ws-buttons{display:grid;grid-template-columns:repeat(auto-fit,minmax(91px,1fr));gap:7px;margin-top:10px}
.ws-links button:focus-visible{outline:3px solid #2547ac}
.ws-links [role=status]{font-weight:600}
@media print{.ws-links{display:none}}`
document.head.append(css)
function url(id,res){
 const u=new URL(location.pathname,location.origin)
 u.searchParams.set('ws',id)
 if(res)u.searchParams.set('rs',res)
 return u.href
}
function sync(){
 if(!ready)return
 const u=new URL(location.href)
 const dest=active?new URL(active):null
 for(const key of ['ws','ym','rs']){
  if(dest?.searchParams.has(key))u.searchParams.set(key,dest.searchParams.get(key))
  else u.searchParams.delete(key)
 }
 if(u.href!==location.href)history.replaceState(history.state,'',u)
}
function render(idx,month,label,extra=''){
 last=[idx,month,label,extra]
 const host=g('month')
 const res=g('resource')
 const rs=res&&res.value?resources[res.selectedIndex-1]:''
 active=ids[idx]&&label?url(ids[idx],rs):''
 if(!ready)return
 sync()
 const stale=g('ws-links')
 if(!active||!host){stale?.remove();return}
 const box=stale||document.createElement('section')
 if(!stale){
  box.id=box.className='ws-links'
  box.innerHTML=`<strong>この地区のカレンダーを共有</strong><p class="ws-target"></p>
  <p>今のページをブックマークすると、次回は同じ地区の当月のカレンダーが開きます。共有相手には地区名や建物名が分かる場合があります。</p>
  <div class="ws-copy"><input readonly aria-label="地区を固定したURL"><button type="button" data-share="copy">URLコピー</button></div>
  <div class="ws-buttons"></div><p class="ws-note"></p><p role="status"></p>`
  host.append(box)
  const actions=[['x','X'],['fb','Facebook'],['line','LINE'],['ig','Instagram'],['tt','TikTok']]
  if(navigator.share)actions.push(['native','その他'])
  for(const [key,name] of actions){
   const b=document.createElement('button')
   b.type='button';b.dataset.share=key;b.textContent=name
   box.querySelector('.ws-buttons').append(b)
  }
  box.querySelector('.ws-note').textContent='Instagram・TikTok はURLをコピーします。アプリのメッセージなどに貼り付けてください。'
  const field=box.querySelector('input'),status=box.querySelector('[role=status]')
  field.onclick=()=>field.select()
  box.onclick=async e=>{
   const op=e.target.dataset.share
   if(!op||!active||field.value!==active)return
   const title='わけしる ごみ収集カレンダー',link=field.value,enc=encodeURIComponent(link)
   const links={x:'https://twitter.com/intent/tweet?text='+encodeURIComponent(title)+'&url='+enc,fb:'https://www.facebook.com/sharer/sharer.php?u='+enc,line:'https://social-plugins.line.me/lineit/share?url='+enc}
   if(links[op]){window.open(links[op],'_blank','noopener,noreferrer');return}
   if(op==='native'){
    try{await navigator.share({title,url:link});return}catch(err){if(err.name==='AbortError')return}
   }
   try{
    await navigator.clipboard.writeText(link)
    status.textContent='URLをコピーしました。'+(['ig','tt'].includes(op)?e.target.textContent+'に貼り付けてください。':'')
   }catch{
    field.focus();field.select();field.setSelectionRange(0,link.length)
    status.textContent='URLを選択しました。長押しなどでコピーしてください。'
   }
  }
 }
 box.querySelector('.ws-target').textContent=label+(extra?' ／ '+extra:'')
 const field=box.querySelector('input')
 if(field.value!==active)box.querySelector('[role=status]').textContent=''
 field.value=active
}
function city(D,a,month){
 const idx=D.areas.indexOf(a)
 render(idx,month,a?.name,g('resource')?.value)
}
function ward(D,a,month){
 render(D.routes.indexOf(a),'2027-'+String(month+1).padStart(2,'0'),a?.a)
}
function init(){
 let ok=valid
 const local=g('local')
 if(local&&ok){
  const sel=g('area'),day=g('day'),res=g('resource')
  const fire=el=>el.dispatchEvent(new Event('change',{bubbles:true}))
  if(sel&&[...sel.options].some(o=>o.value===String(index))){sel.value=String(index);fire(sel)}
  if(res&&params.has('rs')){
   const v=res.options[resources.indexOf(params.get('rs'))+1]
   if(v&&v.value&&(!res.disabled||res.value===v.value)){res.value=v.value;fire(res)}
   else ok=false
  }
  if(day&&ok){day.value=jstToday;fire(day)}
  if(sel&&sel.value===String(index)&&g('confirmed')&&!g('check').hidden&&!g('confirmed').checked){
   g('check').scrollIntoView({block:'center'})
   if(ok){restoring=false;ready=true;return}
  }else if(last?.[0]!==index)ok=false
 }
 if(!local&&requested&&last?.[0]!==index)ok=false
 restoring=false;ready=true
 if(requested&&!ok){
  const p=document.createElement('p');p.className='warn';p.setAttribute('role','alert')
  p.textContent='この共有リンクの地区を確認できません。地区を選び直してください。'
  const el=g('area')||g('town')||g('month')
  el?.parentElement.before(p)
  active='';sync()
  return
 }
 if(last)render(...last)
 if(requested&&active)g('month')?.scrollIntoView({block:'start'})
}
window.WSLink={city,ward,requested,index:valid?index:-1,ym,get restoring(){return restoring}}
window.addEventListener('load',()=>window.addEventListener('pageshow',init,{once:true}),{once:true})
})()
