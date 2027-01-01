'use strict'
const $=s=>document.getElementById(s),D=JSON.parse($('local').textContent)
if(location.pathname.split('/')[2]!==D.code)throw Error('地域を確認してください')
const node=(tag,text)=>{const n=document.createElement(tag);n.textContent=text;return n}
function link(url,text){let a=node('a',text+' ↗');a.href=url;a.className='row';a.target='_blank';a.rel='noopener noreferrer';return a}
function norm(v){return v.normalize('NFKC').toLowerCase().replace(/\s/g,'').replace(/[ァ-ヶ]/g,c=>String.fromCharCode(c.charCodeAt()-96))}
const result=$('results')
function search(){
 const q=norm($('q').value)
 result.replaceChildren()
 if(!q)return
 const hits=D.items.filter(([n])=>norm(n).includes(q))
 if(/電池|ばってり|充電|刃|注射|医療|すぷれ|らいた|危険|破損|膨張|発火|液漏|電源|薬品|がす缶/.test(q)){
  result.append(node('aside','安全のため要確認です。分解や穴開けをせず、自治体にご相談ください。'))
 }else if(hits.length){
  result.append(node('p',hits.length+'件の候補。材質・寸法・電池の有無を公式表でご確認ください。'))
  for(const [n,k,i] of hits.slice(0,20))result.append(link(D.pages[i],n+'　'+(k||'公式表で確認')))
  if(hits.length>20)result.append(node('p','最初の20件を表示。品名を詳しく入力してください。'))
 }else result.append(node('p',$('q').value+' の分別は要確認です。公式資料で品名をお探しください。'))
 result.append(link(D.guide,'公式の分別資料を開く'))
}
$('q').oninput=search
$('clear').onclick=()=>{$('q').value='';search();if($('q').hidden)result.scrollIntoView();else $('q').focus()}
let worker,sequence=0,timeout
function stop(){sequence++;clearTimeout(timeout);worker?.terminate();worker=null;$('photo').value='';$('guess').replaceChildren()}
$('cancel').onclick=()=>{stop();$('camera').hidden=true;$('take').focus()}
$('take').onclick=()=>{$('camera').hidden=false;$('shoot').focus()}
$('shoot').onclick=()=>{$('photo').setAttribute('capture','environment');$('photo').click()}
$('album').onclick=()=>{$('photo').removeAttribute('capture');$('photo').click()}
$('photo').onchange=async()=>{
 const f=$('photo').files[0];if(!f)return
 stop();const seq=sequence,g=$('guess')
 $('q').value='';search()
 function fail(){if(seq!==sequence)return;stop();g.append(node('p','判定できませんでした。公式の分別資料でご確認ください。'),link(D.guide,'分別を確認'))}
 try{
  g.textContent='端末内で判定を準備中…'
  const img=await createImageBitmap(f)
  if(seq!==sequence){img.close();return}
  const cv=document.createElement('canvas');cv.width=cv.height=224
  const ctx=cv.getContext('2d'),m=Math.min(img.width,img.height)
  ctx.drawImage(img,(img.width-m)/2,(img.height-m)/2,m,m,0,0,224,224);img.close()
  worker=new Worker('../ai/worker.js',{type:'module'});timeout=setTimeout(fail,150000);worker.onerror=fail
  worker.onmessage=({data})=>{
   if(seq!==sequence)return
   if(data.ready){g.textContent='写真から品名を調べています…';return}
   if(!data.scores?.length)return fail()
   const scores=data.scores;stop()
   g.append(node('p',(scores[0][1]<.23||scores[0][1]-scores[1][1]<.015?'候補を絞り切れません。':'AIの推定です。')+' 同じ品名を選んでください。材質・電池・中身は判定できません。'))
   for(const [n]of scores.slice(0,4)){
    const b=node('button',n);b.onclick=()=>{$('q').value=n;search();if($('q').hidden)result.scrollIntoView();else $('q').focus()};g.append(b)
   }
   g.append(link(D.guide,'自治体の案内で確認'))
  }
  worker.postMessage({pixels:ctx.getImageData(0,0,224,224).data})
 }catch{fail()}
}
if($('area')){
 const area=$('area'),box=$('schedule')
 const day=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tokyo'}).format(new Date())
 const render=()=>{
  box.replaceChildren()
  const z=D.areas[area.value];if(!z)return
  if(z.days){
   const date=$('day').value
   if(z.days[date]&&day()<=D.end&&day()>=D.start)box.append(node('h3',date+' の予定'),node('p',z.days[date]),node('small','当日の締切・臨時変更は公式表でご確認ください。'))
   else box.append(node('p','収集日は要確認です。最新の公式表をご覧ください。'))
  }
  box.append(link(z.url,'選んだ地区の公式資料'))
 }
 if($('day')){$('day').value=day();$('day').onchange=render}
 area.onchange=render;render()
}
