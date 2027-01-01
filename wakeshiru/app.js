const $=s=>document.querySelector(s),input=$('#query'),only=$('#only'),list=$('#results'),home=$('#home'),all=JSON.parse($('#data').textContent)
function text(s){return s.normalize('NFKC').replace(/\s/g,'').toLowerCase().replace(/[ァ-ヶ]/g,c=>String.fromCharCode(c.charCodeAt(0)-96))}
function el(tag,s,c){const x=document.createElement(tag);x.textContent=s;if(c)x.className=c;return x}
function render(){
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
 $('#count').textContent=count+'件'+(document.querySelector('.hint').textContent.includes('11例')?'（確認済みの範囲）':'')
}
input.addEventListener('input',render)
only.onclick=()=>{only.setAttribute('aria-pressed',only.getAttribute('aria-pressed')!=='true');render()}
$('#reset').onclick=()=>{input.value='';only.setAttribute('aria-pressed','false');render();input.focus()}
render()
