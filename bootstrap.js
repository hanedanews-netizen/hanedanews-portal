'use strict';
// Restore note-provided article previews; keep validated image hosts.
window.portalNoteCover=function(entry){
 const u=entry&&entry.image;
 if(entry?.media!=='note'||typeof u!=='string')return null;
 try{
  const p=new URL(u);
  if(p.protocol!=='https:'||p.username||p.password||p.port||!['assets.st-note.com','note-cdn.imgix.net','d2l930y2yx77uc.cloudfront.net'].includes(p.hostname))return null;
  return {src:u,branded:false};
 }catch{return null}
};
window.portalApplyNoteCover=function(img,entry){
 const c=window.portalNoteCover(entry);
 if(!c)return false;
 img.src=c.src;
 return true;
};

(async()=>{
 const d=window.PORTAL_DATA;
 try{
 const r=await fetch('https://raw.githubusercontent.com/hanedanews-netizen/hanedanews-portal/main/content.js',{cache:'no-store',signal:AbortSignal.timeout(2000)});
 if(!r.ok)throw Error('feed unavailable');
 const raw=(await r.text()).trim();
 if(!raw.startsWith('window.PORTAL_DATA=')||!raw.endsWith(';'))throw Error('format');
 const fresh=JSON.parse(raw.slice('window.PORTAL_DATA='.length,-1));
 if(!Array.isArray(fresh.entries))throw Error('format');
 const valid=fresh.entries.filter(e=>typeof e.title==='string'&&Array.isArray(e.tags)&&typeof e.topic==='string'&&((e.media==='YouTube'&&/^[\w-]{11}$/.test(e.id)&&e.video===e.id&&e.url==='https://www.youtube.com/watch?v='+e.id)||(e.media==='note'&&/^n[0-9a-f]+$/.test(e.id)&&e.url==='https://note.com/hanedayukimasa/n/'+e.id)));
 if(valid.length>=d.entries.length){d.entries=valid;d.sync=fresh.sync||d.sync;d.syncModes=fresh.syncModes||d.syncModes;d.syncMode=fresh.syncMode||d.syncMode;}
 }catch(e){console.warn('Using bundled feed snapshot');}
 const script=document.createElement('script');script.src='app.js?v=20270101-wakeshiru23';script.onload=()=>{if(!document.getElementById('editorLead'))return;const e=document.createElement('script');e.src='editorial.js?v=20261214-video-ci-fix';document.body.append(e);};document.body.append(script);
})();
