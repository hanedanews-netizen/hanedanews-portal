;(()=>{
function mount(){
'use strict'
const g=id=>document.getElementById(id)
const town=g('postalTown'),area=g('area'),hood=g('neighborhood'),branch=g('branchRoute'),query=g('filter'),wardTown=g('town')
const style=document.createElement('style')
style.textContent=`
.ws-step,.ws-next{display:block;box-sizing:border-box;min-width:0;max-width:100%;overflow-wrap:anywhere}
.ws-step{margin:5px 0 10px}
.ws-next{background:#fff5d9!important;box-shadow:inset 0 0 0 2px #bd650b;border-radius:12px;padding:12px;color:#763709!important;scroll-margin:12px}
.ws-next select,#collection .ws-next select{border:2px solid #ad5906;background:#fff;color:#3e2a12;width:100%;min-height:48px;margin:6px 0 0;font-size:16px}
.ws-next select:focus-visible{outline:3px solid #007565;outline-offset:2px}
.ws-step label,.ws-next{font-weight:700}
.ws-step select{font-weight:400}
.ws-tip{display:block;color:#703500;font-size:15px;font-weight:700;line-height:1.5}
.ws-tip:not(:empty){margin:0 0 4px}
.ws-picked{color:#07624f}
.ws-step[hidden],.ws-next[hidden]{display:none!important}
#collection #selection:empty{margin:0}
#collection #selection{overflow-wrap:anywhere}
#collection .fields>label{min-width:0}
`
document.head.append(style)
let steps=[]
function register(box,select,title){
 const tip=document.createElement('span')
 tip.className='ws-tip';tip.id='prompt-'+select.id;tip.setAttribute('role','status')
 if(box.tagName==='LABEL'){select.before(tip);select.setAttribute('aria-label',title)}
 else box.prepend(tip)
 select.setAttribute('aria-describedby',[select.getAttribute('aria-describedby'),tip.id].filter(Boolean).join(' '))
 steps.push({box,select,title,tip})
}
function group(after,sel){
 const wrap=document.createElement('div')
 wrap.className='ws-step'
 const label=document.querySelector('label[for="'+sel.id+'"]')
 after.after(wrap);wrap.append(label,sel)
 return wrap
}
if(wardTown){
 register(g('chBox'),g('ch'),'丁目')
 register(g('zoneBox'),g('zone'),'収集地区・建物')
}else if(hood){
 if(town&&town.parentElement.style.display!=='none'){
  const wrap=group(town,hood)
  wrap.after(g('routeChoice'))
  register(wrap,hood,'地区名')
 }else{
  hood.after(g('routeChoice'))
 }
 register(g('routeChoice'),branch,'収集区分')
 g('routeChoice').after(g('selection'),g('check'))
}else if(area&&query){
 const wrap=group(town||query,area)
 wrap.querySelector('label').textContent='収集地区の候補'
 wrap.after(g('selection'),g('check'))
 register(wrap,area,'収集地区')
}else return
function refresh(){
 for(const {box,select,title,tip}of steps){
  const count=Array.from(select.options).filter(o=>o.value!==''&&!o.disabled).length
  let active=select===g('ch')||select===g('zone')?!!wardTown.value:select===branch?!!hood.value:!!(town?.value||(select===hood?g('districtQuery')?.value.trim():query?.value.trim()))
  active=active&&!box.hidden
  const pending=active&&count>0&&!select.value
  box.classList.toggle('ws-next',pending)
  tip.classList.toggle('ws-picked',!!select.value)
  const msg=pending?'次に、'+title+'を選んでください（'+count+'件）':active&&!count?'該当する候補がありません。公式案内をご確認ください。':''
  if(tip.textContent!==msg)tip.textContent=msg
  if(select===area||select===hood)select.disabled=active&&!count
 }
 if(town&&area&&!hood&&town.value&&area.options.length>1){
  const m=g('postalResult')
  if(m)m.textContent=area.value?'選択した地区の対象範囲をご確認ください。':'町名に対応する候補の一部です。番地・建物もご確認ください。'
 }
}
const ids=new Set(['postalInput','postalTown','area','filter','districtLookup','neighborhood','districtQuery','branchRoute','zip','town','ch','zone'])

function sole(el){
 if(!el||el.value||!el.offsetHeight)return false
 const options=[...el.options].filter(o=>o.value!==''&&!o.disabled)
 if(options.length!==1||options[0].value==='町名の指定なし')return false
 el.value=options[0].value
 el.dispatchEvent(new Event('change',{bubbles:true}))
 return true
}
function postal(el){return /^\d{7}$/.test(el.value.normalize('NFKC').replace(/[〒ー−\s-]/g,''))}
function update(e){
 const el=e.target
 if(!ids.has(el.id))return
 if(e.type==='input'&&!e.isComposing&&el.tagName==='INPUT'&&postal(el)){
  if(el.id==='zip'&&sole(wardTown))g('zipMsg').textContent='町名を自動で選びました。'
  if(el.id==='postalInput'&&sole(town)&&hood)g('postalResult').textContent='町名を自動で選びました。地区名も確認してください。'
  if(el.id==='districtQuery'&&hood)sole(hood)
 }
 if(e.type==='change'&&el.value){
  if(el===wardTown&&!g('chBox').hidden)sole(g('ch'))
  if(el===town&&!hood)sole(area)
 }
 refresh()
}

document.addEventListener('change',update)
document.addEventListener('input',update)
document.addEventListener('click',e=>{if(['postalClear','clearArea','districtClear'].includes(e.target.id))refresh()})
window.addEventListener('pageshow',refresh)
refresh()
}
if(gotForm())mount()
else{
 const observer=new MutationObserver(()=>{
  if(gotForm()){observer.disconnect();mount()}
 })
 observer.observe(document.body,{childList:true,subtree:true})
 window.addEventListener('load',()=>observer.disconnect(),{once:true})
}
function gotForm(){return document.getElementById('area')||document.getElementById('town')}
})()
