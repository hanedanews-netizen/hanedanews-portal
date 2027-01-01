const input=document.querySelector('input'),links=[...document.querySelectorAll('.links a')],statusLine=document.querySelector('#found')
const norm=s=>s.normalize('NFKC').toLowerCase().replace(/[ァ-ヶ]/g,c=>String.fromCharCode(c.charCodeAt(0)-96)).replace(/\s/g,'')
function filter(){
 const q=norm(input.value)
 let n=0
 for(const a of links){a.hidden=!!q&&!norm(a.textContent+a.dataset.terms).includes(q);if(!a.hidden)n++}
 statusLine.textContent=!q?'':n?n+'件の関連資料があります。':'専用の案内が見つかりません。下の分別資料で品名をご確認ください。'
 links[0].hidden=false
}
input.oninput=filter
document.querySelector('#reset').onclick=()=>{input.value='';filter();input.focus()}
filter()
