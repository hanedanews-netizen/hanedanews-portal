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
  for(const [n,k,i] of hits.slice(0,20))result.append(link(D.pages[i],n+'　'+(k||(D.pages[i].includes('#page=')?'公式PDF '+D.pages[i].split('#page=')[1]+'ページ':'公式表で確認'))))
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
 const sel=$('area'),out=$('schedule'),info=$('selection'),ok=$('confirmed'),filter=$('filter'),dt=$('day')
 const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tokyo'}).format(new Date())
 function show(){
  out.replaceChildren()
  const a=D.areas[sel.value]
  if(!a||!ok.checked)return
  let url=a.url
  if(a.weekly)out.append(node('p',a.weekly))
  if(a.days){
   const k=dt.value
   if(k>=D.start&&k<=D.end&&today()>=D.start&&today()<=D.end&&a.days[k]){
    out.append(node('h3',k+' の予定'),node('p',a.days[k]),node('small','公式表の記載です。当日の締切・変更と詳しい区分を原本で確認してください。'))
    if(D.code==='13219')url+='#page='+((Number(k.slice(5,7))+8)%12+2)
   }else out.append(node('p','この日の収集は要確認です。空欄や期間外の場合は公式表をご覧ください。'))
  }
  out.append(link(url,'選んだ地区の公式資料を開く'))
 }
 function reset(){
  ok.checked=false
  const a=D.areas[sel.value]
  info.textContent=a?a.name:''
  $('check').hidden=!a
  show()
 }
 function refresh(){
  const q=norm(filter.value)
  sel.replaceChildren(new Option('選択してください',''))
  const hits=[]
  D.areas.forEach((a,i)=>{
   let name=norm(a.name)
   name.replace(/(\d+)号棟[~〜](\d+)号棟/g,(_,a,b)=>{for(let j=+a;j<=+b&&j-Number(a)<200;j++)name+=' '+j+'号棟'})
   if(!q||name.includes(q)){sel.add(new Option(a.name,String(i)));hits.push(a.name)}
  })
  const choices=$('matches')
  choices.replaceChildren()
  if(q){
   choices.append(node('p',hits.length?'候補 '+hits.length+'件。「除く」の記載にもご注意ください。':'該当なし。公式案内で地区や例外を確認してください。'))
   if(hits.length<=10)for(const name of hits)choices.append(node('p',name))
  }
  reset()
 }
 filter.oninput=refresh;sel.onchange=reset;ok.onchange=show
 if(dt){dt.value=today();dt.onchange=show}
 refresh()
}
