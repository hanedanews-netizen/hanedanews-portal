'use strict';
(function(root){
 const normalize=s=>String(s??'').normalize('NFKC').toLowerCase().replace(/[\s\p{P}\p{S}]/gu,'').replace(/[\u30a1-\u30f6]/g,c=>String.fromCharCode(c.charCodeAt(0)-96));
 const aliases=[['蒲蒲線','新空港線','蒲蒲'],['コンビニ交付','コンビニ証明書交付'],['政治資金','収支報告書'],['請願','陳情']];
 const variants=term=>{const n=normalize(term);const group=aliases.find(g=>g.some(x=>normalize(x)===n));return group?group.map(normalize):[n];};
 const terms=q=>String(q||'').normalize('NFKC').trim().split(/\s+/).map(variants).filter(g=>g.some(Boolean));
 const matches=(text,q)=>{const hay=normalize(text);return terms(q).every(g=>g.some(x=>hay.includes(x)));};
 const approved=new Set(['https://hanedanews-netizen.github.io/political-finance/','https://hanedanews-netizen.github.io/gikai-converter/','https://seigandb.github.io/','https://hanedanews-netizen.github.io/gikai-converter-lab/errcheck-view/','https://hanedanews.com/gijiroku/','https://hanedanews.com/gikai/','https://hanedanews-netizen.github.io/political-finance/polreg.html','https://hanedanews-netizen.github.io/gikai-converter-lab/','https://money.hanedanews.com/','https://machi.hanedanews.com/','https://hanedanews.com/errcheck/','https://hanedanews.com/wakeshiru/']);
 function services(projects,q){return terms(q).length?(projects||[]).filter(p=>p.approved===true&&p.visibility==='public'&&approved.has(p.url)&&matches([p.title,p.desc].join(' '),q)):[];}
 function build(index,projects){
  const fields=new Map(index.rows.map(e=>[e.id,[e.title,e.media,e.kind,e.topic,...(e.tags||[]),...(index.meta.get(e.id)?.places||[]),...(index.meta.get(e.id)?.names||[])].join(' ')]));
  const cache=new Map();
  return {matches:(e,q)=>matches(fields.get(e.id)||e.title,q),services:q=>services(projects,q),groups:q=>terms(q).length?index.groups.filter(g=>matches(g.title,q)):[],recommend:(e,n=3)=>{const k=e.id+':'+n;if(!cache.has(k))cache.set(k,root.PortalDiscovery.recommend(e,index,n));return cache.get(k);}};
 }
 root.PortalSearch=Object.freeze({normalize,matches,services,build,version:'1.0'});
})(globalThis);
