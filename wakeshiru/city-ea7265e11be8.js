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
 result.append(link(D.guide,'自治体の公式案内を開く'))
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
{
 const sel=$('area'),ok=$('confirmed'),info=$('selection'),filter=$('filter'),dt=$('day')
 const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Tokyo'}).format(new Date())
 const iso=d=>d.toISOString().slice(0,10),parseDate=k=>new Date(k+'T00:00:00Z')
 const fmt=k=>Number(k.slice(5,7))+'月'+Number(k.slice(8))+'日（'+'日月火水木金土'[parseDate(k).getUTCDay()]+'）'
 const control=(title,fn)=>{let b=node('button',title);b.type='button';b.onclick=fn;return b}
 const hold='日程未掲載',pause=/^(収集は休み|収集なし|休み)$/
 function label(raw){
  const table=[
   [/^(燃やせるごみ|もやせるごみ|燃やす|焼却ごみ)$/,'可燃ごみ'],
   [/^(燃やせないごみ|もやせないごみ|燃やさない)$/,'不燃ごみ'],
   [/^(容プラ|容器包装プラスチック|プラスチック製容器包装|プラスチック容器包装類)$/,'プラ']
  ]
  for(const [re,name] of table)if(re.test(raw))return name
  return raw
 }
 // Keep the official description in aria-label and the day panel.
function calendarItems(raw){
 const out=[]
 let depth=0,buf=''
 function push(){
  const name=buf.trim()
  buf=''
  if(!name)return
  let text=name,style='other'
  if(/^(休み|収集なし|収集は休み)$/.test(name))text='―'
  else if(name==='可燃ごみの収集はありません'){text='可燃休止';style='hold'}
  else if(/^(不燃|燃えない|燃やさない|燃やせない|もやさない|もやせない|もえない)(ごみ|ゴミ|物)?$/.test(name)){text='不燃';style='hard'}
  else if(/^(可燃|もやせる|もえる|もやす|燃やす|燃える|燃せる|燃やせる)(ごみ|ゴミ|物)?$/.test(name)){text=name==='もえるごみ'?name:'可燃';style='burn'}
  else if(/^(ペットボトル|ペット|PET)$/.test(name)){text='PET';style='pet'}
  else if(/^(資源|粗大|有害)(ごみ|ゴミ)$/.test(name)){text=name.slice(0,2);style=text==='資源'?'recycle':'hard'}
  else if(/缶|びん|ビン|かん|カン/.test(name))style='bottle'
  else if(/紙|布|新聞|雑誌|段ボール|ダンボール/.test(name))style='paper'
  else if(/プラ|資源/.test(name)){style='recycle';text=name.replace('プラスチック','プラ')}
  else if(/金属/.test(name))style='metal'
  out.push({text,style})
 }
 for(const ch of raw||''){
  if('（(【'.includes(ch))depth++
  if('）)】'.includes(ch))depth=Math.max(0,depth-1)
  if(!depth&&'・／、·'.includes(ch))push()
  else buf+=ch
 }
 push()
 return out
}
function warnCoverage(grid,hint){
 const tags=[...grid.querySelectorAll('.wk')].filter(x=>!['―','推定','通常','可燃休止','要確認'].includes(x.textContent))
 if(!tags.length)return
 if(tags.every(x=>x.classList.contains('wk-burn')))hint.textContent+=' この月の表示は可燃のみです。不燃や資源の有無・日程は公式資料をご確認ください。'
 else if(!tags.some(x=>x.classList.contains('wk-burn')||/可燃|もえる|もやす|燃やす|燃える|一般|普通|燃やせる|もやせる/.test(x.textContent)))hint.textContent+=' この月の可燃ごみの日程は公式資料でもご確認ください。'
}
 function mark(text,style){
  let n=node('span',text);n.className='wk wk-'+style+(text.length===4?' pairs':'');n.setAttribute('aria-hidden','true');return n
 }
 function tag(t){
  const html=window.WakeshiruLabels.badge(D.code,label(t),0)
  if(!html.includes('wk-other')){
   const box=node('div','');box.innerHTML=html;return box.firstElementChild
  }
  if(pause.test(t))return mark('休止','other')
  const compact={'ダンボール':'段ボール','缶ペットボトル':'缶・PET','スプレー缶':'噴霧缶','スプレー缶等':'噴霧缶等','有害性ごみ':'有害','有害ごみ':'有害','金属類':'金属','プラスチック類':'プラ','雑誌雑がみ':'雑誌雑紙','小型電子機器':'小型電子','小型充電式電池':'充電池','牛乳パック類':'紙パック','ペットボトルは休み':'休止','せん定枝等':'剪定枝等','危険有害':'危険有害','不燃・有害':'不燃有害'}
  if(t==='かん金属')return mark('缶・金属','metal')
  if(/^資源[AB]$/.test(t))return mark(t,'recycle')
  if(/^(ペット|PET)$/.test(t))return mark('PET','pet')
  if(/^(缶|カン|かん|ビン|びん|空きびん|飲料缶|缶びん|びんかん)$/.test(t))return mark(t.replace('空き','').replace('飲料','').replace('缶びん','びん缶'),'bottle')
  if(/^(古紙古着|古紙古布|古紙等|段ボール|ダンボール|古着古布|古布|布類|新聞紙|新聞|紙類|雑誌雑紙|紙パック|本雑誌その他の紙)$/.test(t))return mark(compact[t]||t,'paper')
  if(t==='金属'||t==='金属類')return mark(t,'metal')
  if((compact[t]||t).length<=4)return mark(compact[t]||t,'other')
  return mark('詳細','other')
 }
 function publishedBadges(raw){
  if(!raw||pause.test(raw))return badges(raw)
  const groups={'びん缶類ペット':'びん・缶・ペットボトル','紙類布類':'紙類・布類','不燃有害':'不燃・有害','びん（無色・茶色）':'びん・注記','可燃(臨時)':'可燃・臨時'}
  const short={'燃せるごみ':'可燃','もえるごみ':'可燃','もやせるごみ':'可燃','可燃物':'可燃','燃えないごみ':'不燃','容器包装資源':'容器資源','容器包装プラスチック類':'容プラ','プラマーク':'プラ印','資源プラスチック類':'資源プラ','廃プラスチック類':'廃プラ','小型充電式電池類':'充電池','廃食用油':'廃食油','剪定枝':'剪定枝','ペットボトル':'PET','プラスチック':'プラ','プラスチック製容器包装':'容プラ','容器包装プラスチック':'容プラ','燃やさないごみ':'不燃','燃やせないごみ':'不燃','燃やせるごみ':'可燃','燃やすごみ':'可燃','有害ごみ':'有害','スプレー缶':'噴霧缶'}
  const items=raw.split('／').flatMap(t=>(groups[t]||t).split('・'))
  return items.map(t=>short[t]?mark(short[t],short[t]==='可燃'?'burn':short[t]==='不燃'?'cold':'other'):tag(t))
 }
 function badges(raw){
  if(/^(収集は休み|収集なし|休み)$/.test(raw))return [mark('―','other')]
  if(raw==='可燃有害'||raw==='不燃有害')return [mark(raw.slice(0,2),raw.startsWith('可')?'burn':'hard'),mark('有害','hard')]
  if(raw==='プラスチック・ビニール類')return [mark('プラ類','plastic')]
  if(raw==='燃えないゴミ')return [mark('不燃','hard')]
  if(raw==='粗大ゴミ')return [mark('粗大','other')]
  if(raw==='資源ゴミ')return [mark('資源','recycle')]
  if(!raw)return []
  const parts=raw.split('（')[0].split(/[／・]/).filter(Boolean)
  const items=parts.slice(0,2).map(tag)
  if(parts.length>2||raw.includes('（'))items.push(mark(raw.includes('（')?'注記':'ほか','other'))
  return items
 }
 function needsConfirmation(a){
  if(!a||a.kind==='資料参照')return false
  if(a.exceptions?.length||a.requiresConfirmation===true)return true
  const menuText=id=>$(id)?.selectedOptions[0]?.textContent||''
  const selected=$('postalTown')?.value?.replace(/[（(].*$/,'').replace(/^大字/,'')
  const details=(a.routes||[]).filter(r=>!selected||r.town===selected)
  const parts=[a.name,a.alias,a.note,a.condition,menuText('neighborhood'),menuText('branchRoute'),menuText('area'),...(details.length?details:a.routes||[]).map(r=>r.detail)]
  const text=parts.filter(Boolean).join(' ／ ').normalize('NFKC').replace(/\s/g,'').replace(/(?:全ての|すべての|全)番地/g,'')
  return /集合住宅|共同住宅|住宅|団地|マンション|アパート|公社|公営|都営|県営|市営|町営|社宅|宿舎|寮|号棟|[A-Z0-9一二三四五六七八九十]棟|ハイツ|コーポ|レジデンス|メゾン|ハイム|コンフォール|シティハウス|ヴィラ|タワー|ビル|パークハウス|ガーデン|公団|ハイライズ|ライオンズ|レーベン|アステール|ヒルズ|パレス|メイツ|グリーンパーク|グリーンフィールド|ビレッジ|アーバン|プラザ|テラス|ハイタウン|[A-Z]M[一-龥]|号室|ニュータウン|自治会(?!コース)|管理会社|特別指定|例外|除[く外きい]|のぞ[くきい]|以外|一部|のみ|限定|境界|[東西南北山海駅線川道路]側|より[東西南北]|以[東西南北]|沿い|周辺|付近|飛地|[上下]り線|番地|[0-9一二三四五六七八九十]番(?!目|号)|[0-9][-−ー][0-9]+[-−ー][0-9]|丁目[0-9]+[~〜−-]|[0-9]{3,}[~〜−-][0-9]{3,}|地番|街区|字界|表紙で確認|表紙の|地区を確認|番号を確認|公式地図/.test(text)
 }
 const current=()=>sel&&(!needsConfirmation(D.areas[sel.value])||ok.checked)?D.areas[sel.value]:null

const forecastPeriod=k=>k>='2027-04-01'&&k<='2027-12-31'
function projected(rules,d){
 const k=d.toISOString().slice(0,10)
 if(!rules||!forecastPeriod(k)||k>'2027-12-28')return ''
 return [...new Set(rules.filter(([,w,n,anchor,onHoliday])=>(onHoliday===true||!D.forecastSkip.includes(k))&&
  (d.getUTCDay()+6)%7===w&&(!n||n.includes(String(Math.ceil(d.getUTCDate()/7))))&&
  (!anchor||(+d-Date.parse(anchor+'T00:00Z'))%1209600000===0)).map(([l])=>l))].join('／')
}
 const source=(a,k)=>{
  if(a.estimate&&forecastPeriod(k))return link(a.url,'推定の根拠となる従来の資料')
  if(a.afterSource&&k>='2027-04-01'){
   const num=a.afterPages[k.slice(0,7)]
   return link(a.afterSource+(num?'#page='+num:''),'2027年4月以降の掲載分の出典'+(num?'（PDF '+num+'ページ）':''))
  }
  let pg=a.byMonth?a.byMonth[k.slice(0,7)]:a.page
  if(D.code==='13219'&&k>=D.start&&k<=D.end)pg=(Number(k.slice(5,7))+8)%12+2
  return link(a.url+(pg?'#page='+pg:''),'選んだ地区の公式資料'+(pg?'（PDF '+pg+'ページ）':''))
 }
 let rendered=''
 function show(){
  const now=today(),k=dt.value||now,a=current(),ref=a?.kind==='通常曜日'||!!a?.weekly
  const valid=now>=D.start&&now<=(a?.estimate?'2027-12-31':D.end)
  const inside=date=>valid&&date>=D.start&&date<=D.end
  const value=date=>inside(date)?a?.days?.[date]:null
  const predicted=date=>a?.estimate&&valid&&forecastPeriod(date)&&date>D.end&&!Object.hasOwn(a.days,date)&&!a.closed?.includes(date)&&!a.verifiedEmpty?.includes(date)
  function confirmed(date){
   if(predicted(date))return projected(a.estimate,parseDate(date))||null
   if(!inside(date)||!a||ref)return null
   if(a.verifiedEmpty?.includes(date)){
    return a.closedVerified===true&&a.closedSource===a.url&&!Object.hasOwn(a.days,date)&&!a.closed?.includes(date)?'収集なし':null
   }
   const text=({可燃有害:"可燃／有害",不燃有害:"不燃／有害","プラ・ビニ":"プラスチック・ビニール類"})[value(date)]||value(date)
   return !ref&&text&&(pause.test(text)||!text.includes('は休み'))&&!/年始の収集日変更|原本確認|別途手続き確認|別途確認/.test(text)?text:null
  }
  const month=k.slice(0,7),first=parseDate(month+'-01')
  rendered=now
  $('monthTitle').textContent=month.slice(0,4)+'年'+Number(month.slice(5))+'月'
  let notice='日付を押すと収集品目の詳細が表示されます。'
  if(!sel)notice='収集日の確定情報がありません。このページの公式案内をご確認ください。'
  else if(!a)notice=sel.value===''?'地区を選んでください。':'地区・対象期間・例外を確認し、上の欄にチェックしてください。'
  else if(a.kind==='資料参照')notice='この地区・期間の収集日は公式資料でご確認ください。'
  else if(!valid||month<D.start.slice(0,7)||month>D.end.slice(0,7))notice='この月の有効な日程がありません。公式案内をご確認ください。'
  else if(ref)notice='通常曜日だけでは収集日は確定できません。日付を押して参考情報をご確認ください。'
  else notice+=' ' + a.mode+'の一部です。祝日や臨時変更、対象外の品目は公式案内をご確認ください。'
  $('hint').textContent=notice
  if(a?.afterSource&&valid&&month>='2027-04'&&month<=D.end.slice(0,7)){
   $('hint').textContent=(a.afterKind==='通常予定'?'公式の曜日表に基づく通常予定です。祝日・年末や変更は公式案内をご確認ください。':'公式カレンダーから掲載しています。変更は原本をご確認ください。')+(a.afterItems?a.afterItems+'のみ掲載。':'掲載は一部です。')
  }
  if(a?.estimate&&valid&&forecastPeriod(k))$('hint').textContent='推定（2027年4月以降）｜従来の収集曜日が続くと仮定した参考日です。もえるごみは祝日も収集する前提です。年末など一部は未掲載です。出す前に自治体の最新案内をご確認ください。'
  $('hint').textContent+=' ― は収集予定なし。空欄は日程未掲載で、収集がないとは限りません。'
  const grid=$('monthGrid')
  grid.replaceChildren(...[...'日月火水木金土'].map(x=>node('b',x)))
  const days=new Date(Date.UTC(first.getUTCFullYear(),first.getUTCMonth()+1,0)).getUTCDate()
  for(let n=1;n<=days;n++){
   const date=month+'-'+String(n).padStart(2,'0'),raw=confirmed(date)
   const b=control(n,()=>pick(date,true))
   b.dataset.day=n;b.dataset.date=date
   if(n===1)b.style.gridColumn=first.getUTCDay()+1
   if(date===now){b.className='today';b.setAttribute('aria-current','date')}
   b.setAttribute('aria-pressed',String(date===k))
   if(raw&&predicted(date))b.append(mark('推定','other'))
   b.setAttribute('aria-label',fmt(date)+(raw&&predicted(date)?' 推定 ':' ')+(/^(収集は休み|収集なし|休み)$/.test(raw)?'収集予定なし':raw||hold))
   if(raw&&!predicted(date)&&!/^(収集は休み|収集なし|休み)$/.test(raw)&&(a.mode==='通常予定'||(date>='2027-04-01'&&a.afterKind==='通常予定'))){b.ariaLabel+=' 通常予定'}b.append(...calendarItems(raw).map(t=>mark(t.text,t.style)));grid.append(b)
  }
  if(a===D.areas[D.previewIndex])$('hint').textContent+=' '+D.courseHelp;else if(a)warnCoverage(grid,$('hint'))
window.wakeshiruPrint(grid,month,a?.name,(date)=>{
   const raw=confirmed(date)
   return [raw&&predicted(date)?"推定":"",...calendarItems(raw).map(x=>x.text)]
  })
    WSLink.city(D,a,month)
  const raw=confirmed(k),memo=value(k),box=$('selectedDay')
  box.replaceChildren(node('b',fmt(k)),node('div',/^(収集は休み|収集なし|休み)$/.test(raw)?'収集予定なし':raw||hold))
  if(raw&&!predicted(k))box.append(node("small",(k>="2027-04-01"&&a.afterKind||a.mode)+"の掲載分。締切・例外は公式案内をご確認ください。"));if(raw&&raw.includes('（'))box.append(node('small','条件や対象地区を公式資料でご確認ください。'))
  if(!raw){
   let reason='未掲載の日も収集される場合があります。'
   if(!a)reason=notice
   else if(a.weekly)reason=a.weekly
   else if(!inside(k)||a.kind==='資料参照')reason='この日は公式資料でご確認ください。'
   else if(memo)reason=(ref?'通常曜日の参考情報　':'原本の注意事項　')+memo
   box.append(node('small',reason))
  }
  if(a&&D.code==='13421'&&a.name.startsWith('父島'))box.append(node('small','焼却ごみはステーションの掲示で確認してください。'))
  if(raw&&predicted(k))box.prepend(node('strong','推定　'))
  const more=$('schedule');more.replaceChildren()
  if(a){
   const dates=(forecastPeriod(k)&&a.estimate?Array.from(grid.querySelectorAll('[data-date]'),b=>b.dataset.date):Object.keys(a.days||{})).sort().filter(x=>confirmed(x)&&!pause.test(confirmed(x)))
   
   
   more.append(source(a,k));if(a.map)more.append(link(a.map,"地区割りを確認"))
   const visible=dates.filter(x=>x.startsWith(month))
   if(visible.length){
    const list=node('details','');list.append(node('summary','この月の掲載品目を一覧で見る'))
    for(const x of visible)list.append(control(fmt(x)+(predicted(x)?' 推定　':'　')+confirmed(x),()=>pick(x,true)))
    more.append(list)
   }
  }
 }
 function pick(date,focus){
  dt.value=date;show()
  if(focus)$('monthGrid').querySelector('[aria-pressed=true]').focus({preventScroll:true})
 }
 function move(delta){
  const d=parseDate(dt.value||today())
  d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()+delta)
  if(d.getUTCFullYear()>=1000&&d.getUTCFullYear()<=9999)pick(iso(d),false)
 }
 $('prev').onclick=()=>move(-1);$('next').onclick=()=>move(1);$('now').onclick=()=>pick(today(),false)
 dt.onchange=()=>pick(/^\d{4}-\d\d-\d\d$/.test(dt.value)?dt.value:today(),false)
 dt.value=today()
 const sync=()=>{if(rendered!==today())show()}
 window.addEventListener('pageshow',event=>{if(event.persisted)return;if(sel)reset();else show()})
 document.addEventListener('visibilitychange',sync);setInterval(sync,30000)
 function reset(){
  ok.checked=false
  const a=D.areas[sel.value]
  info.textContent=a?a.name+' ／ '+a.mode+' '+Object.keys(a.days).sort()[0]+'〜'+Object.keys(a.days).sort().at(-1)+' の一部':''
  $('check').hidden=!needsConfirmation(a)
  show()
 }
 function refresh(){
  const q=norm(filter.value).replace(/([一二三四五六七八九])丁目/g,(_,d)=>' 一二三四五六七八九'.indexOf(d)+'丁目')
  sel.replaceChildren(new Option('選択してください',''))
  const hits=[]
  D.areas.forEach((a,i)=>{
   let name=norm(a.name+' '+(a.alias||'')).replace(/([一二三四五六七八九])丁目/g,(_,d)=>" 一二三四五六七八九".indexOf(d)+"丁目")
   name.replace(/(\d+)号棟[~〜](\d+)号棟/g,(_,a,b)=>{for(let j=+a;j<=+b&&j-Number(a)<200;j++)name+=' '+j+'号棟'})
   if(!q||name.includes(q)){sel.add(new Option(a.name,String(i)));hits.push(a.name)}
  })
  if(!q)sel.value=String(D.previewIndex)
  const choices=$('matches')
  choices.replaceChildren()
  if(q){
   choices.append(node('p',hits.length?'候補 '+hits.length+'件。「除く」の記載にもご注意ください。':'該当なし。公式案内で地区や例外を確認してください。'))
   if(hits.length<=10)for(const name of hits)choices.append(node('p',name))
  }
  reset()
 }

 if(sel){filter.oninput=refresh;sel.onchange=reset;ok.onchange=show;refresh()}else show()
}

