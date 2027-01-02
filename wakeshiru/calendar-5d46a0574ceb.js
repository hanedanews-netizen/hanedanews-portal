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
const valid=d=>stamp(d)>='2027-01-01'&&stamp(d)<=D.regularEnd
function uncertain(d){
 if(!valid(d))return '年度・期間を確認'
 if(stamp(d)>'2027-03-31')return D.skip.includes(stamp(d))?'祝日・年末要確認':''
 if([1,3,16,22].includes(c))return d.getUTCMonth()===0&&d.getUTCDate()<4?'年始休止':''
 if(d.getUTCMonth()===0&&d.getUTCDate()<4)return [4,8,9,11,13,14,15,17,19,20,23].includes(c)?'年始休止':'年始要確認'
 if(['01-11','02-11','02-23','03-21','03-22'].includes(stamp(d).slice(5))&&![4,8,9,11,15,17,18].includes(c))return '祝日要確認'
 return ''
}
function match(rule,d){
 if(stamp(d)>'2027-03-31'&&(Array.isArray(rule)||rule.startsWith('隔週')))return null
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
  if(match(rule,d))return fmt(d)+(reason?' '+reason:!i&&clock().getUTCHours()*60+clock().getUTCMinutes()>=450?' 通常地区のみ（早朝地区は締切済み）':'')
 }
 return '次回未掲載'
}
$('district').innerHTML='<div class="box"><h2>収集カレンダー</h2><p>郵便番号を入力するか、町名から選べます。集積所の所在地で確認してください。</p><div class="row"><input id="zip" aria-label="郵便番号" placeholder="郵便番号 7桁" inputmode="numeric" maxlength="10" autocomplete="off"><button id="clearArea">設定を消す</button></div><small role="status" id="zipMsg"></small><div class="fields"><label>町名<select id="town"></select></label><label hidden id="chBox">丁目<select id="ch"></select></label><label hidden id="zoneBox">収集地区・建物<select id="zone"></select></label></div><small>集合住宅・個別ルートは掲示も確認してください。選択した地区はこの端末だけに保存します。</small><div id="schedule" aria-live="polite"></div><small>資料確認 2027年1月1日 ／ 4月以降は曜日表による通常予定です。臨時変更は区の最新情報を優先してください。</small><div class="row">'+link(D.src,'区の収集案内')+link(D.ny,'休止・変更の確認')+'</div></div>'
const town=$('town'),ch=$('ch'),zone=$('zone'),zip=$('zip')
function show(r,save=true){
 active=r
 try{if(save&&!WSLink.restoring){if(r)localStorage.setItem(key,JSON.stringify([r.t,r.a]));else localStorage.removeItem(key)}}catch{$('zipMsg').textContent='この端末では保存できません。'}
 refresh()
 const s=$('schedule');s.innerHTML=''
 if(!r){WSLink.ward(D,null,month);return}
 const rules=Object.entries(r.d)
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
 const describe=d=>uncertain(d)||types(d).map(i=>rules[i][0]).join('・')||(rules.some(([,v])=>match(v,d)===null)?'日程未掲載':'収集予定なし')
 const now=clock(),mins=now.getUTCHours()*60+now.getUTCMinutes()
 if(c===16)title+='<p>池袋駅周辺の繁華街地域などは早朝収集にご注意ください。</p>'
 title+='<div class="warn">通常の収集予定です。年始・臨時変更、個別収集は区の案内を確認してください。'+(c===9?'朝8時まで。早朝地区は7時30分まで。':'当日の締切は区の案内で確認してください。')+'</div>'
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
  let body=(month>=3?'<p>曜日表による通常予定です。祝日や臨時変更は公式案内をご確認ください。</p>':'')+'<div class="wk-key">'+rules.map(([k,v],i)=>match(v,today())===null?'':'<span>'+badge(i)+(k==='資源'||k==='古紙'||k==='不燃'||k==='可燃'||k==='プラ'?'':esc(k))+'</span>').join('')+'</div><div class="row between"><button id="prev" aria-label="前月" '+(month===0?'disabled':'')+'>‹</button><b>2027年 '+(month+1)+'月</b><button id="next" aria-label="翌月" '+(month>=Number(D.regularEnd.slice(5,7))-1?'disabled':'')+'>›</button></div><div class="cal">'+[...dow].map(x=>'<b>'+x+'</b>').join('')
  for(let d=new Date(Date.UTC(2027,month,1));d.getUTCMonth()===month;d=new Date(+d+day)){
   const n=d.getUTCDate(),reason=uncertain(d)
   body+='<button data-day="'+n+'" aria-label="'+esc(fmt(d)+' '+describe(d))+'" class="'+(+d===+today()?'today':'')+'" style="'+(n===1?'grid-column:'+(d.getUTCDay()+1):'')+'">'+n+(reason?('<span class="wk wk-hold" aria-hidden="true">'+(reason==='年始休止'?'―':reason.includes('要確認')?'要確認':'')+'</span>') :types(d).flatMap(i=>calendarItems(rules[i][0]).map(t=>'<span class="wk wk-'+t.style+'" aria-hidden="true">'+esc(t.text)+'</span>')).join('')||(describe(d)==='収集予定なし'?'<span class="wk wk-other" aria-hidden="true">―</span>':''))+'</button>'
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
if(c!==9)return
$('lookup').innerHTML='<div class="box"><h2>これは何ごみ？</h2><div class="row"><input type="search" id="item" aria-label="品物を検索" placeholder="品物を入力　例 フライパン"><button id="erase">消す</button></div><div class="row"><button id="take" class="cta">写真で調べる</button><button id="allItems">一覧を見る</button></div><small>品川区の品目一覧380行 ＋ 資源・家電の補足7件</small><div id="camera" hidden><p>1つの品物を中央に写してください。写真は端末内で処理し、送信・保存しません。初回はAIデータ約100MBを読み込みます。</p><div class="row"><button id="shoot">撮影する</button><button id="album">写真を選ぶ</button><button id="stop">閉じる</button></div><input type="file" hidden id="file" accept="image/*"><canvas hidden id="photo" width="224" height="224"></canvas><div id="guesses" role="status"></div></div><div id="answers"></div><small>'+link(D.links[0],'品川区 資源・ごみ品目一覧')+'　2026年10月20日更新</small></div>'
const item=$('item'),answer=$('answers'),aliases={'飲料缶':'缶（飲食用）','空き缶':'缶（飲食用）','アルミ缶':'缶（飲食用）','空きびん':'びん（飲食用）','飲料びん':'びん（飲食用）','瓶':'びん','ダンボール':'段ボール','モバイルバッテリー':'小型充電式電池','充電池':'小型充電式電池','ノートパソコン':'パソコン','ベッド':'ベット','ペットボトル本体':'ペットボトル','ハンディファン':'充電式扇風機','ハンディ扇風機':'充電式扇風機'}
const norm=t=>t.normalize('NFKC').toLowerCase().replace(/[ァ-ヶ]/g,x=>String.fromCharCode(x.charCodeAt(0)-96)).replace(/[\s・()]/g,'')
const lookup=t=>norm(Object.entries(aliases).find(([a])=>norm(a)===norm(t))?.[1]||t)
const help='要確認。品川区清掃事務所 03-3490-7051　'+link(D.links[4],'相談窓口')
let list=false,limit=15
function search(){
 const q=lookup(item.value),fan=/はんでぃ|充電|小型|携帯/.test(q)&&/ふぁん|扇風機|せんぷうき/.test(q)
 let rows=D.items.filter(([n,k,m,i,y])=>norm(n).includes(q)||norm(y).includes(q))
 if(!q&&!list){answer.innerHTML='';return}
 if(fan||/破損|膨張|発熱|内蔵|取り外せ/.test(q)){answer.innerHTML='<div class="warn">一般ごみに混ぜず、分解せずに相談してください。'+help+' '+link(D.links[3],'電池の案内')+'</div>';return}
 if(!rows.length||q==='鉛筆削り器'&&!rows.some(r=>norm(r[0])===q)){answer.innerHTML='<p class="warn">一致する品目がありません。短い品名でもう一度検索してください。'+help+'</p>';return}
 rows.sort((a,b)=>Number(norm(b[0])===q)-Number(norm(a[0])===q))
 answer.innerHTML='<p role="status">'+rows.length+'件　素材や用途も確認してください。</p>'
 for(const [name,k,note,i] of rows.slice(0,limit)){
  const el=document.createElement('div');el.className='result'
  const risk=/電池|バッテリー|ライター|スプレー|刃|包丁|はさみ|カミソリ|ガス|針|薬品|蛍光|灯油|塗料|花火|充電|扇風機|ボンベ|割れ|危険|注射|医療|液体/.test(name+note)
  const regular=['燃やすごみ','資源','陶器・ガラス・金属ごみ'].includes(k)
  const size=note.includes('一辺がおおむね30cm')
  let box='<b>'+esc(name)+'</b><br><span class="tag">'+esc(k)+'</span>'
  if(note)box+='<p>'+esc(note)+'</p>'
  if(name==='扇風機')box+='<p class="warn">充電式・電池内蔵型はこの区分で判断せず、分解せずに清掃事務所へ。</p>'
  if(risk)box+='<p>'+help+'</p>'
  if(/電池|バッテリー|充電|扇風機/.test(name))box+=link(D.links[3],'充電式・ボタン電池の案内')+' '
  if(k==='粗大ごみ'||size)box+=link(D.links[2],'粗大ごみの申込案内')+' '
  if(k.includes('収集できません')||k.includes('拠点'))box+=link(D.links[4],'窓口の確認')+' '
  if(regular&&!risk){
   const date=active&&active.d[k]?'次回の通常予定　'+esc(active.a)+'　'+next(active.d[k]):'<a href="#district">地区を選んで次回を確認</a>'
   if(size)box+='<details><summary>最長の辺が30cm以内の場合</summary>'+date+'</details>'
   else if(!note||i===1&&name!=='びん（飲食用）'&&name!=='缶（飲食用）')box+='<p>'+date+'</p>'
  }
  el.innerHTML=box+'<small>'+link(D.links[i],i===5?'品川区 家電の出し方':i?'品川区 資源の出し方':'品川区 品目一覧')+'</small>';answer.append(el)
 }
 if(rows.length>limit){let more=document.createElement('button');more.textContent='続きを表示';more.onclick=()=>{limit+=25;search()};answer.append(more)}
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
