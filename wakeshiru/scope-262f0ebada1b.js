window.WakeCalendar=(()=>{
var U='unknown';
function isHttps(u){return typeof u==='string'&&/^https:\/\/[^\s\/?#]+/i.test(u)}
function isoOk(s){if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s))return false;var t=new Date(s+'T00:00:00Z');return !isNaN(t.getTime())&&t.toISOString().slice(0,10)===s}
function autoScope(d){if(!d||typeof d!=='object')return false;var a=d.areas;if(!Array.isArray(a)||a.length!==1||!a[0]||typeof a[0]!=='object')return false;if(d.scope!=='all'||d.verified!==true)return false;if(!isHttps(d.source)||d.source!==a[0].url)return false;var x=d.exceptions;if(x!==undefined&&x!==null&&!(Array.isArray(x)&&x.length===0))return false;return typeof d.code==='string'&&/^\d{5}$/.test(d.code)&&d.scopeCode===d.code}
function dayState(d,a,k){if(!d||typeof d!=='object'||!a||typeof a!=='object'||!Array.isArray(d.areas)||d.areas.indexOf(a)<0)return U;if(!isoOk(k)||!isoOk(d.start)||!isoOk(d.end)||d.start>d.end||k<d.start||k>d.end)return U;var c=Array.isArray(a.closed)&&a.closed.indexOf(k)>=0;var v=a.days&&typeof a.days==='object'&&Object.prototype.hasOwnProperty.call(a.days,k)?a.days[k]:undefined;var col=typeof v==='string'&&v.trim()!=='';if(c&&v!==undefined)return U;if(c)return a.closedVerified===true&&isHttps(a.url)&&a.closedSource===a.url?'none':U;return col?'collection':U}
function auditMonth(expected,actual){var S=['unknown','none','collection'],e=expected,x=actual;if(!Array.isArray(e)||!Array.isArray(x)||e.length!==x.length||e.length<28||e.length>31)return false;for(var i=0;i<e.length;i++){if(!(i in e)||!(i in x)||S.indexOf(e[i])<0||e[i]!==x[i])return false}return true}
function state(d,a,k){
 const s=dayState(d,a,k)
 if(s!=='collection')return s
 const t=a.days[k].trim()
 if(/^(収集は休み|収集なし|休み)$/.test(t))return 'none'
 if(/要確認|未確認|別途確認|原本確認|別途手続き確認|記載なし|不明|未定/.test(t))return 'unknown'
 return s
}
function mount(d){
 if(!autoScope(d)||d.code!==location.pathname.split('/')[2]||!isoOk(d.start)||!isoOk(d.end)||d.start>d.end)return null
 const area=d.areas[0],box=document.getElementById('collection'),month=document.getElementById('month')
 if(!box||month?.parentNode!==box||area.kind==='資料参照'||area.kind==='通常曜日'||area.weekly)return null
 const notice=document.createElement('p'),strong=document.createElement('strong'),link=document.createElement('a')
 strong.textContent='全域共通　住所の選択は不要です'
 link.href=d.source;link.textContent='公式資料を開く';link.target='_blank';link.rel='noopener noreferrer'
 notice.id='commonNotice'
 notice.append(strong,document.createElement('br'),d.start+' 〜 '+d.end,document.createElement('br'),d.complete?'収集なしは、家庭ごみの通常収集がない日です。':'掲載は一部の品目です。空白を収集なしとは判断せず、未確認の日は「要確認」と表示します。',document.createElement('br'),'集積所の掲示や時間、臨時変更もご確認ください。',link)
 for(const e of Array.from(box.children)){
  if(e===month)break
  if(!['H2','A'].includes(e.tagName))e.style.display='none'
 }
 box.querySelector('h2').after(notice,month)
 return area
}
function value(d,a,k){
 const s=state(d,a,k)
 return s==='none'?'収集なし':s==='collection'?a.days[k]:null
}
return {mount,value,state,auditMonth,autoScope}
})()
