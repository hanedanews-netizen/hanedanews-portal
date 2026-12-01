'use strict';
(()=>{
 const data=window.PORTAL_DATA,entries=data.entries;
 const sorted=[...entries].sort((a,b)=>(b.date||'').localeCompare(a.date||''));
 const node=(tag,t,c)=>{const n=document.createElement(tag);if(t)n.textContent=t;if(c)n.className=c;return n};
 const href=(e,t)=>{const a=node('a',t);a.href=e.url;return a};
 const valid=e=>e&&((e.media==='note'&&/^n[0-9a-f]+$/.test(e.id)&&e.url==='https://note.com/hanedayukimasa/n/'+e.id)||(e.media==='YouTube'&&/^[A-Za-z0-9_-]{11}$/.test(e.id)&&e.url==='https://www.youtube.com/watch?v='+e.id));
 const rows=sorted.filter(valid);
 const meta=e=>node('div',e.media+' ｜ '+(e.date||'公開日未設定'),'muted');
 function cover(e){
 const a=href(e,'');a.className='cover-link';a.setAttribute('aria-label',e.title);
 if(e.media==='YouTube'){const img=node('img','','thumb');img.src='https://i.ytimg.com/vi/'+e.id+'/hqdefault.jpg';img.alt='';img.loading='lazy';img.onerror=()=>img.replaceWith(textCover(e));a.append(img,node('span','▶','playmark'))}
 else if(typeof e.image==='string'&&/^https:\/\/(?:assets\.st-note\.com|note-cdn\.imgix\.net|d2l930y2yx77uc\.cloudfront\.net)\//.test(e.image)){const img=node('img','','thumb');img.src=e.image;img.alt='';img.loading='lazy';img.onerror=()=>img.replaceWith(textCover(e));a.append(img)}
 else a.append(textCover(e));
 return a;
 }
 function textCover(e){const d=node('div','','news-text-cover');d.append(node('small',e.media+' / '+(e.topic||'ニュース')),node('strong',e.title));return d}
 function tile(e,lead=false){const c=node('article','',lead?'lead-story':'news-tile'),h=node('h3');h.append(href(e,e.title));c.append(cover(e),meta(e),h);return c}
 const pick=rows.find(e=>e.media==='note'&&e.image)||rows[0];
 if(pick)document.getElementById('editorLead').append(tile(pick,true));
 const headlines=document.getElementById('editorHeadlines');
 for(const e of rows.filter(e=>e.id!==pick?.id).slice(0,5)){const a=node('article','','headline'),h=node('h3');h.append(href(e,e.title));a.append(meta(e),h);headlines.append(a)}
 for(const [m,id] of [['note','latestArticles'],['YouTube','latestVideos']])for(const e of rows.filter(e=>e.media===m).slice(0,4))document.getElementById(id).append(tile(e));
 document.getElementById('editorialStatus').textContent='登録済みの公開情報から表示しています。公開日順で表示し、配信状況は公式チャンネルで確認できます。';
 const options=document.getElementById('searchOptions');const q=new URLSearchParams(location.search);if(q.size)options.open=true;
 for(const a of document.querySelectorAll('[data-feed-media]'))a.addEventListener('click',()=>{const b=[...document.getElementById('tabs').children].find(b=>b.dataset.media===a.dataset.feedMedia);if(b)b.click()});
})();
