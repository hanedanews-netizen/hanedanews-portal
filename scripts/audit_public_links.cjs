'use strict';
const fs=require('node:fs');
const base='https://hanedanews.com/';
const urls=[...fs.readFileSync('sitemap.xml','utf8').matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]);
const report={checkedAt:new Date().toISOString(),results:[],failures:[],uncertain:[]};
const external=new Set();
async function request(url,method='GET'){
 return fetch(url,{method,redirect:'follow',signal:AbortSignal.timeout(12000),headers:{'User-Agent':'HanedaNews-public-link-audit/1.0'}});
}
async function inspect(url,internal){
 for(let attempt=0;attempt<2;attempt++){
  try{
   let r=await request(url,internal?'GET':'HEAD');
   if(!internal&&[403,405,429,501].includes(r.status)){await r.body?.cancel();r=await request(url);}
   const result={url,status:r.status,final:r.url};
   if(internal&&r.ok){
    const html=await r.text();
    const type=r.headers.get('content-type')||'';
    if(!type.includes('html')||!html.includes('羽田ゆきまさ報道局'))result.error='Unexpected public page';
    const canon=html.match(/<link\s+rel="canonical"\s+href="([^"]+)"/i)?.[1];
    if(canon!==url)result.error='Canonical mismatch';
    for(const m of html.matchAll(/href="(https:\/\/[^"#]+)"/g)){
     const u=m[1].replace(/&amp;/g,'&');
     if(!u.startsWith(base))external.add(u);
    }
   }else await r.body?.cancel();
   if(attempt===0&&(r.status===429||r.status>=500))continue;
   return result;
  }catch(e){if(attempt===1)return {url,error:String(e.name||'network error')};}
 }
}
async function pool(list,fn,n=6){let i=0;await Promise.all(Array.from({length:Math.min(n,list.length)},async()=>{while(i<list.length){const x=list[i++];await fn(x);}}));}
async function main(){
 if(!urls.length||urls.some(x=>!x.startsWith(base)))throw Error('Invalid sitemap');
 await pool(urls,async url=>{const r=await inspect(url,true);report.results.push(r);if(r.error||r.status>=400)report.failures.push(r);});
 await pool([...external],async url=>{const r=await inspect(url,false);report.results.push(r);if([404,410].includes(r.status))report.failures.push(r);else if(r.error||r.status>=400)report.uncertain.push(r);});
 fs.mkdirSync('audit-results',{recursive:true});fs.writeFileSync('audit-results/links.json',JSON.stringify(report,null,2));
 console.log(JSON.stringify({pages:urls.length,external:external.size,failures:report.failures,uncertain:report.uncertain}));
 if(report.failures.length)process.exitCode=1;
}
main().catch(e=>{console.error(e);process.exitCode=1;});
