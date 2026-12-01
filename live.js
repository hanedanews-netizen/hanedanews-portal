'use strict';
(async()=>{
 const section=document.getElementById('liveStatus'),list=document.getElementById('liveCards'),status=document.getElementById('liveMessage');
 const text=(tag,value)=>{const n=document.createElement(tag);n.textContent=value;return n};
 const refresh=async()=>{
 try{
 const res=await fetch('https://raw.githubusercontent.com/hanedanews-netizen/hanedanews-portal/main/live-status.json',{cache:'no-store',signal:AbortSignal.timeout(8000)});
 if(!res.ok)throw Error('unavailable');
 const d=await res.json(),age=Date.now()-Date.parse(d.checked_at);
 if(!Number.isFinite(age)||age<0||age>45*60000)throw Error('stale');
 const rows=d.broadcasts.filter(x=>/^[A-Za-z0-9_-]{11}$/.test(x.id)&&typeof x.title==='string'&&['live','upcoming','ended'].includes(x.state));
 list.replaceChildren();
 const active=rows.filter(x=>x.state!=='ended');section.classList.toggle('has-live',active.length>0);
 for(const x of (active.length?active:rows.filter(x=>x.state==='ended').sort((a,b)=>(b.ended||'').localeCompare(a.ended||'')).slice(0,3))){
 const card=text('article','');card.className='card cardbody';
 const label=text('strong',x.state==='live'?'● LIVE 配信中':x.state==='upcoming'?'配信予定':'配信終了・アーカイブ');if(x.state==='live')label.style.color='#bd2535';
 const a=text('a',x.title);a.href='https://www.youtube.com/watch?v='+x.id;
 const time=x.state==='upcoming'?x.scheduled:x.state==='live'?x.started:x.ended;
 card.append(label,a);if(time&&Number.isFinite(Date.parse(time)))card.append(text('small',new Date(time).toLocaleString('ja-JP',{timeZone:'Asia/Tokyo'})+' JST'));
 list.append(card);
 }
 status.textContent=(active.length?'公開ライブ情報':'確認対象に配信中・予定の動画なし')+' ｜ 最終確認 '+new Date(d.checked_at).toLocaleString('ja-JP',{timeZone:'Asia/Tokyo'})+' JST';
 }catch{section.classList.remove('has-live');list.replaceChildren();status.textContent='ライブ状態は未確認です。公式チャンネルで最新情報をご確認ください。'}
 };
 await refresh();setInterval(refresh,60000);
})();
