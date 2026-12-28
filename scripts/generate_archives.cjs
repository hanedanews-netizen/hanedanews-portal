'use strict';
// Generate crawlable public archive pages from the same approved media feed.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const ctx=vm.createContext({});
for(const f of ['video-versions.js','discovery.js'])vm.runInContext(fs.readFileSync(f,'utf8'),ctx);
const raw=fs.readFileSync('content.js','utf8').trim(),prefix='window.PORTAL_DATA=';
if(!raw.startsWith(prefix)||!raw.endsWith(';'))throw Error('Unexpected public feed format');
const data=JSON.parse(raw.slice(prefix.length,-1));
const index=ctx.PortalDiscovery.build(data.entries);
const base='https://hanedanews.com/';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const json=o=>JSON.stringify(o).replace(/</g,'\\u003c').replace(/>/g,'\\u003e').replace(/&/g,'\\u0026');
const detailRel=e=>'items/'+e.id+'/';
const rel=g=>'archives/'+g.kind+'/'+encodeURIComponent(g.id)+'/';
const dir=g=>path.join('archives',g.kind,g.id);
const labels={series:'報道テーマ・連載',municipality:'自治体別',person:'人物名に関する発信'};
const output=[];
const marker='<!-- portal-generated-archive -->';
const write=(file,content)=>{fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,content);output.push(file)};
function page(title,description,url,body,items=[],detail=null){
 const schema={'@context':'https://schema.org','@type':'CollectionPage',name:title,description,url,inLanguage:'ja',isPartOf:{'@type':'WebSite',name:'羽田ゆきまさ報道局',url:base},mainEntity:{'@type':'ItemList',itemListElement:items.map((x,i)=>({'@type':'ListItem',position:i+1,name:x.title,url:x.url}))}};
 if(detail){schema['@type']='WebPage';delete schema.mainEntity;schema.about={'@type':'CreativeWork',name:detail.title,url:detail.url};}
 return '<!doctype html>'+marker+'<html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+esc(title)+' | 羽田ゆきまさ報道局</title><meta name="description" content="'+esc(description)+'"><link rel="canonical" href="'+esc(url)+'"><meta property="og:title" content="'+esc(title)+'"><meta property="og:description" content="'+esc(description)+'"><meta property="og:url" content="'+esc(url)+'"><link rel="icon" href="/favicon.ico?v=sun1" sizes="16x16 32x32 48x48"><link rel="icon" type="image/png" sizes="32x32" href="/favicon-32.png?v=sun1"><link rel="icon" type="image/svg+xml" sizes="any" href="/favicon.svg?v=sun1"><link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png?v=sun1"><script type="application/ld+json">'+json(schema)+'</script><style>body{margin:0;font:16px/1.7 system-ui,sans-serif;color:#17232d;background:#fff}main,header,footer{max-width:1040px;margin:auto;padding:20px}header img{max-width:100%;height:auto}nav,a{color:#244965}li{margin:12px 0}section{border-top:1px solid #d5dce1;padding:16px 0}small{color:#52616b}.groups{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:18px}h1{font-size:clamp(22px,4vw,32px)}</style></head><body><header><a href="/"><img src="/banner18.jpg" width="960" height="320" alt="羽田ゆきまさ報道局"></a><nav><a href="/">ホーム</a> / <a href="/archives/">アーカイブ</a></nav></header><main><h1>'+esc(title)+'</h1><p>'+esc(description)+'</p>'+body+'</main><footer><a href="/">羽田ゆきまさ報道局</a></footer></body></html>';
}
const links=groups=>'<ul>'+groups.map(g=>'<li><a href="/'+rel(g)+'">'+esc(g.title)+'</a> <small>'+g.rows.length+'件</small></li>').join('')+'</ul>';
const home='<div class="groups">'+Object.keys(labels).map(k=>'<section id="'+k+'"><h2>'+labels[k]+'</h2>'+links(index.groups.filter(g=>g.kind===k))+'</section>').join('')+'</div>';
write('archives/index.html',page('報道アーカイブ','登録済みの公開記事・動画を人物名、自治体、報道テーマから探せます。分類はタイトル等に基づき、所属や同一人物を確定するものではありません。',base+'archives/',home,index.groups.map(g=>({title:g.title,url:base+rel(g)}))));
for(const g of index.groups){
 const rows=g.kind==='series'?[...g.rows].sort((a,b)=>(a.date||'9999').localeCompare(b.date||'9999')):g.rows;
 const body='<section><h2>'+ (g.kind==='series'?'公開順の記録':'関連する公開記事・動画')+'</h2><ol>'+rows.map(e=>'<li><small>'+esc(e.date||'公開日未設定')+' ｜ '+esc(e.media)+(g.kind==='series'&&/第\s*[0-9０-９]+\s*報|訂正・続報|続報/.test(e.title)?' ｜ '+esc(e.title.match(/第\s*[0-9０-９]+\s*報|訂正・続報|続報/)[0]):'')+'</small><br><a href="'+esc(e.url)+'">'+esc(e.title)+'</a></li>').join('')+'</ol></section>';
 write(path.join(dir(g),'index.html'),page(g.title+'｜'+labels[g.kind],g.title+'に関する登録済みの公開記事・動画。タイトル等から抽出した一覧です。',base+rel(g),body,rows));
}
for(const e of index.rows){
 const related=ctx.PortalDiscovery.recommend(e,index,5);
 const groups=index.groups.filter(g=>g.rows.some(x=>x.id===e.id));
 const body='<section><p><small>'+esc(e.date||'公開日未設定')+' ｜ '+esc(e.media)+'</small></p><p><a href="'+esc(e.url)+'">'+(e.media==='YouTube'?'YouTubeで動画を見る':'noteで記事を読む')+' ↗</a></p><p>このページは公式の公開コンテンツへの案内です。本文・映像はリンク先でご覧ください。</p></section>'+(groups.length?'<section><h2>関連する報道アーカイブ</h2>'+links(groups)+'</section>':'')+(related.length?'<section><h2>関連する記事・動画</h2><ul>'+related.map(x=>'<li><a href="/'+detailRel(x)+'">'+esc(x.title)+'</a></li>').join('')+'</ul></section>':'');
 write(path.join('items',e.id,'index.html'),page(e.title,'羽田ゆきまさ報道局の公開'+(e.media==='YouTube'?'動画':'記事')+'への案内と関連報道。',base+detailRel(e),body,[],e));
}
const updateRows=index.rows.filter(e=>e.media==='note'&&/訂正|続報|修正版/.test(e.title)).sort((a,b)=>(b.date||'').localeCompare(a.date||''));
const updates='<section><h2>公開記事の訂正・続報</h2><p>記事タイトルに訂正・続報等の記載がある公開記事の一覧です。訂正内容は元記事でご確認ください。サイト上の全訂正を網羅するものではありません。</p><ul>'+updateRows.map(e=>'<li><small>'+esc(e.date||'公開日未設定')+'</small><br><a href="/'+detailRel(e)+'">'+esc(e.title)+'</a></li>').join('')+'</ul></section><section><h2>取得状況</h2><p>登録コンテンツ：'+index.rows.length+'件</p><ul>'+['YouTube','note'].map(m=>'<li>'+m+'：'+esc(data.sync?.[m]&&Number.isFinite(Date.parse(data.sync[m]))?new Date(data.sync[m]).toLocaleString('ja-JP',{timeZone:'Asia/Tokyo'})+' JST（最終取得成功）':'取得成功日時未確認')+'</li>').join('')+'</ul><p>記事の訂正・サイトの不具合は<a href="https://money.hanedanews.com/contact/">お問い合わせ</a>からご連絡ください。</p></section>';
write('updates/index.html',page('訂正・更新情報','公開記事の訂正・続報と公式サイトの情報取得状況。',base+'updates/',updates,updateRows));
write('sitemap.xml','<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+[base,base+'archives/',base+'updates/',...index.groups.map(g=>base+rel(g)),...index.rows.map(e=>base+detailRel(e))].map(u=>'<url><loc>'+esc(u)+'</loc></url>').join('')+'</urlset>\n');
write('robots.txt','User-agent: *\nAllow: /\nSitemap: '+base+'sitemap.xml\n');
// Remove only obsolete pages previously generated by this script.
const wanted=new Set(output.map(p=>path.normalize(p)));
for(const dir of [...Object.keys(labels).map(kind=>path.join('archives',kind)),'items']){
 if(!fs.existsSync(dir))continue;
 for(const ent of fs.readdirSync(dir,{withFileTypes:true})){
  if(!ent.isDirectory())continue;
  const p=path.join(dir,ent.name,'index.html');
  if(!wanted.has(path.normalize(p))&&fs.existsSync(p)&&fs.readFileSync(p,'utf8').includes(marker))fs.unlinkSync(p);
 }
}
console.log(JSON.stringify({entries:index.rows.length,groups:index.groups.length,files:output.length}));