const wardsMenu=document.querySelector('#districtLookup')
if(wardsMenu)wardsMenu.onchange=()=>{const output=$('districtURL');output.replaceChildren();if(wardsMenu.value)output.append(link(wardsMenu.value,'公式ページで町名・収集区を確認'))}

;(()=>{
const code=location.pathname.split('/')[2],places=JSON.parse($('postal').textContent)
if(code!==D.code)return
let zip=$('postalInput'),town=$('postalTown'),msg=$('postalResult'),q=$('filter'),area=$('area'),district=$('districtLookup')
const form=v=>norm(v).replace(/[ヶケヵ]/g,'が').replace(/^大字/,'')
function reset(){
 if(q){q.value='';q.dispatchEvent(new Event('input'))}
 if(district){district.selectedIndex=0;district.dispatchEvent(new Event('change'))}
}
function update(){
 reset()
 const raw=zip.value.normalize('NFKC').replace(/[〒ー−\s-]/g,'')
 const entries=places.filter(([z,n])=>!raw||raw===z||(!/\d/.test(raw)&&form(n).includes(form(raw))))
 town.replaceChildren(new Option('町名を選択してください',''))
 if(raw&&/\d/.test(raw)&&!/^\d{7}$/.test(raw))msg.textContent='郵便番号は7桁で入力してください。'
 else msg.textContent=entries.length?entries.length+'件の候補。集積所の所在地を選んでください。':'該当なし。町名または自治体を確認してください。'
 for(let [z,n] of entries)town.add(new Option(n+'　〒'+z.slice(0,3)+'-'+z.slice(3),n))
 if(entries.length===1&&/^\d{7}$/.test(raw)){town.selectedIndex=1;town.onchange()}
}
town.onchange=()=>{
 reset();let n=town.value
 if(!n){update();return}
 if(Number.isInteger(D.previewIndex)){
  const opts=[...area.options].slice(1).filter(o=>+o.value!==D.previewIndex)
  const matches=opts.filter(o=>o.text.includes(n))
  if(matches.length){
   const group=document.createElement('optgroup');group.label='町名を含む候補'
   for(const o of matches)group.append(o)
   area.insertBefore(group,area.options[1])
  }
  area.value=String(D.previewIndex)
  area.dispatchEvent(new Event('change'))
  area.style.border='2px solid #08735d'
  msg.textContent='全地区共通分を表示しています。'+D.courseHelp
  return
 }
 const ward=n.match(/^(.+?区)/)?.[1]
 if(district&&ward){
  const o=[...district.options].find(o=>o.text===ward)
  if(o){district.selectedIndex=o.index;district.dispatchEvent(new Event('change'))}
 }
 if(code==='12424'){msg.textContent='町名だけでは確定できません。青色の集積所と自治会のコースを確認して選んでください。';return}
 if(code==='12228'){
 const key=form(n),special={'四街道':'BD','鹿渡':'BD','大日':'AB','めいわ':'CD','栗山':'BC'}
 const matches=special[key]||D.areas.filter(a=>form(a.alias).includes(key)).map(a=>a.name[0]).join('')
 if(matches)for(const o of [...area.options].slice(1)){if(!matches.includes(o.text[0]))o.remove()}
 msg.textContent=(matches?'地区候補 '+[...matches].join('・')+'。':'町名だけでは地区を絞れません。')+'公式一覧の地区名を確認してください。候補にない場合は消去してください。'
 return
 }
 if(!q){msg.textContent='この町名の収集日は未掲載です。下の公式案内で確認してください。';return}
 const key=n.replace(/[（(].*$/,'').replace(/^大字/,'')
 const hits=[...area.options].slice(1).filter(o=>{
   const value=form(o.text+'、'+(D.areas[o.value].alias||'')), k=form(key)
   if(!k||n==='町名の指定なし')return false
   if(['12230','14218','11203','11201'].includes(code)){
    const raw=o.text.replace(/^(?:自治会コース[0-9]+|令和9年地区[0-9]+|[A-D]地区) /,'')
    if(raw.split(/[、・]/).some(part=>form(part)===k))return true
   }
   let i=-1
   while((i=value.indexOf(k,i+1))>=0){
    const tail=value.slice(i+k.length)
    if(i>0&&!/[・、(（【:：,／]/.test(value[i-1]))continue
    if(!tail||/^[0-9一二三四五六七八九十・、(（)）】:：,／~〜-]/.test(tail)||/^(地区|全域|全ての番地|番地)/.test(tail))return true
   }
   return false
 })
 if(hits.length){
  const keep=new Set(hits)
  for(const o of [...area.options].slice(1))if(!keep.has(o))o.remove()
  msg.textContent='町名を含む候補 '+hits.length+'件。下で番地・建物・収集地区を確認して選んでください。'
 }else {
   area.replaceChildren(new Option('地区を確認してください',''))
   msg.textContent='この町名の収集地区は未特定です。公式案内で地区を確認して、下の収集地区名で再検索するか、消去で全候補に戻れます。'
 }
}
zip.oninput=update
$('postalClear').onclick=()=>{zip.value='';update();zip.focus()}
if(district&&q)district.addEventListener('change',ev=>{
 if(!ev.isTrusted)return
 zip.value='';town.selectedIndex=0;q.value='';q.dispatchEvent(new Event('input'))
 msg.textContent='公式案内の選択を変更しました。カレンダーの地区を選び直してください。'
})
if(q)q.addEventListener('input',()=>{if(q.value){if(district){district.selectedIndex=0;district.dispatchEvent(new Event('change'))}zip.value='';town.selectedIndex=0;msg.textContent='下の地区名で再検索しています。'}})
window.addEventListener('pageshow',event=>{if(event.persisted)return;zip.value='';update()})
update()
})()
