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
  const url=a.url+'#page='+a.page
  const day=dt.value,now=today(),week=a.kind==='通常曜日'
  const label=k=>Number(k.slice(5,7))+'月'+Number(k.slice(8))+'日（'+'日月火水木金土'[new Date(k+'T00:00:00Z').getUTCDay()]+'）'
  const dates=Object.keys(a.days).sort(),valid=now>=D.start&&now<=D.end
  if(!dates.length)out.append(node('p','この資料は原本でご確認ください。'))
  else if(!valid)out.append(node('p','掲載期間外のため要確認です。最新の収集表をご確認ください。'))
  else{
   out.append(node('h3',week?'通常の曜日表による参考情報':'公式カレンダーから抜粋'))
   out.append(node('small',week?'実施日は要確認です。年始・祝日・臨時変更は反映していません。':'一部の品目・日付のみ掲載。臨時変更、出す時間、特別な出し方は原本をご確認ください。'))
   if(D.code==='13421'&&a.name.startsWith('父島'))out.append(node('p','焼却ごみはステーションごとの掲示をご確認ください。'))
   const pick=k=>{dt.value=k;show();dt.focus({preventScroll:true})}
   if(day>=D.start&&day<=D.end&&a.days[day]){
    out.append(node('p',label(day)+(week?' の通常区分':' の掲載品目')),node('aside',a.days[day]))
   }else out.append(node('p','この日の収集は要確認です。未掲載の日も収集される場合があります。'))
   const next=dates.find(k=>k>day&&k>=now)
   if(next){
    const b=node('button','次の掲載日　'+label(next));b.onclick=()=>pick(next);out.append(b)
   }
   const month=dates.filter(k=>k.slice(0,7)===day.slice(0,7))
   if(month.length){
    const list=node('details','');list.append(node('summary',day.slice(0,7).replace('-','年')+'月の一覧を見る'))
    for(const k of month){
     const b=node('button',label(k)+'　'+a.days[k]);b.style.cssText='display:block;text-align:left;width:100%';b.onclick=()=>{pick(k);dt.scrollIntoView({block:'center'})};list.append(b)
    }
    out.append(list)
   }
  }
  out.append(link(url,'公式資料を開く（PDF '+a.page+'ページ）'))
 }
 function reset(){
  ok.checked=false
  const a=D.areas[sel.value]
  info.textContent=a?a.name:''
  $('check').hidden=!a
  show()
 }
 function refresh(){
  const q=norm(filter.value).replace(/([一二三四五六七八九])丁目/g,(_,d)=>' 一二三四五六七八九'.indexOf(d)+'丁目')
  sel.replaceChildren(new Option('選択してください',''))
  const hits=[]
  D.areas.forEach((a,i)=>{
   let name=norm(a.name).replace(/([一二三四五六七八九])丁目/g,(_,d)=>" 一二三四五六七八九".indexOf(d)+"丁目")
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
