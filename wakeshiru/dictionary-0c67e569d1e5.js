(()=>{
'use strict'
const $=id=>document.getElementById(id),D=JSON.parse($('localdata').textContent),c=Number(D.code.slice(-2)),R=D.routes,key='wakeshiru:route:'+D.code
if(!location.pathname.includes('/'+D.code+'/'))return
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const link=(url,text)=>'<a target="_blank" rel="noopener noreferrer" href="'+esc(url)+'">'+esc(text)+' ↗</a>'
const opts=(xs,prompt)=>'<option value="">'+prompt+'</option>'+xs.map(x=>'<option>'+esc(x)+'</option>').join('')
const unique=xs=>[...new Set(xs)],towns=unique(R.map(x=>x.t)).sort((a,b)=>a.localeCompare(b,'ja'))
const clock=()=>new Date(Date.now()+32400000),day=86400000,stamp=d=>d.toISOString().slice(0,10),today=()=>new Date(stamp(clock())+'T00:00Z')
const dow='日月火水木金土',fmt=d=>(d.getUTCMonth()+1)+'月'+d.getUTCDate()+'日（'+dow[d.getUTCDay()]+'）'

const forecastPeriod=k=>k>='2027-04-01'&&k<='2027-12-31'
function projected(rules,d){
 const k=d.toISOString().slice(0,10)
 if(!rules||!forecastPeriod(k)||D.forecastSkip.includes(k))return ''
 return [...new Set(rules.filter(([,w,n,anchor])=>
  (d.getUTCDay()+6)%7===w&&(!n||n.includes(String(Math.ceil(d.getUTCDate()/7))))&&
  (!anchor||(+d-Date.parse(anchor+'T00:00Z'))%1209600000===0)).map(([l])=>l))].join('／')
}
const projections=new WeakMap()
const valid=d=>stamp(d)>='2027-01-01'&&stamp(d)<='2027-12-31'
function uncertain(d){
 if(!valid(d))return '掲載期間外'
 if(forecastPeriod(stamp(d)))return ''
 if([1,3,16,22].includes(c))return d.getUTCMonth()===0&&d.getUTCDate()<4?'年始休止':''
 if(d.getUTCMonth()===0&&d.getUTCDate()<4)return [4,8,9,11,13,14,15,17,19,20,23].includes(c)?'年始休止':'年始要確認'
 if(['01-11','02-11','02-23','03-21','03-22'].includes(stamp(d).slice(5))&&![4,8,9,11,15,17,18].includes(c))return '祝日要確認'
 return ''
}
function match(rule,d){
 if(forecastPeriod(stamp(d))){
  if(D.forecastSkip.includes(stamp(d)))return false
  if(Array.isArray(rule))return projected(projections.get(rule),d)?true:null
 }
 if(Array.isArray(rule))return rule.includes(stamp(d).slice(5))
 let v=rule.normalize('NFKC').replace(/毎月|毎週|その月の|回目|番目|の|曜|日|第|\s|、|・/g,'')
 if(rule.startsWith('隔週'))return (d-Date.UTC(2027,0,Number(rule.match(/1\/(\d+)/)[1])))%(14*day)===0
 v=v.replace(/^([1-4])([月火水木金土])([1-4])\2$/,'$1$3$2')
 if(v==='月~土')v='月火水木金土'
 if(!/^[1-4]*[月火水木金土]+$/.test(v))return null
 return v.includes(dow[d.getUTCDay()])&&(!/\d/.test(v)||v.includes(String(Math.ceil(d.getUTCDate()/7))))
}
let active,month=today().getUTCMonth(),refresh=()=>{}
function next(rule){
 for(let d=today(),i=0;i<90&&valid(d);i++,d=new Date(+d+day)){
  if(!i&&(c!==9||clock().getUTCHours()*60+clock().getUTCMinutes()>=480))continue
  const reason=uncertain(d)
  if(reason==='年始休止')continue
  if(match(rule,d))return (forecastPeriod(stamp(d))?'推定 ':'')+fmt(d)+(reason?' '+reason:!i&&clock().getUTCHours()*60+clock().getUTCMinutes()>=450?' 通常地区のみ（早朝地区は締切済み）':'')
 }
 return '次回未掲載'
}
$('district').innerHTML='<div class="box"><h2>収集カレンダー</h2><p>郵便番号を入力するか、町名から選べます。集積所の所在地で確認してください。</p><div class="row"><input id="zip" aria-label="郵便番号" placeholder="郵便番号 7桁" inputmode="numeric" maxlength="10" autocomplete="off"><button id="clearArea">設定を消す</button></div><small role="status" id="zipMsg"></small><div class="fields"><label>町名<select id="town"></select></label><label hidden id="chBox">丁目<select id="ch"></select></label><label hidden id="zoneBox">収集地区・建物<select id="zone"></select></label></div><small>集合住宅・個別ルートは掲示も確認してください。選択した地区はこの端末だけに保存します。</small><div id="schedule" aria-live="polite"></div><small>資料確認 2027年1月1日 ／ 4月以降は推定です。臨時変更は区の最新情報を優先してください。</small><div class="row">'+link(D.src,'区の収集案内')+link(D.ny,'休止・変更の確認')+'</div></div>'
const town=$('town'),ch=$('ch'),zone=$('zone'),zip=$('zip')
function show(r,save=true){
 active=r
 try{if(save&&!WSLink.restoring){if(r)localStorage.setItem(key,JSON.stringify([r.t,r.a]));else localStorage.removeItem(key)}}catch{$('zipMsg').textContent='この端末では保存できません。'}
 refresh()
 const s=$('schedule');s.innerHTML=''
 if(!r){WSLink.ward(D,null,month);return}
 const rules=Object.entries(r.d)
 for(const [name,v]of rules)if(Array.isArray(v))projections.set(v,r.estimate[name])
 let title='<h3>'+esc(D.name+' '+r.a)+'</h3>'
 if(!valid(today())){s.innerHTML=title+link(r.u,'区の収集表')+'掲載期間外です。最新の公式資料を開いてください。';return}
 if(r.p)title+='<p>'+link(r.p,'この地区の公式カレンダー（PDF）')+'</p>'
 if(!rules.length||rules.every(([,v])=>v==='*'||v==='-')){title+='<p class="warn">収集日は未掲載です。'+(c===4?'歌舞伎町清掃センター 03-3200-5339。':'')+link(r.u,'公式の一覧で確認')+'</p>';s.innerHTML=title;return}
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
 const badge=i=>window.WakeshiruLabels?.badge(D.code,rules[i][0],i)||'<span class="tag c'+i+'">'+(i+1)+'</span>'
 const types=d=>rules.flatMap(([,v],i)=>match(v,d)?[i]:[])
 const describe=d=>forecastPeriod(stamp(d))?(types(d).length?'推定　'+types(d).map(i=>rules[i][0]).join('・'):'日程未掲載'):uncertain(d)||types(d).map(i=>rules[i][0]).join('・')||(rules.some(([,v])=>match(v,d)===null)?'日程未掲載':'収集予定なし')
 const now=clock(),mins=now.getUTCHours()*60+now.getUTCMinutes()
 if(c===16)title+='<p>池袋駅周辺の繁華街地域などは早朝収集にご注意ください。</p>'
 title+='<div class="warn">2027年4月以降は従来の曜日に基づく推定です。年始・臨時変更、個別収集は区の案内を確認してください。'+(c===9?'朝8時まで。早朝地区は7時30分まで。':'当日の締切は区の案内で確認してください。')+'</div>'
 if(r.a.includes('上記以外'))title+='<p>除外する地区　'+R.filter(x=>x.t===r.t&&x.h===r.h&&x!==r).map(x=>esc(x.a)).join('、')+'</p>'
 title+='<p><b>今日 '+fmt(today())+'</b>　'+esc(describe(today()))+'</p>'
 if(c===9&&types(today()).length&&!uncertain(today())&&mins>=450)title+='<b>'+(mins>=480?'本日分は締切済み':'早朝地区は締切済み。通常地区は8時まで。')+'</b>'
 const tm=new Date(+today()+day)
 title+='<p><b>明日 '+fmt(tm)+'</b>　'+esc(describe(tm))+'</p><h3>区分ごとの収集予定</h3>'
 rules.forEach(([k,v],i)=>{title+='<div class="rule">'+badge(i)+' <b>'+esc(k)+'</b>　'+(Array.isArray(v)?'<details><summary>日付一覧</summary>'+v.map(x=>x.replace('-','/')).join('、')+'</details>':esc(['*','-'].includes(v)?'日程未掲載':v))+'<br>次回　'+(match(v,today())===null?'日程未掲載':next(v))+'</div>'})
 title+='<p>'+link(r.u,c===16?'区が案内する「さんあ～る」':'収集表の原本')+'</p>'
 if(rules.some(([,v])=>match(v,today())===null))title+='<p class="warn">一部の区分は日付を特定できません。集積所の表示と原本を確認してください。</p>'
 s.innerHTML=title+'<div id="month"></div>'
 draw()
 function draw(){
  let body=(month>=3?'<p class="warn">推定（2027年4月以降）｜従来の収集曜日が続くと仮定した参考日です。祝日・年末など一部は未掲載です。出す前に自治体の最新案内をご確認ください。</p>':'')+'<div class="wk-key">'+rules.map(([k,v],i)=>(month<3&&match(v,today())===null)?'':'<span>'+badge(i)+(k==='資源'||k==='古紙'||k==='不燃'||k==='可燃'||k==='プラ'?'':esc(k))+'</span>').join('')+'</div><div class="row between"><button id="prev" aria-label="前月" '+(month===0?'disabled':'')+'>‹</button><b>2027年 '+(month+1)+'月</b><button id="next" aria-label="翌月" '+(month>=11?'disabled':'')+'>›</button></div><div class="cal">'+[...dow].map(x=>'<b>'+x+'</b>').join('')
  for(let d=new Date(Date.UTC(2027,month,1));d.getUTCMonth()===month;d=new Date(+d+day)){
   const n=d.getUTCDate(),reason=uncertain(d)
   body+='<button data-day="'+n+'" aria-label="'+esc(fmt(d)+' '+describe(d))+'" class="'+(+d===+today()?'today':'')+'" style="'+(n===1?'grid-column:'+(d.getUTCDay()+1):'')+'">'+n+(reason?('<span class="wk wk-hold" aria-hidden="true">'+(reason==='年始休止'?'―':reason.includes('要確認')?'要確認':'')+'</span>') :(month>=3&&types(d).length?'<span class="wk wk-other" aria-hidden="true">推定</span>':'')+types(d).flatMap(i=>calendarItems(rules[i][0]).map(t=>'<span class="wk wk-'+t.style+'" aria-hidden="true">'+esc(t.text)+'</span>')).join('')||(describe(d)==='収集予定なし'?'<span class="wk wk-other" aria-hidden="true">―</span>':''))+'</button>'
  }
  $('month').innerHTML=body+'</div><small>― は収集予定なし。空欄は日程未掲載で、収集がないとは限りません。 要確認の日は日付を押すと理由が表示されます。</small><p id="selectedDay" role="status">日付を押すと収集内容を確認できます。</p>'
window.wakeshiruPrint($('month').querySelector('.cal'),'2027-'+String(month+1).padStart(2,'0'),r.a,(date,d)=>{
   const v=describe(d)
   if(v==='収集予定なし'||v==='年始休止')return ['―']
   if(v==='日程未掲載')return []
   if(v.includes('要確認')||!valid(d))return ['要確認']
   return [v.startsWith('推定')?'推定':'',...types(d).flatMap(i=>calendarItems(rules[i][0]).map(x=>x.text))]
  })
  WSLink.ward(D,r,month)
    $('prev').onclick=()=>{month--;draw()};$('next').onclick=()=>{month++;draw()}
  $('month').querySelectorAll('[data-day]').forEach(b=>b.onclick=()=>{$('month').querySelectorAll('[aria-pressed]').forEach(x=>x.removeAttribute('aria-pressed'));b.setAttribute('aria-pressed','true');const d=new Date(Date.UTC(2027,month,+b.dataset.day));$('selectedDay').textContent=fmt(d)+'　'+describe(d)})
 }
}
function resetTown(){
 show(null);$('chBox').hidden=$('zoneBox').hidden=true
 let v=zip.value.normalize('NFKC').replace(/[ー\s〒-]/g,''),xs=v?D.zip[v]||[]:towns
 $('zipMsg').textContent=!v?'':!/^\d{7}$/.test(v)?'7桁で入力してください。':xs.length?'町名を選んでください。':'該当なし。番号を消して町名から選べます。'
 town.innerHTML=opts(xs,'町名を選択')
}
function changeTown(){
 show(null);$('zoneBox').hidden=true
 const hh=unique(R.filter(x=>x.t===town.value).map(x=>x.h)).filter(Boolean)
 $('chBox').hidden=!hh.length;ch.innerHTML=opts(hh,'丁目を選択')
 if(!hh.length)changeCh()
}
function changeCh(){
 show(null);const xs=R.filter(x=>x.t===town.value&&x.h===ch.value)
 $('zoneBox').hidden=xs.length<2;zone.innerHTML=opts(xs.map(x=>x.a),'該当する地区を選択')
 if(xs.length===1)show(xs[0])
}
zip.oninput=resetTown;town.onchange=changeTown;ch.onchange=changeCh
zone.onchange=()=>show(R.find(x=>x.t===town.value&&x.a===zone.value))
$('clearArea').onclick=()=>{zip.value='';resetTown()}
let saved
try{saved=JSON.parse(localStorage.getItem(key))}catch{}
town.innerHTML=opts(towns,'町名を選択')
const shareMonth=Number(WSLink.ym?.slice(5))-1
const shareValid=WSLink.index>=0&&WSLink.ym.startsWith('2027-')&&valid(new Date(Date.UTC(2027,shareMonth,1)))
if(shareValid)month=shareMonth
const prior=WSLink.requested?(shareValid?R[WSLink.index]:null):R.find(x=>x.t===saved?.[0]&&x.a===saved[1])
if(prior){town.value=prior.t;changeTown();ch.value=prior.h;changeCh();zone.value=prior.a;show(prior)}
let last=+today()+Math.min(480,Math.max(449,clock().getUTCHours()*60+clock().getUTCMinutes()))
function tick(){let n=+today()+Math.min(480,Math.max(449,clock().getUTCHours()*60+clock().getUTCMinutes()));if(last!==n){last=n;show(active,false)}}
document.addEventListener('visibilitychange',tick);setInterval(tick,15000)
if(!$('dicdata'))return
const X=JSON.parse($('dicdata').textContent)
if(X.code!==D.code||X.name!==D.name)return
$('lookup').innerHTML='<div class="box"><h2>これは何ごみ？</h2><div class="row"><input type="search" id="item" aria-label="品物を検索" placeholder="品物を入力　例 フライパン"><button id="erase">消す</button></div><div class="row"><button id="take" class="cta">写真で調べる</button><button id="allItems">一覧を見る</button></div><small>'+esc(X.scope)+'　'+X.items.length+'件（条件別）'+'</small><div id="camera" hidden><p>1つの品物を中央に写してください。写真は端末内で処理し、送信・保存しません。初回はAIデータ約100MBを読み込みます。</p><div class="row"><button id="shoot">撮影する</button><button id="album">写真を選ぶ</button><button id="stop">閉じる</button></div><input type="file" hidden id="file" accept="image/*"><canvas hidden id="photo" width="224" height="224"></canvas><div id="guesses" role="status"></div></div><div id="answers"></div><small>'+link(X.links[0],X.name+'の公式案内')+'　資料確認 '+esc(X.checked)+'</small></div>'
const item=$('item'),answer=$('answers'),L=X.links
const norm=t=>t.normalize('NFKC').toLowerCase().replace(/[ァ-ヶ]/g,x=>String.fromCharCode(x.charCodeAt(0)-96)).replace(/[\s・()]/g,'').replaceAll('瓶','びん').replaceAll('罐','缶')
const synonyms={'だんぼーる':'段ボール','飲料缶':'缶','飲料びん':'びん','空き缶':'缶','新聞紙':'新聞','もばいるばってりー':'充電式電池','はんでぃふぁん':'扇風機','食器類':'食器','食品とれい':'トレイ','ぺっとぼとる本体':'ペットボトル'}
const risk=s=>/電池|ばってり|らいたー|すぷれー|刃|包丁|はさみ|かみそり|がす|針|薬品|蛍光|灯油|塗料|花火|充電|扇風機|ぼんべ|割れ|危険|注射|医療|液体|破損|膨張|発熱|内蔵|取り外せ|たばこ|水銀|りちうむ|発火|鋭利|電源|すまほ|すまーとふぉん|はんでぃふぁん|えあぞーる/.test(norm(s))
const help=link(L[2],'区の問い合わせ案内')
const guide=s=>'<p class="warn">⚠ 要確認　分解や穴開けをせず、状態と出し方を区に確認してください。 '+(/電池|ばってり|充電|扇風機|りちうむ|ふぁん/.test(norm(s))?link(L[3],'電池の案内'):/すぷれー|ぼんべ|らいたー/.test(norm(s))?link(L[4],'缶・ライターの案内'):/注射|医療/.test(s)?link(L[5],'在宅医療の案内'):'')+' '+help+'</p>'
let list=false,limit=15
const db=X.items.map(row=>({row,keys:[norm(row[0]),norm(row[4])]}))
function search(){
 const q=norm(item.value)
 if(X.code==='13106'&&q.includes('もばいるばってり')&&/膨|破損|へこ|発熱|変形|異常|漏れ|熱い|熱く|ふくら|ぱんぱん|こわれ|壊れ|煙|水没|割れ|液もれ/.test(q)){
  answer.innerHTML='<div class="warn" role="status"><b>要確認　モバイルバッテリー</b><p>'+esc(X.cellWarning)+'</p>'+link(L[3],'台東区の回収案内・相談先')+'</div>';return
 }
 if(!q&&!list){answer.innerHTML='';return}
 const keys=[q,norm(synonyms[q]||q)]
 const hits=db.filter(o=>o.keys.some(v=>v.includes(q)))
 if(!hits.length&&keys[1]!==q)hits.push(...db.filter(o=>o.keys.some(v=>v.includes(keys[1]))))
 hits.sort((a,b)=>Number(b.keys.includes(q))-Number(a.keys.includes(q)))
 answer.innerHTML=(risk(q)?guide(q):'')+(hits.length?'<p role="status">'+hits.length+'件　'+(hits.some(o=>o.keys.some(v=>v.includes(q)))?'':'関連候補です。')+'素材・大きさ・中身が合う項目を確認してください。大きなものは '+link(L[1],'粗大ごみの基準')+' も確認してください。</p>':'<p class="warn">該当なし。短い品名を入力するか、区の資料でご確認ください。 '+help+'</p>')
 for(const {row:[name,k,note,i]} of hits.slice(0,limit)){
  const el=document.createElement('div');el.className='result'
  const caution=risk(name+k+note)||risk(q)
  let box='<b>'+esc(name)+'</b><br>'
  if(X.code==='13106'&&name==='モバイルバッテリー'){
   box+='<p class="warn">要確認　'+esc(X.cellWarning)+'</p><strong>'+esc(k)+'</strong><p>'+esc(note)+'</p>'+link(L[1],'粗大ごみの条件を確認')
  }else if(caution)box+=guide(name+k+q)
  else{
   box+='<span class="tag">'+esc(k)+'</span>'+(note?'<p>'+esc(note)+'</p>':'')
   if(k.includes('粗大')||note.includes('粗大'))box+=' '+link(L[1],'申込先・料金を確認')
   if(/要確認|不可|その他|できま|対象外|拠点|事業|しません/.test(k))box+=' '+help
   if(active&&hits.length===1&&!note&&/^(可燃ごみ|不燃ごみ|燃やすごみ|燃やさないごみ)$/.test(k)&&active.d[k]&&!/[0-9０-９]|以上|以下|未満|超|除く|事業/.test(name))box+='<p>次回の通常予定　'+esc(active.a)+'　'+next(active.d[k])+'</p>'
  }
  el.innerHTML=box+'<small>'+link(X.urls[i],X.name+'の出典・条件を確認'+(X.urls[i].includes('#page=')?'（PDF '+X.urls[i].split('#page=')[1]+'ページ）':''))+'</small>'
  answer.append(el)
 }
 if(hits.length>limit){let more=document.createElement('button');more.textContent='続きを表示';more.onclick=()=>{limit+=25;search()};answer.append(more)}
}
refresh=search
item.oninput=()=>{limit=15;list=false;search()}
$('erase').onclick=()=>{item.value='';item.oninput();item.focus()}
$('allItems').onclick=()=>{list=true;item.value='';limit=15;search()}
let worker,seq=0,timer
const file=$('file'),photo=$('photo'),g=$('guesses')
$('take').onclick=()=>{$('camera').hidden=false;$('shoot').focus()}
$('shoot').onclick=()=>{file.setAttribute('capture','environment');file.click()}
$('album').onclick=()=>{file.removeAttribute('capture');file.click()}
let reusable=false
function stop(reuse=false){
 seq++;clearTimeout(timer);if(!reuse||!reusable){worker?.terminate();worker=null;reusable=false;}photo.hidden=true;photo.width=224;g.textContent='';file.value=''
}
$('stop').onclick=()=>{stop();$('camera').hidden=true}
function failed(){stop();g.textContent='判定できません。通信状況や画像形式を確認するか、品名を入力してください。'}
file.onchange=async()=>{
 const f=file.files[0];if(!f)return
 stop(true);const id=seq
 item.value='';item.oninput();g.textContent='端末内で判定を準備中…'
 try{
  const img=await createImageBitmap(f);if(id!==seq){img.close();return}
  const len=Math.min(img.width,img.height)
  const ctx=photo.getContext('2d');ctx.drawImage(img,(img.width-len)/2,(img.height-len)/2,len,len,0,0,224,224);img.close();photo.hidden=false
  reusable=false;worker??=new Worker('../ai/worker.js',{type:'module'});timer=setTimeout(failed,150000)
  worker.onerror=failed
  worker.onmessage=({data})=>{
   if(id!==seq)return
   if(data.ready){g.textContent='写真から候補を探しています…';return}
   if(!data.scores){failed();return}
   clearTimeout(timer);reusable=true
   let scores=data.scores
   g.innerHTML='<p class="warn">'+(scores[0][1]<.23||scores[0][1]-scores[1][1]<.015?'候補を絞り切れません。':'AIの推定です。')+' 写真と合う品名を選んでください。材質・電池・中身は判定できません。</p>'
   if(scores.slice(0,4).some(([n])=>risk(n)))g.innerHTML+=guide(scores.slice(0,4).map(a=>a[0]).join(''))
   const row=document.createElement('div');row.className='row';g.append(row)
   for(const [n] of scores.slice(0,4)){
    const b=document.createElement('button');b.textContent=n;b.onclick=()=>{item.value=n;item.oninput();answer.scrollIntoView({block:'nearest'})};row.append(b)
   }
   const other=document.createElement('button');other.textContent='該当なし・手入力';other.onclick=()=>$('erase').click();row.append(other)
  }
  worker.postMessage({pixels:ctx.getImageData(0,0,224,224).data})
 }catch{if(id===seq)failed()}
}
})()