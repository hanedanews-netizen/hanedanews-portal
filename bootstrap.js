'use strict';
(async()=>{
 const d=window.PORTAL_DATA;
 try{
 const r=await fetch('https://raw.githubusercontent.com/hanedanews-netizen/hanedanews-portal/main/content.js',{cache:'no-store',signal:AbortSignal.timeout(8000)});
 if(!r.ok)throw Error('feed unavailable');
 const raw=(await r.text()).trim();
 if(!raw.startsWith('window.PORTAL_DATA=')||!raw.endsWith(';'))throw Error('format');
 const fresh=JSON.parse(raw.slice('window.PORTAL_DATA='.length,-1));
 if(!Array.isArray(fresh.entries))throw Error('format');
 const valid=fresh.entries.filter(e=>typeof e.title==='string'&&Array.isArray(e.tags)&&typeof e.topic==='string'&&((e.media==='YouTube'&&/^[\w-]{11}$/.test(e.id)&&e.video===e.id&&e.url==='https://www.youtube.com/watch?v='+e.id)||(e.media==='note'&&/^n[0-9a-f]+$/.test(e.id)&&e.url==='https://note.com/hanedayukimasa/n/'+e.id)));
 if(valid.length>=d.entries.length){d.entries=valid;d.sync=fresh.sync||d.sync;d.syncModes=fresh.syncModes||d.syncModes;d.syncMode=fresh.syncMode||d.syncMode;}
 }catch(e){console.warn('Using bundled feed snapshot');}
 const script=document.createElement('script');script.src='app.js?v=20261212-projects4';script.onload=()=>{if(!document.getElementById('editorLead'))return;const e=document.createElement('script');e.src='editorial.js?v=20261212-projects4';document.body.append(e);};document.body.append(script);
})();
