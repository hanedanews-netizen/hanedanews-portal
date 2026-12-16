'use strict';
// Shared, side-effect-free selection for editorial lists and recommendations.
(function(root){
 const marker=/(?:^|[\s【(])(?:ライブ(?:配信(?:中)?|版)?|生配信(?:中)?|生中継|live(?:stream)?|速報版|暫定版|先行公開版|(?:360p|480p|720p|1080p|1440p|2160p|4k|fhd|uhd|hd)(?:画質)?(?:版)?|高画質(?:版)?|低画質版|編集(?:済み)?版|完全版|完成版|(?:ai)?字幕入り版|字幕修正版|訂正版|修正版|録画版)(?=$|[\s!！‼️。・】)])/giu;
 // Explicit Japanese version suffixes may be attached directly to the preceding word.
 const attachedVersion=/(?<=[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}])(?:(?:360p|480p|720p|1080p|1440p|2160p|4k|fhd|uhd|hd)(?:画質)?版|高画質版|低画質版|速報版|暫定版|先行公開版|編集(?:済み)?版|完全版|完成版|(?:ai)?字幕入り版|字幕修正版|訂正版|修正版|録画版)(?=$|[\s!！‼️。・】)]|(?:\d{4}年\s*)?\d{1,2}月\s*\d{1,2}日)/giu;
 const datePattern=/(?:(\d{4})年\s*)?(\d{1,2})月\s*(\d{1,2})日/gu;
 const norm=x=>{
  const t=x.title.normalize('NFKC').replace(attachedVersion,m=>' '+m+' '),state=x.videoMeta?.source==='youtube-data-api'?x.videoMeta.state:null;
  const marks=[...t.matchAll(marker)].map(m=>m[0].trim().toLowerCase()),dates=[...t.matchAll(datePattern)];
  const event=dates.length===1?dates[0].slice(1).map(s=>s?Number(s):null):null;
  const core=t.replace(marker,' ').replace(datePattern,'').replace(/定例記者会見/g,'定例会見').replace(/[\s\p{P}\p{S}\uFE0F]/gu,'').toLowerCase();
  const liveLabel=x.kind==='ライブ'||marks.some(m=>/ライブ|live|生配信|生中継/i.test(m));
  const live=state==='ended'||(!state&&liveLabel);
  const active=state==='live'||state==='upcoming'||(!state&&/ライブ配信中|生配信中/u.test(t));
  const rank=marks.some(m=>/訂正版|修正版/.test(m))?60:marks.some(m=>/4k|2160p|uhd|高画質/.test(m))?50:marks.some(m=>/字幕|完全版|完成版|編集/.test(m))?40:marks.some(m=>/1080p|1440p|fhd|hd|録画版/.test(m))?30:marks.some(m=>/速報|暫定|先行|720p|480p|360p|低画質/.test(m))?10:live?5:20;
  const rawDuration=x.videoMeta?.durationSeconds??x.durationSeconds;
  const duration=Number.isFinite(rawDuration)&&rawDuration>0?rawDuration:null;
  return {x,core,event,dates,live,liveLabel,state,duration,active,rank,partial:/ダイジェスト|切り抜き|ショート|shorts|別視点|前編|後編|予告/iu.test(t)||x.kind==='ショート',time:Date.parse(x.publishedAt||x.date||'')};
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
  const knownDuration=a.duration!==null&&b.duration!==null;
  const durationOK=!knownDuration||Math.min(a.duration,b.duration)>=.8*Math.max(a.duration,b.duration);
  // Without a fully matching event date, permit only exact, explicit upgrades within 48 hours.
  const close=Number.isFinite(delta)&&delta>=0&&delta<=2*86400000;
  // YouTube reports completed premieres as ended, too. Allow an explicitly
  // labelled finished high-quality version only with a full event date and durations.
  const endedQuality=high.state==='ended'&&!high.liveLabel&&high.rank>=30&&sameEvent&&knownDuration&&durationOK;
  const upgrade=high.rank>low.rank&&(!high.live||endedQuality)&&(high.rank>=30||low.live);
  const safe=durationOK&&score===1&&Number.isFinite(delta)&&delta>=0&&upgrade&&(sameEvent||close);
  // Exact dated copies with equal quality may be collapsed for recommendations only.
  const relatedSafe=durationOK&&score===1&&sameEvent;
  return {score,safe,relatedSafe,preferred:safe?high.x.id:null};
 }
 function select(rows,{exclude=null,limit=Infinity,mode='editorial',overrides={}}={}){
  const unique=[],ids=new Set();
  for(const e of rows){if(!e||ids.has(e.id))continue;ids.add(e.id);unique.push(e);}
  const videos=unique.filter(isVideo).map(norm),candidates=[],decisions=[],hidden=new Set();
  const keep=new Set(Array.isArray(overrides.keep)?overrides.keep:[]);
  const pairs=new Set((Array.isArray(overrides.separate)?overrides.separate:[]).filter(p=>Array.isArray(p)&&p.length===2).map(p=>JSON.stringify([...p].sort())));
  const separated=(a,b)=>pairs.has(JSON.stringify([a,b].sort()));
  const forced=new Map();
  for(const p of Array.isArray(overrides.prefer)?overrides.prefer:[]){
   if(p&&typeof p.from==='string'&&typeof p.to==='string'&&p.from!==p.to&&!forced.has(p.from))forced.set(p.from,p.to);
  }
  const order=new Map(unique.map((e,i)=>[e.id,i]));
  const ranked=[...videos].sort((a,b)=>Number(keep.has(b.x.id))-Number(keep.has(a.x.id))||Number([...forced.values()].includes(b.x.id))-Number([...forced.values()].includes(a.x.id))||b.rank-a.rank||order.get(a.x.id)-order.get(b.x.id));
  const survivors=[];
  const anchor=isVideo(exclude)?norm(exclude):null;
  const record=(v,other,reason)=>{hidden.add(v.x.id);decisions.push({id:v.x.id,representative:other.x.id,reason});};
  for(const v of ranked){
   const id=v.x.id;
   if(id===exclude?.id)continue;
   if(!keep.has(id)&&!v.active&&!v.partial&&anchor&&!separated(id,anchor.x.id)){
    const r=compare(anchor,v);
    if(r&&(r.safe||r.relatedSafe)){record(v,anchor,'same-as-current');continue;}
   }
   let match=null,reason='';
   if(!keep.has(id)&&!v.active&&!v.partial)for(const s of survivors){
    if(s.active||s.partial||separated(id,s.x.id))continue;
    const r=compare(v,s);
    if(forced.get(id)===s.x.id){match=s;reason='manual-preference';break;}
    if(r?.safe&&r.preferred===s.x.id){match=s;reason='quality-upgrade';break;}
    if(mode==='recommendation'&&r?.relatedSafe&&(!r.safe||r.preferred===s.x.id)){match=s;reason='same-event-recommendation';break;}
   }
   if(match)record(v,match,reason);else survivors.push(v);
  }
  for(let i=0;i<videos.length;i++)for(let j=i+1;j<videos.length;j++){
   const a=videos[i],b=videos[j];if(separated(a.x.id,b.x.id))continue;
   const r=compare(a,b);if(r)candidates.push({a:a.x.id,b:b.x.id,...r});
  }
  return {rows:unique.filter(e=>e.id!==exclude?.id&&(!isVideo(e)||!hidden.has(e.id))).slice(0,limit),candidates,hidden:[...hidden],decisions};
 }
 root.PortalVideoVersions=Object.freeze({select,version:'2.3'});
})(typeof window==='undefined'?globalThis:window);
