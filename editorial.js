'use strict';
(()=>{
 const data=window.PORTAL_DATA,entries=data.entries;
 const sorted=[...entries].sort((a,b)=>(b.publishedAt||b.date||'').localeCompare(a.publishedAt||a.date||''));
 const node=(tag,t,c)=>{const n=document.createElement(tag);if(t)n.textContent=t;if(c)n.className=c;return n};
 const href=(e,t)=>{const a=node('a',t);a.href=e.url;return a};
 const valid=e=>e&&((e.media==='note'&&/^n[0-9a-f]+$/.test(e.id)&&e.url==='https://note.com/hanedayukimasa/n/'+e.id)||(e.media==='YouTube'&&/^[A-Za-z0-9_-]{11}$/.test(e.id)&&e.url==='https://www.youtube.com/watch?v='+e.id));
 function preferredVideoRows(rows){
 const liveSuffix=/(?:ライブ(?:配信(?:中)?|版)?|生配信(?:中)?|live(?:stream)?)[\s!！‼️。・【】()（）]*$/iu;
 const editSuffix=/(?:4k(?:画質)?版|高画質(?:版)?|編集(?:済み)?版|録画版|hd(?:画質)?版|ai字幕入り版)[\s!！‼️。・【】()（）]*$/iu;
 const parse=x=>{
  const title=x.title.normalize('NFKC').trim(),state=x.videoMeta?.source==='youtube-data-api'?x.videoMeta.state:null,live=state?state==='ended'||state==='live'||state==='upcoming':liveSuffix.test(title),edited=editSuffix.test(title);
  const core=title.replace(liveSuffix,'').replace(editSuffix,'').replace(/[\s!！‼️。・【】()（）]+$/gu,'').replace(/定例記者会見/g,'定例会見').replace(/\s+/g,'').toLowerCase();
  const date=core.match(/(\d{4})年(\d{1,2})月(\d{1,2})日/);
  return {x,state,live,edited,core,event:date?`${date[1]}-${+date[2]}-${+date[3]}`:'',time:Date.parse(x.publishedAt||x.date||'')};
 };
 const videos=rows.filter(x=>x.media==='YouTube'&&typeof x.title==='string').map(parse);
 const hide=new Set();
 for(const old of videos){
  if(old.state==='live'||old.state==='upcoming'||old.state==='recorded'||old.edited||!Number.isFinite(old.time)||old.core.length<12)continue;
  for(const newer of videos){
   if(newer.x.id===old.x.id||newer.live||(newer.state&&newer.state!=='recorded')||!Number.isFinite(newer.time)||newer.time<=old.time)continue;
   if(newer.time-old.time>7*86400000||old.core!==newer.core)continue;
   if(old.event&&newer.event&&old.event!==newer.event)continue;
   if(old.live&&(old.event||newer.time-old.time<=2*86400000)||newer.edited&&(old.event||newer.time-old.time<=2*86400000)){hide.add(old.x.id);break;}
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
