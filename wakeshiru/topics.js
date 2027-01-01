(()=>{
 const q=document.querySelector('#query'),sections=[...document.querySelectorAll('.topics')],status=document.querySelector('#found'),jump=document.querySelector('.jump')
 const norm=v=>v.normalize('NFKC').toLowerCase().replace(/[ァ-ヶ]/g,c=>String.fromCharCode(c.charCodeAt(0)-96)).replace(/[\s・、-]/g,'')
 const data=[...document.querySelectorAll('.topic')].map(a=>[a,norm(a.textContent+a.dataset.words)])
 function apply(){
  const words=q.value.trim().split(/[\s　]+/).map(norm).filter(Boolean)
  let n=0
  for(const [a,s] of data){a.hidden=!words.every(w=>s.includes(w));if(!a.hidden)n++}
  for(const sec of sections)sec.hidden=!sec.querySelector('.topic:not([hidden])')
  jump.hidden=!!words.length
  status.textContent=words.length?(n?n+'件の案内が見つかりました。':'該当する案内がありません。分別資料から品名をお探しください。'):''
  document.querySelector('#fallback').hidden=n!==0
 }
 q.addEventListener('input',apply)
 document.querySelector('#reset').onclick=()=>{q.value='';apply();q.focus()}
 window.addEventListener('pageshow',apply)
 apply()
})()
