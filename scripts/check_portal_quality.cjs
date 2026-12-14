'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const base='https://hanedanews.com/';
const sitemap=fs.readFileSync('sitemap.xml','utf8');
const urls=[...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]);
assert.ok(urls.length>1,'Empty sitemap');
assert.equal(new Set(urls).size,urls.length,'Duplicate sitemap URL');
let count=0,links=0;
for(const url of urls){
 assert.ok(url.startsWith(base),'Unexpected sitemap domain');
 const rel=decodeURIComponent(url.slice(base.length));
 assert.ok(!rel.split('/').includes('..'),'Invalid path');
 const file=path.join(rel,'index.html');
 assert.ok(fs.existsSync(file),'Missing page: '+file);
 const html=fs.readFileSync(file,'utf8');
 assert.ok(/<html lang="ja"/.test(html),'Missing language: '+file);
 assert.ok(/<title>[^<]+<\/title>/.test(html),'Missing title: '+file);
 assert.ok(html.includes('rel="canonical" href="'+url+'"'),'Canonical mismatch: '+file);
 for(const m of html.matchAll(/<script type="application\/ld\+json">([^<]*)<\/script>/g)){JSON.parse(m[1]);count++;}
 for(const m of html.matchAll(/href="(\/(?:archives|items)\/[^"#?]*)"/g)){
  const p=path.join(decodeURIComponent(m[1].slice(1)),'index.html');
  assert.ok(fs.existsSync(p),'Broken internal link: '+p);links++;
 }
}
const content=fs.readFileSync('content.js','utf8').trim();
const data=JSON.parse(content.slice('window.PORTAL_DATA='.length,-1));
assert.equal(new Set(data.entries.map(e=>e.id)).size,data.entries.length,'Duplicate content ID');
for(const e of data.entries){
 assert.ok(typeof e.title==='string'&&e.title.trim(),'Empty title');
 assert.ok(e.media==='YouTube'?e.url==='https://www.youtube.com/watch?v='+e.id&&/^[\w-]{11}$/.test(e.id):e.media==='note'&&e.url==='https://note.com/hanedayukimasa/n/'+e.id&&/^n[0-9a-f]+$/.test(e.id),'Unexpected content URL');
}
assert.ok(fs.readFileSync('robots.txt','utf8').includes('Sitemap: '+base+'sitemap.xml'),'Missing robots sitemap');
console.log(JSON.stringify({quality:'pass',pages:urls.length,structuredData:count,internalLinks:links,entries:data.entries.length}));
