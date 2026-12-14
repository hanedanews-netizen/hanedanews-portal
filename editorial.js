'use strict';
(()=>{
 const data=window.PORTAL_DATA,entries=data.entries;
 const sorted=[...entries].sort((a,b)=>(b.publishedAt||b.date||'').localeCompare(a.publishedAt||a.date||''));
 const node=(tag,t,c)=>{const n=document.createElement(tag);if(t)n.textContent=t;if(c)n.className=c;return n};
 const href=(e,t)=>{const a=node('a',t);a.href=e.url;return a};
 const valid=e=>e&&((e.media==='note'&&/^n[0-9a-f]+$/.test(e.id)&&e.url==='https://note.com/hanedayukimasa/n/'+e.id)||(e.media==='YouTube'&&/^[A-Za-z0-9_-]{11}$/.test(e.id)&&e.url==='https://www.youtube.com/watch?v='+e.id));
 function preferredVideoRows(rows,auditOnly=false){
 const marker=/(?:^|[\s【(])(?:ライブ(?:配信(?:中)?|版)?|生配信(?:中)?|生中継|live(?:stream)?|速報版|暫定版|先行公開版|(?:360p|480p|720p|1080p|1440p|2160p|4k|fhd|uhd|hd)(?:画質)?(?:版)?|高画質(?:版)?|低画質版|編集(?:済み)?版|完全版|完成版|(?:ai)?字幕入り版|字幕修正版|訂正版|修正版|録画版)(?=$|[\s!！‼️。・】)])/giu;
 const datePattern=/(?:(\d{4})年\s*)?(\d{1,2})月\s*(\d{1,2})日/gu;
 const parse=x=>{
  const t=x.title.normalize('NFKC'),state=x.videoMeta?.source==='youtube-data-api'?x.videoMeta.state:null;
  const marks=[...t.matchAll(marker)].map(m=>m[0].trim().toLowerCase()),dates=[...t.matchAll(datePattern)];
  const event=dates.length===1&&dates[0][1]?dates[0].slice(1).map(Number).join('-'):null;
  const core=t.replace(marker,' ').replace(datePattern,'').replace(/定例記者会見/g,'定例会見').replace(/[\s\p{P}\p{S}\uFE0F]/gu,'').toLowerCase();
  const live=state==='ended'||(!state&&(x.kind==='ライブ'||marks.some(m=>/ライブ|live|生配信|生中継/i.test(m))));
  const active=state==='live'||state==='upcoming'||(!state&&/ライブ配信中|生配信中/u.test(t));
  const rank=marks.some(m=>/訂正版|修正版/.test(m))?60:marks.some(m=>/4k|2160p|uhd|高画質/.test(m))?50:marks.some(m=>/字幕|完全版|完成版|編集/.test(m))?40:marks.some(m=>/1080p|1440p|fhd|hd|録画版/.test(m))?30:marks.some(m=>/速報|暫定|先行|720p|480p|360p|低画質/.test(m))?10:live?5:20;
  return {x,core,event,dates,live,active,rank,partial:/ダイジェスト|切り抜き|ショート|shorts|別視点|前編|後編|予告/iu.test(t)||x.kind==='ショート',time:Date.parse(x.publishedAt||x.date||'')};
 };
 const sim=(a,b)=>{let p=Array.from({length:b.length+1},(_,i)=>i);for(let i=1;i<=a.length;i++){let q=[i];for(let j=1;j<=b.length;j++)q[j]=Math.min(q[j-1]+1,p[j]+1,p[j-1]+(a[i-1]===b[j-1]?0:1));p=q;}return 1-p[b.length]/Math.max(a.length,b.length,1);};
 const v=rows.filter(x=>x.media==='YouTube'&&typeof x.title==='string').map(parse),candidates=[],edges=new Map();
 for(let i=0;i<v.length;i++)for(let j=i+1;j<v.length;j++){
  const a=v[i],b=v[j],sameEvent=!!a.event&&a.event===b.event;
  if(a.x.id===b.x.id||a.partial||b.partial||Math.min(a.core.length,b.core.length)<(sameEvent?8:12))continue;
  if(a.event&&b.event&&a.event!==b.event)continue;
  if(a.dates.length===1&&b.dates.length===1&&(Number(a.dates[0][2])!==Number(b.dates[0][2])||Number(a.dates[0][3])!==Number(b.dates[0][3])))continue;
  const score=sim(a.core,b.core);if(score<.85)continue;
  const high=a.rank>b.rank?a:b,low=high===a?b:a;
  const durationOK=!(Number.isFinite(a.x.durationSeconds)&&Number.isFinite(b.x.durationSeconds))||Math.min(a.x.durationSeconds,b.x.durationSeconds)>=.8*Math.max(a.x.durationSeconds,b.x.durationSeconds);
  const safe=!a.active&&!b.active&&!high.live&&durationOK&&sameEvent&&score===1&&Number.isFinite(high.time)&&Number.isFinite(low.time)&&high.time>=low.time&&high.rank>low.rank&&(high.rank>=30||low.live);
  candidates.push({a:a.x.id,b:b.x.id,score,decision:safe?'eligible':'review',preferred:safe?high.x.id:null});
  if(safe){if(!edges.has(low.x.id))edges.set(low.x.id,new Set());edges.get(low.x.id).add(high.x.id);}
 }
 const hide=new Set();
 for(const [id,targets] of edges)if([...targets].some(t=>!edges.has(t)))hide.add(id);
 if(auditOnly)return {candidates,hidden:[...hide]};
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
