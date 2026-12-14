'use strict';
// Shared, side-effect-free selection for editorial lists and recommendations.
(function(root){
 const marker=/(?:^|[\s【(])(?:ライブ(?:配信(?:中)?|版)?|生配信(?:中)?|生中継|live(?:stream)?|速報版|暫定版|先行公開版|(?:360p|480p|720p|1080p|1440p|2160p|4k|fhd|uhd|hd)(?:画質)?(?:版)?|高画質(?:版)?|低画質版|編集(?:済み)?版|完全版|完成版|(?:ai)?字幕入り版|字幕修正版|訂正版|修正版|録画版)(?=$|[\s!！‼️。・】)])/giu;
 const datePattern=/(?:(\d{4})年\s*)?(\d{1,2})月\s*(\d{1,2})日/gu;
 const norm=x=>{
  const t=x.title.normalize('NFKC'),state=x.videoMeta?.source==='youtube-data-api'?x.videoMeta.state:null;
  const marks=[...t.matchAll(marker)].map(m=>m[0].trim().toLowerCase()),dates=[...t.matchAll(datePattern)];
  const event=dates.length===1?dates[0].slice(1).map(s=>s?Number(s):null):null;
  const core=t.replace(marker,' ').replace(datePattern,'').replace(/定例記者会見/g,'定例会見').replace(/[\s\p{P}\p{S}\uFE0F]/gu,'').toLowerCase();
  const live=state==='ended'||(!state&&(x.kind==='ライブ'||marks.some(m=>/ライブ|live|生配信|生中継/i.test(m))));
  const active=state==='live'||state==='upcoming'||(!state&&/ライブ配信中|生配信中/u.test(t));
  const rank=marks.some(m=>/訂正版|修正版/.test(m))?60:marks.some(m=>/4k|2160p|uhd|高画質/.test(m))?50:marks.some(m=>/字幕|完全版|完成版|編集/.test(m))?40:marks.some(m=>/1080p|1440p|fhd|hd|録画版/.test(m))?30:marks.some(m=>/速報|暫定|先行|720p|480p|360p|低画質/.test(m))?10:live?5:20;
  return {x,core,event,dates,live,active,rank,partial:/ダイジェスト|切り抜き|ショート|shorts|別視点|前編|後編|予告/iu.test(t)||x.kind==='ショート',time:Date.parse(x.publishedAt||x.date||'')};
 };
 const sim=(a,b)=>{let p=Array.from({length:b.length+1},(_,i)=>i);for(let i=1;i<=a.length;i++){let q=[i];for(let j=1;j<=b.length;j++)q[j]=Math.min(q[j-1]+1,p[j]+1,p[j-1]+(a[i-1]===b[j-1]?0:1));p=q;}return 1-p[b.length]/Math.max(a.length,b.length,1);};
 const isVideo=x=>x?.media==='YouTube'&&typeof x.title==='string'&&typeof x.id==='string';
 function compare(a,b){
  if(a.x.id===b.x.id||a.partial||b.partial||a.active||b.active||a.dates.length>1||b.dates.length>1)return null;
  const x=a.event,y=b.event;
  if(x&&y&&(x[1]!==y[1]||x[2]!==y[2]||(x[0]&&y[0]&&x[0]!==y[0])))return null;
  const sameEvent=!!(x&&y&&x[0]&&y[0]&&x[0]===y[0]);
  if(Math.min(a.core.length,b.core.length)<(sameEvent?8:12))return null;
  const score=sim(a.core,b.core);if(score<.85)return null;
  const high=a.rank>b.rank?a:b,low=high===a?b:a;
  const delta=high.time-low.time;
  const durationOK=!(Number.isFinite(a.x.durationSeconds)&&Number.isFinite(b.x.durationSeconds))||Math.min(a.x.durationSeconds,b.x.durationSeconds)>=.8*Math.max(a.x.durationSeconds,b.x.durationSeconds);
  // Without a fully matching event date, permit only exact, explicit upgrades within 48 hours.
  const close=Number.isFinite(delta)&&delta>=0&&delta<=2*86400000;
  const upgrade=high.rank>low.rank&&!high.live&&(high.rank>=30||low.live);
  const safe=durationOK&&score===1&&Number.isFinite(delta)&&delta>=0&&upgrade&&(sameEvent||close);
  // Exact dated copies with equal quality may be collapsed for recommendations only.
  const relatedSafe=durationOK&&score===1&&sameEvent;
  return {score,safe,relatedSafe,preferred:safe?high.x.id:null};
 }
 function select(rows,{exclude=null,limit=Infinity,mode='editorial'}={}){
  const unique=[];const ids=new Set();
  for(const e of rows){if(!e||ids.has(e.id))continue;ids.add(e.id);unique.push(e);}
  const videos=unique.filter(isVideo).map(norm),edges=new Map(),candidates=[];
  const put=(a,b)=>{if(!edges.has(a))edges.set(a,new Set());edges.get(a).add(b);};
  for(let i=0;i<videos.length;i++)for(let j=i+1;j<videos.length;j++){
   const a=videos[i],b=videos[j],r=compare(a,b);if(!r)continue;
   candidates.push({a:a.x.id,b:b.x.id,...r});
   if(r.safe)put(r.preferred===a.x.id?b.x.id:a.x.id,r.preferred);
   else if(mode==='recommendation'&&r.relatedSafe)put(b.x.id,a.x.id);
  }
  const hidden=new Set();
  for(const [id,targets] of edges)if([...targets].some(t=>!edges.has(t)))hidden.add(id);
  if(exclude&&isVideo(exclude)){const anchor=norm(exclude);for(const v of videos){const r=compare(anchor,v);if(r&&(r.safe||r.relatedSafe))hidden.add(v.x.id);}}
  return {rows:unique.filter(e=>e.id!==exclude?.id&&(!isVideo(e)||!hidden.has(e.id))).slice(0,limit),candidates,hidden:[...hidden]};
 }
 root.PortalVideoVersions=Object.freeze({select,version:'2.1'});
})(typeof window==='undefined'?globalThis:window);
