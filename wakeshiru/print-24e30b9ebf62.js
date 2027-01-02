(()=>{
'use strict'
const holidays={"2026-01-01": "元日", "2026-01-12": "成人の日", "2026-02-11": "建国記念の日", "2026-02-23": "天皇誕生日", "2026-03-20": "春分の日", "2026-04-29": "昭和の日", "2026-05-03": "憲法記念日", "2026-05-04": "みどりの日", "2026-05-05": "こどもの日", "2026-05-06": "休日", "2026-07-20": "海の日", "2026-08-11": "山の日", "2026-09-21": "敬老の日", "2026-09-22": "休日", "2026-09-23": "秋分の日", "2026-10-12": "スポーツの日", "2026-11-03": "文化の日", "2026-11-23": "勤労感謝の日", "2027-01-01": "元日", "2027-01-11": "成人の日", "2027-02-11": "建国記念の日", "2027-02-23": "天皇誕生日", "2027-03-21": "春分の日", "2027-03-22": "休日", "2027-04-29": "昭和の日", "2027-05-03": "憲法記念日", "2027-05-04": "みどりの日", "2027-05-05": "こどもの日", "2027-07-19": "海の日", "2027-08-11": "山の日", "2027-09-20": "敬老の日", "2027-09-23": "秋分の日", "2027-10-11": "スポーツの日", "2027-11-03": "文化の日", "2027-11-23": "勤労感謝の日"}
const iso=d=>d.toISOString().slice(0,10)
const today=()=>new Date(Date.now()+32400000)
function holiday(k){
 const h=holidays[k]
 if(h!=='休日')return h
 const d=new Date(k)
 do{d.setUTCDate(d.getUTCDate()-1)
 if(d.getUTCDay()===0&&holidays[iso(d)])return '振替休日'
 }while(holidays[iso(d)])
 return '国民の休日'
}
function kind(d){return holiday(iso(d))||!d.getUTCDay()?'red':d.getUTCDay()===6?'blue':''}
const css=document.createElement('style')
css.textContent=`
#month .cal .ws-red{background-color:#fff0f1!important;color:#ac1636!important}
#month .cal .ws-blue{background-color:#eaf4ff!important;color:#105798!important}
#month .cal .ws-holiday:before{content:"祝";font-size:10px;display:inline-block;margin-right:1px}
#month .cal .ws-sub:before{content:"振"}
#month .cal button[aria-pressed=true]{outline:2px solid #07715d;outline-offset:-2px}
.ws-key{display:flex;gap:12px;flex-wrap:wrap;font-size:14px;margin:12px 0}
.ws-key span{padding:3px 8px;border-radius:5px;font-weight:bold}
.ws-print{background:#f3f8f7;border:1px solid #cedfdb;border-radius:14px;padding:14px;margin:16px 0;color:#123933}
.ws-print summary{cursor:pointer;font-size:17px;font-weight:bold}
.ws-print .ws-row{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:12px 0}
.ws-print label[hidden]{display:none}.ws-print label{display:block;min-width:0;font-size:14px}
.ws-print select,.ws-print button{width:100%;min-width:0;box-sizing:border-box;min-height:46px;padding:8px;font-size:16px;border-radius:9px}
.ws-print button{background:#066657;color:white;border:1px solid #066657;font-weight:bold}
.ws-print button+button{background:white;color:#07584e}
.ws-print button:disabled{opacity:.55}
.ws-print small{display:block;font-size:14px;line-height:1.55}
@media print{.ws-print{display:none}}`
document.head.append(css)
function mount(grid,month,area,day){
 const host=grid.closest('#month')
 if(!host)return
 grid.children[0].classList.add('ws-red')
 grid.children[6].classList.add('ws-blue')
 for(const el of grid.querySelectorAll('[data-day]')){
  const k=month+'-'+String(el.dataset.day).padStart(2,'0'),cat=kind(new Date(k)),h=holiday(k)
  if(cat)el.classList.add('ws-'+cat)
  if(h){el.classList.add('ws-holiday');if(h==='振替休日')el.classList.add('ws-sub')
   el.title=h;el.ariaLabel+=' '+h}
 }
 let box=host.querySelector('.ws-tools')
 if(!box){
  box=document.createElement('div');box.className='ws-tools'
  box.innerHTML=`<div class="ws-key"><span style="color:#105798;background:#eaf4ff">土曜</span><span style="color:#ac1636;background:#fff0f1">日曜・祝日（祝）・振替休日（振）</span></div>
  <details class="ws-print"><summary>印刷用カレンダーを作る</summary>
  <div class="ws-row"><label>期間<select><option value="1">今月のみ</option><option value="3">3か月</option><option value="6">半年</option><option value="12">1年</option></select></label>
  <label>印刷色<select><option>カラー</option><option>モノクロ</option></select></label></div>
  <label>レイアウト<select><option value="one">A4横1枚にまとめる</option><option value="split">1か月ごとにA4横1枚</option></select></label>
  <small class="ws-range"></small>
  <div class="ws-row"><button type="button">PDF 保存</button><button type="button">Word 保存</button></div>
  <small role="status"></small>
  <small>今月からの収集予定を印刷できます。Wordは印刷用画像です。祝日でも収集する場合があります。<a href="https://www8.cao.go.jp/chosei/shukujitsu/gaiyou.html" target="_blank" rel="noopener">祝日の出典（内閣府）</a></small></details>`
  host.append(box)
 }
 box.job=null
 const [period,mode,layout]=box.querySelectorAll('select'),buttons=box.querySelectorAll('button'),status=box.querySelector('[role=status]')
 period.disabled=mode.disabled=false
 const start=today(),y=start.getUTCFullYear(),m=start.getUTCMonth()
 const date=(i,n=1)=>new Date(Date.UTC(y,m+i,n))
 const label=d=>d.getUTCFullYear()+'年'+(d.getUTCMonth()+1)+'月'
 layout.onchange=period.onchange=()=>{layout.parentElement.hidden=+period.value===1;layout.disabled=false;box.querySelector('.ws-range').textContent=label(date(0))+(+period.value>1?' 〜 '+label(date(+period.value-1)):'')+'　全'+(layout.selectedIndex?period.value:1)+'ページ'}
 period.onchange()
 status.textContent=area?'':'地区を選び、必要な確認を済ませてください。'
 buttons.forEach((btn,i)=>{
  btn.disabled=!area
  btn.onclick=async()=>{
   const count=+period.value,mono=!!mode.selectedIndex,name=document.title.replace(/の(?:ごみ)?分別・収集日.*$/,''),pages=[],months=[],compact=count>1&&!layout.selectedIndex
   const title=name+'　'+area
   const id=Symbol();box.job=id
   for(const b of [...buttons,period,mode,layout])b.disabled=true
   try{
    for(let j=0;j<count;j++){
     status.textContent=(j+1)+' / '+count+' か月を作成中'
     await new Promise(resolve=>setTimeout(resolve,10))
     if(!box.isConnected||id!==box.job)return
     const first=date(j),days=[]
     for(let n=1;n<=date(j+1,0).getUTCDate();n++){
      const d=date(j,n),key=iso(d)
      days.push({n,cat:kind(d),h:holiday(key),items:day(key,d).filter(Boolean)})
     }
     if(compact)months.push({label:label(first),offset:first.getUTCDay(),days})
     else pages.push(paint(title,label(first),first.getUTCDay(),days,mono,iso(start),y+Math.floor((m+j)/12)))
    }
    if(compact)pages.push(sheet(title,months,mono,iso(start)))
    const file=i?word(pages):pdf(pages)
    const a=document.createElement('a');a.download=name+'_収集カレンダー_'+iso(date(0)).slice(0,7)+'_'+count+'か月_'+(compact?'1枚_':'')+(mono?'モノクロ':'カラー')+(i?'.docx':'.pdf')
    a.href=URL.createObjectURL(file);document.body.append(a);a.click();a.remove()
    setTimeout(()=>URL.revokeObjectURL(a.href),60000)
    status.textContent='作成しました。保存したファイルを開いて印刷してください。'
   }catch(e){status.textContent='作成できませんでした。期間を短くして再度お試しください。';console.error(e)}
   finally{if(id===box.job)for(const b of [...buttons,period,mode,layout])b.disabled=false}
  }
 })
}
window.wakeshiruPrint=mount
function paint(title,month,offset,days,mono,stamp,year){
 const canvas=document.createElement('canvas')
 canvas.width=2240;canvas.height=1584
 const g=canvas.getContext('2d'),ink='#141414',green=mono?ink:'#06594e'
 const rect=(x,y,w,h,color)=>{g.fillStyle=color;g.fillRect(x,y,w,h)}
 function text(t,x,y,px,width,color=ink,bold=false){
  g.font=(bold?'700 ':'400 ')+px+'px "Noto Sans JP","Yu Gothic",sans-serif'
  g.fillStyle=color;g.fillText(t,x,y,width)
 }
 rect(0,0,2240,1584,'white')
 text(month,70,114,70,480,green,true)
 text('ごみ収集カレンダー',585,109,47,800,ink,true)
 text('わけしる   /   作成 '+stamp,1560,107,32,600,green,true)
 text(title,74,175,36,2090,ink,true)
 const w=300,rows=Math.ceil((offset+days.length)/7),height=1140/rows
 const color=c=>mono?ink:c==='blue'?'#104f97':c==='red'?'#b11136':ink
 rect(70,208,2100,1210,mono?'#eee':'#edf3f2')
 Array.from('日月火水木金土').forEach((d,i)=>text(d,202+i*w,253,38,80,color(i===0?'red':i===6?'blue':''),true))
 for(const {n,cat,h,items} of days){
  const i=n+offset-1,x=70+i%7*w,y=268+Math.floor(i/7)*height
  rect(x,y,w,height,!cat?'white':mono?(cat==='red'?'#e1e1e1':'#f1f1f1'):cat==='red'?'#fff0f1':'#edf6ff')
  text(n,x+16,y+47,42,65,color(cat),true)
  if(h)text(h,x+92,y+43,27,198,color(cat),true)
  const lines=[]
  for(const t of items){
   if(lines.length&&lines.at(-1).length+t.length<=9&&lines.at(-1)!=='推定')lines[lines.length-1]+='・'+t
   else lines.push(t)
  }
  if(!lines.length)continue
  const lh=Math.min(42,(height-65)/lines.length)
  lines.forEach((v,j)=>text(v,x+15,y+52+(j+1)*lh,Math.min(33,lh*.89),270,ink,true))
 }
 g.strokeStyle=mono?'#555':'#859796';g.lineWidth=2
 for(let i=0;i<8;i++)rect(70+w*i,208,2,1210,g.strokeStyle)
 for(const y of [208,...Array.from({length:rows+1},(_,i)=>268+i*height)])rect(70,y,2102,2,g.strokeStyle)
 text('― 収集予定なし　　空欄の日も収集される場合があります　　推定 過去の曜日に基づく参考日　　要確認 公式案内を確認',70,1480,31,2100,ink,true)
 text('掲載は一部です。祝日も収集する場合があります。臨時変更や集積所の例外は自治体の公式資料をご確認ください。'+(year>2027?'祝日データは未収録です。':''),70,1536,28,2100)
 return jpeg(canvas)
}
function sheet(title,months,mono,stamp){
 const canvas=document.createElement('canvas')
 canvas.width=2240;canvas.height=1584
 const g=canvas.getContext('2d'),ink='#10191a',accent=mono?'#222':'#075e54'
 function box(x,y,w,h,c){g.fillStyle=c;g.fillRect(x,y,w,h)}
 function font(size,bold){g.font=(bold?'700 ':'400 ')+size+'px "Noto Sans JP","Yu Gothic",sans-serif'}
 function write(v,x,y,px,w,c=ink,align='left',bold=true){
  font(px,bold);g.fillStyle=mono?'#111':c;g.textAlign=align;g.fillText(v,x,y,w)
 }
 const n=months.length,cols=n===12?4:3,rows=n/cols
 const legend=new Map(),short={'もえるごみ':'可燃','可燃休止':'休止','要確認':'確認'}
 let serial=0
 function code(items){
  const key=items.join('・')
  if(!key)return ''
  if(legend.has(key))return legend.get(key)
  if(key.length<=2||key==='PET')return key
  const id=short[key]||String.fromCharCode(65+serial%26)+(serial>=26?Math.floor(serial/26):'')
  if(!short[key])serial++
  legend.set(key,id);return id
 }
 for(const m of months)for(const d of m.days){
  d.est=d.items.includes('推定')
  const items=d.items.filter(x=>x!=='推定')
  d.lines=n===3&&items.length<=4&&items.every(t=>t.length<=6)?items:[code(items)]
 }
 const notes=[]
 font(24,true)
 let line=''
 for(const [name,id] of legend){
  const t=id+'＝'+name
  if(line&&g.measureText(line+'　　'+t).width>2080){notes.push(line);line=''}
  line+=(line?'　　':'')+t
 }
 if(line)notes.push(line)
 const gap=22,w=(2100-gap*(cols-1))/cols,noteH=Math.min(204,notes.length*33)
 const h=(1298-noteH-gap*(rows-1))/rows
 box(0,0,2240,1584,'#fff')
 write('ごみ収集カレンダー',70,89,45,470,accent)
 write(months[0].label+' 〜 '+months.at(-1).label,600,88,39,800)
 write('わけしる　作成 '+stamp,2170,85,26,550,accent,'right')
 write(title,72,136,31,2096)
 const tone=t=>t==='red'?'#ab1435':t==='blue'?'#0a5294':ink
 months.forEach(({label,offset,days},idx)=>{
  const x=70+(idx%cols)*(w+gap),y=160+Math.floor(idx/cols)*(h+gap)
  const cap=n===3?84:n===6?54:40,week=n===3?63:n===6?42:29
  const cw=w/7,ch=(h-cap-week)/6
  box(x,y,w,cap,mono?'#d6d6d6':'#dceee9')
  write(label,x+14,y+cap*.75,cap*.66,w-28,accent)
  box(x,y+cap,w,week,mono?'#eee':'#f1f5f5')
  Array.from('日月火水木金土').forEach((t,i)=>write(t,x+(i+.5)*cw,y+cap+week*.79,week*.7,cw-5,tone(i===0?'red':i===6?'blue':''),'center'))
  for(const d of days){
   const j=offset+d.n-1,l=x+j%7*cw,top=y+cap+week+Math.floor(j/7)*ch
   if(d.cat)box(l,top,cw,ch,d.cat==='red'?(mono?'#e2e2e2':'#ffedef'):(mono?'#f2f2f2':'#e9f4ff'))
   const size=Math.min(n===3?36:28,ch*.45)
   write(d.n,l+5,top+size+1,size,cw*.47,tone(d.cat))
   const flags=(d.est?'※':'')+(d.h==='振替休日'?'振':d.h?'祝':'')
   if(flags)write(flags,l+cw-3,top+size,Math.min(size,20),cw*.41,d.h?tone('red'):accent,'right')
   const lh=Math.min(n===3?34:29,(ch-size-5)/d.lines.length)
   d.lines.forEach((v,i)=>write(v,l+cw/2,top+size+lh*(i+1),Math.min(lh*.9,27),cw-6,accent,'center'))
  }
  const border=mono?'#737373':'#96afac'
  for(let i=0;i<=7;i++)box(Math.round(x+i*cw),y+cap,1.5,h-cap,border)
  for(let i=0;i<=6;i++)box(x,Math.round(y+cap+week+i*ch),w,1.5,border)
 })
 notes.forEach((v,i)=>write(v,70,1460-noteH+(i+.84)*noteH/notes.length,Math.min(24,noteH/notes.length*.85),2100))
 write('― 収集予定なし　　空欄の日も収集される場合があります　　※ 推定　　確認 要確認　　祝 祝日　　振 振替休日',70,1500,26,2100)
 write('掲載は一部です。祝日も収集する場合があります。臨時変更や集積所の例外は自治体の公式資料をご確認ください。'+(months.at(-1).label.slice(0,4)>2027?'2028年以降の祝日は未収録です。':''),70,1540,24,2100,ink,'left',false)
 return jpeg(canvas)
}
function jpeg(canvas){
 const data=canvas.toDataURL('image/jpeg',.92)
 canvas.width=canvas.height=1
 if(!data.startsWith('data:image/jpeg;'))throw Error('image')
 const raw=atob(data.split(',')[1]),arr=new Uint8Array(raw.length)
 for(let i=0;i<arr.length;i++)arr[i]=raw.charCodeAt(i)
 return arr
}
const bytes=s=>new TextEncoder().encode(s)
function pdf(pages){
 let len=0
 const chunks=[],offsets=[0]
 function put(v){const b=typeof v==='string'?bytes(v):v;chunks.push(b);len+=b.length}
 function obj(n,...parts){offsets[n]=len;put(n+' 0 obj\n');parts.forEach(put);put('\nendobj\n')}
 put('%PDF-1.4\n%âãÏÓ\n')
 obj(1,'<< /Type /Catalog /Pages 2 0 R >>')
 obj(2,'<< /Type /Pages /Count '+pages.length+' /Kids ['+pages.map((_,i)=>(3+i*3)+' 0 R').join(' ')+'] >>')
 pages.forEach((p,i)=>{
  const n=3+i*3,cmd='q 842 0 0 595 0 0 cm /Cal Do Q'
  obj(n,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 842 595] /Resources << /XObject << /Cal '+(n+1)+' 0 R >> >> /Contents '+(n+2)+' 0 R >>')
  obj(n+1,'<< /Type /XObject /Subtype /Image /Width 2240 /Height 1584 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+p.length+' >>\nstream\n',p,'\nendstream')
  obj(n+2,'<< /Length '+cmd.length+' >>\nstream\n'+cmd+'\nendstream')
 })
 const x=len
 put('xref\n0 '+offsets.length+'\n0000000000 65535 f \n')
 for(const v of offsets.slice(1))put(String(v).padStart(10,'0')+' 00000 n \n')
 put('trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+x+'\n%%EOF\n')
 return new Blob(chunks,{type:'application/pdf'})
}
// Store JPEGs without recompression in an OOXML package.
function zip(files){
 const table=Uint32Array.from({length:256},(_,v)=>{
  for(let i=0;i<8;i++)v=(v>>>1)^((v&1)?0xedb88320:0)
  return v
 })
 const main=[],dir=[]
 let offset=0,size=0
 const le=(...numbers)=>new Uint8Array(numbers.flatMap(v=>[v&255,v>>>8&255]))
 for(const [path,value]of Object.entries(files)){
  const name=bytes(path),buf=typeof value==='string'?bytes(value):value
  let crc=-1
  for(const b of buf)crc=(crc>>>8)^table[(crc^b)&255]
  crc=~crc
  const n=buf.length,h=le(20,0,0,0,33,crc,crc>>>16,n,n>>>16,n,n>>>16,name.length,0)
  main.push(le(0x4b50,0x0403),h,name,buf)
  dir.push(le(0x4b50,0x0201,20),h,le(0,0,0,0,0,offset,offset>>>16),name)
  size+=46+name.length;offset+=30+name.length+n
 }
 const n=Object.keys(files).length
 return new Blob([...main,...dir,le(0x4b50,0x0605,0,0,n,n,size,size>>>16,offset,offset>>>16,0)],{type:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'})
}
function word(pages){
 const ns='http://schemas.openxmlformats.org/',rel=ns+'officeDocument/2006/relationships'
 const relations=s=>'<Relationships xmlns="'+ns+'package/2006/relationships">'+s+'</Relationships>'
 const files={'[Content_Types].xml':`<Types xmlns="${ns}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="jpg" ContentType="image/jpeg"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`,
 '_rels/.rels':relations(`<Relationship Id="rId1" Type="${rel}/officeDocument" Target="word/document.xml"/>`)}
 let body='',links=''
 pages.forEach((p,j)=>{
  const i=j+1,sz='cx="10080000" cy="7128000"'
  files['word/media/'+i+'.jpg']=p
  links+=`<Relationship Id="r${i}" Type="${rel}/image" Target="media/${i}.jpg"/>`
  body+=`<w:p><w:pPr>${j?'<w:pageBreakBefore/>':''}<w:spacing w:before="0" w:after="0"/><w:jc w:val="center"/></w:pPr><w:r><w:rPr><w:sz w:val="2"/></w:rPr><w:drawing><wp:inline><wp:extent ${sz}/><wp:docPr id="${i}" name="収集カレンダー ${i}"/><a:graphic><a:graphicData uri="${ns}drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="${i}" name="${i}.jpg"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="r${i}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext ${sz}/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`
 })
 files['word/_rels/document.xml.rels']=relations(links)
 files['word/document.xml']=`<w:document xmlns:w="${ns}wordprocessingml/2006/main" xmlns:r="${rel}" xmlns:wp="${ns}drawingml/2006/wordprocessingDrawing" xmlns:a="${ns}drawingml/2006/main" xmlns:pic="${ns}drawingml/2006/picture"><w:body>${body}<w:sectPr><w:pgSz w:w="16838" w:h="11906" w:orient="landscape"/><w:pgMar w:top="330" w:right="330" w:bottom="180" w:left="330" w:header="0" w:footer="0" w:gutter="0"/></w:sectPr></w:body></w:document>`
 return zip(files)
}
})()
