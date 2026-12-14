'use strict';
(()=>{
 const data=window.PORTAL_DATA,entries=data.entries;
 const sorted=[...entries].sort((a,b)=>(b.publishedAt||b.date||'').localeCompare(a.publishedAt||a.date||''));
 const node=(tag,t,c)=>{const n=document.createElement(tag);if(t)n.textContent=t;if(c)n.className=c;return n};
 const href=(e,t)=>{const a=node('a',t);a.href=e.url;return a};
 const valid=e=>e&&((e.media==='note'&&/^n[0-9a-f]+$/.test(e.id)&&e.url==='https://note.com/hanedayukimasa/n/'+e.id)||(e.media==='YouTube'&&/^[A-Za-z0-9_-]{11}$/.test(e.id)&&e.url==='https://www.youtube.com/watch?v='+e.id));
 function preferredVideoRows(rows){
 const liveMark=/(?:^|[\s【(])(?:ライブ(?:配信(?:中)?|版)?|生配信(?:中)?|生中継|live(?:stream)?)(?=$|[\s!‼️】)])/iu;
 const editMark=/(?:4k(?:画質)?版|高画質(?:版)?|編集(?:済み)?版|録画版|hd(?:画質)?版|ai字幕入り版)[\s!‼️。・【】()]*$/iu;
 const partial=/(?:ダイジェスト|切り抜き|ショート|shorts|別視点|予告|前編|後編)/iu;
 const parse=x=>{
  const title=x.title.normalize('NFKC').trim(),state=x.videoMeta?.source==='youtube-data-api'?x.videoMeta.state:null;
  const live=state==='ended'||state==='live'||state==='upcoming'||(!state&&(x.kind==='ライブ'||liveMark.test(title)));
  const edited=editMark.test(title);
  const clean=title.replace(/(?:^|[\s【(])(?:ライブ(?:配信(?:中)?|版)?|生配信(?:中)?|生中継|live(?:stream)?)(?=$|[\s!‼️】)])/giu,' ').replace(editMark,'').replace(/速報版[\s!‼️]*$/u,'').replace(/定例記者会見/g,'定例会見');
  const dates=[...clean.matchAll(/(?:(\d{4})年\s*)?(\d{1,2})月\s*(\d{1,2})日/gu)];
  const event=dates.length===1?dates[0]:null;
  const core=clean.replace(/(?:(\d{4})年\s*)?\d{1,2}月\s*\d{1,2}日/gu,'').replace(/[\s!‼️。・【】()]/gu,'').toLowerCase();
  return {x,state,live,edited,core,event,time:Date.parse(x.publishedAt||x.date||''),partial:partial.test(title)};
 };
 const sameDate=(a,b)=>!a||!b||(+a[2]===+b[2]&&+a[3]===+b[3]&&(!a[1]||!b[1]||a[1]===b[1]));
 const similarity=(a,b)=>{
  if(a===b)return 1;
  let prev=Array.from({length:b.length+1},(_,i)=>i);
  for(let i=1;i<=a.length;i++){const cur=[i];for(let j=1;j<=b.length;j++)cur[j]=Math.min(cur[j-1]+1,prev[j]+1,prev[j-1]+(a[i-1]===b[j-1]?0:1));prev=cur;}
  return 1-prev[b.length]/Math.max(a.length,b.length,1);
 };
 const videos=rows.filter(x=>x.media==='YouTube'&&typeof x.title==='string').map(parse);
 const hide=new Set();
 for(const old of videos){
  if(old.state==='live'||old.state==='upcoming'||old.edited||old.partial||!Number.isFinite(old.time)||old.core.length<12)continue;
  for(const newer of videos){
   if(newer.x.id===old.x.id||newer.live||newer.partial||(newer.state&&newer.state!=='recorded')||!Number.isFinite(newer.time)||newer.time<=old.time)continue;
   if(!old.live&&!newer.edited)continue;
   if(!sameDate(old.event,newer.event))continue;
   const bothDates=old.event&&newer.event;
   const delta=newer.time-old.time;
   if(delta>(bothDates?7:2)*86400000)continue;
   const exact=old.core===newer.core;
   // Fuzzy matching is limited to dated, explicitly marked live/edit pairs with a shared long prefix.
   const fuzzy=bothDates&&old.live&&newer.edited&&old.core.length>=24&&newer.core.length>=24&&old.core.slice(0,12)===newer.core.slice(0,12)&&similarity(old.core,newer.core)>=0.9;
   if(exact||fuzzy){hide.add(old.x.id);break;}
  }
 }
 return rows.filter(x=>x.media!=='YouTube'||!hide.has(x.id));
}
 const rows=sorted.filter(valid);
 const preferredRows=preferredVideoRows(rows);
 const meta=e=>node('div',e.media+' ｜ '+(e.date||'公開日未設定'),'muted');
 function cover(e){
 const a=href(e,'');a.className='cover-link';a.setAttribute('aria-label',e.title);
 if(e.media==='YouTube'){const img=node('img','','thumb');img.src='https://i.ytimg.com/vi/'+e.id+'/hqdefault.jpg';img.alt='';img.loading='lazy';img.onerror=()=>img.replaceWith(textCover(e));a.append(img,node('span','▶','playmark'))}
 else if(typeof e.image==='string'&&/^https:\/\/(?:assets\.st-note\.com|note-cdn\.imgix\.net|d2l930y2yx77uc\.cloudfront\.net)\//.test(e.image)){const img=node('img','','thumb');window.portalApplyNoteCover(img,e);img.alt='';img.loading='lazy';img.onerror=()=>img.replaceWith(textCover(e));a.append(img)}
 else a.append(textCover(e));
 return a;
 }
 function textCover(e){const d=node('div','','news-text-cover');d.append(node('small',e.media+' / '+(e.topic||'ニュース')),node('strong',e.title));return d}
 function tile(e,lead=false){const c=node('article','',lead?'lead-story':'news-tile'),h=node('h3');h.append(href(e,e.title));c.append(cover(e),meta(e),h);return c}
 const pick=preferredRows.find(e=>e.media==='note'&&e.image)||preferredRows[0];
 if(pick)document.getElementById('editorLead').append(tile(pick,true));
 const headlines=document.getElementById('editorHeadlines');
 for(const e of preferredRows.filter(e=>e.id!==pick?.id).slice(0,5)){const a=node('article','','headline'),h=node('h3');h.append(href(e,e.title));a.append(meta(e),h);headlines.append(a)}
 for(const [m,id] of [['note','latestArticles'],['YouTube','latestVideos']])for(const e of preferredRows.filter(e=>e.media===m).slice(0,4))document.getElementById(id).append(tile(e));
 const status=document.getElementById('editorialStatus');
 status.textContent=['YouTube','note'].map(m=>{const t=data.sync?.[m];return m+'：'+(t&&Number.isFinite(Date.parse(t))?new Date(t).toLocaleString('ja-JP',{timeZone:'Asia/Tokyo'})+' JST 最終取得成功（'+((data.syncModes?.[m]||data.syncMode)==='automatic'?'定期実行':(data.syncModes?.[m]||data.syncMode)==='manual'?'手動確認':'実行方式未確認')+'）':'取得成功日時未確認')}).join(' ｜ ');
 const topics=document.getElementById('editorialTopics');
 if(topics)for(const name of ['個人情報管理','新空港線','2連ポスター','コンビニ交付','議会・AI','選挙・政治活動','記者会見','教育・社会']){
 const subset=rows.filter(e=>e.topic===name);if(!subset.length)continue;
 const c=node('article','','card cardbody'),h=node('h3'),a=node('a',name+'（'+subset.length+'件）');a.href='?topic='+encodeURIComponent(name)+'#feed';h.append(a);c.append(h);
 for(const item of subset.slice(0,2))c.append(href(item,item.title));topics.append(c);
 }
 const options=document.getElementById('searchOptions');const q=new URLSearchParams(location.search);if(q.size)options.open=true;
 for(const a of document.querySelectorAll('[data-feed-media]'))a.addEventListener('click',()=>{const b=[...document.getElementById('tabs').children].find(b=>b.dataset.media===a.dataset.feedMedia);if(b)b.click()});
})();
