const $=s=>document.querySelector(s),input=$('#query'),only=$('#only'),list=$('#results'),home=$('#home'),all=JSON.parse($('#data').textContent)
function text(s){return s.normalize('NFKC').replace(/\s/g,'').toLowerCase().replace(/[ァ-ヶ]/g,c=>String.fromCharCode(c.charCodeAt(0)-96))}
function el(tag,s,c){const x=document.createElement(tag);x.textContent=s;if(c)x.className=c;return x}
const prefPage=location.pathname.includes('/wakeshiru/pref/')
const prefName=prefPage?document.querySelector('h1').textContent.replace(/の市区町村$/,''):''
if(prefPage){
 document.body.classList.add('prefPage')
 const live=all.filter(a=>a.ready).length
 const hint=$('.hint')
 hint.replaceChildren(el('span','掲載中 '+live,'onKey'),el('span','未掲載 '+(all.length-live),'offKey'))
 only.hidden=!live||live===all.length
 $('.hero p').textContent=live?'緑の自治体名を選ぶと、分別と収集日の案内が開きます。':'この地域のごみ出し案内は準備中です。'
 list.className='cityGroups'
}
function compact(a,children,q,matched,groups){
 const key=a.kind==='政令指定都市'?'市':a.kind
 if(!groups.has(key)){
  const section=el('section',''),heading=el('h2',key),grid=el('div','','cityGrid')
  const badge=el('span','')
  heading.append(badge);section.append(heading,grid)
  list.append(section);groups.set(key,{grid,badge})
 }
 const {grid,badge}=groups.get(key)
 const box=el('div','','cityCell'),name=a.full.slice(prefName.length)
 const tile=el(a.ready?'a':'span',name,a.ready?'cityTile available':'cityTile pending')
 tile.title=a.full+'　'+a.id+' / '+a.code6
 if(a.ready){
  tile.href='/wakeshiru/'+a.id+'/'
  tile.setAttribute('aria-label',a.full+' 掲載中')
 }else tile.append(el('span',' 未掲載','visuallyHidden'))
 box.append(tile)
 if(a.wards.length){
  const wards=q&&!matched?children:a.wards
  const detail=el('details','','wardList')
  detail.open=!!q&&children.length>0
  const toggle=el('summary','行政区 '+wards.length)
  toggle.setAttribute('aria-label',name+'の行政区 '+wards.length)
  detail.append(toggle)
  for(const w of wards){
   const row=el('div',w.full.replace(a.full,''))
   row.title=w.full+'　'+w.id+' / '+w.code6
   detail.append(row)
  }
  box.append(detail)
 }
 grid.append(box);badge.textContent=grid.childElementCount+'件'
}

function render(){
 const groups=new Map()
 const q=text(input.value),active=only.getAttribute('aria-pressed')==='true'
 home.hidden=!!q||active||location.pathname.includes('/pref/')
 list.hidden=!home.hidden
 if(list.hidden){$('#count').textContent='';return}
 list.replaceChildren()
 let count=0
 for(const a of all){
  if(active&&!a.ready)continue
  const match=row=>[row.full,row.kana,row.id,row.code6].some(s=>s&&text(s).includes(q))
  const children=a.wards.filter(match)
  if(q&&!match(a)&&!children.length)continue
  count++
  if(prefPage){compact(a,children,q,match(a),groups);continue}
  const line=el('div','','town'),label=el('div','')
  label.append(el('b',a.full),el('small',a.kind+'　'+a.id+'  ·  '+a.code6))
  line.append(label,el('em',a.ready?'掲載中':'未掲載',a.ready?'live':''))
  if(a.ready){const link=el('a','案内を見る ›');link.href='/wakeshiru/'+a.id+'/';link.setAttribute('aria-label',a.full+'の案内を見る');line.append(link)}
  list.append(line)
  if(a.wards.length){
   const details=el('details','','children');details.open=!!q&&children.length>0
   details.append(el('summary','行政区（'+(q&&!match(a)?children:a.wards).length+'）'))
   for(const w of (q&&!match(a)?children:a.wards))details.append(el('div',w.full+'　'+w.id+' · '+w.code6,'town'))
   list.append(details)
  }
 }
 if(!count)list.append(el('p',all.length?'該当する自治体はありません。':'自治体データの確認待ちです。','empty'))
 $('#count').textContent=prefPage&&!q&&!active?'':count+'件'+(document.querySelector('.hint').textContent.includes('11例')?'（確認済みの範囲）':'')
}
input.addEventListener('input',render)
only.onclick=()=>{only.setAttribute('aria-pressed',only.getAttribute('aria-pressed')!=='true');render()}
$('#reset').onclick=()=>{input.value='';only.setAttribute('aria-pressed','false');render();input.focus()}
render()
