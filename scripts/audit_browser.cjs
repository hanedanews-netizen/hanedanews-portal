'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const {chromium,webkit}=require('playwright');
const base=process.env.AUDIT_BASE||'http://127.0.0.1:8765/';
const publicBase='https://hanedanews.com/';
const urls=[...fs.readFileSync('sitemap.xml','utf8').matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]);
assert.ok(urls.length&&urls.every(u=>u.startsWith(publicBase)));
const targets=urls.map(u=>new URL(u.slice(publicBase.length),base).href);
const report={checkedAt:new Date().toISOString(),base,expectedPages:targets.length,profiles:[],failures:[]};
const profiles=[{name:'desktop-chromium',engine:chromium,viewport:{width:1440,height:900}},{name:'mobile-chromium',engine:chromium,viewport:{width:390,height:844},isMobile:true,hasTouch:true},{name:'mobile-webkit',engine:webkit,viewport:{width:375,height:812},isMobile:true,hasTouch:true}];
async function checkHome(page){
 await page.locator('#latestVideos article').first().waitFor({timeout:15000});
 await page.locator('#latestArticles article').first().waitFor();
 await page.locator('#items article').first().waitFor();
 const query=page.locator('#q');
 await query.fill('蒲蒲線');
 await page.waitForFunction(()=>document.querySelector('#items article')?.textContent.includes('蒲蒲線')||document.querySelector('#items article')?.textContent.includes('新空港線'));
 await query.fill('zzzzzz-no-result-test');
 await page.getByText('該当する登録済みコンテンツはありません。',{exact:true}).waitFor();
 await query.fill('');
 await page.locator('#items article').first().waitFor();
 await page.locator('#searchOptions > summary').click();
 await page.locator('#tabs button[data-media="YouTube"]').click();
 await page.waitForFunction(()=>Array.from(document.querySelectorAll('#items .tag')).every(x=>x.textContent.includes('YouTube'))&&document.querySelectorAll('#items .tag').length>0);
 await page.locator('#clear').click();
 await page.locator('#view').click();assert.equal(await page.locator('#view').getAttribute('aria-pressed'),'true');
 await page.locator('#view').click();
 await page.locator('#theme').click();assert.equal(await page.locator('#theme').getAttribute('aria-pressed'),'true');
 await page.locator('#theme').click();
 const save=page.locator('#items button').filter({hasText:/^あとで見る$/}).first();
 await save.click();await page.locator('#items button').filter({hasText:/^保存解除$/}).first().waitFor();
 await page.locator('#saved').click();assert.ok(await page.locator('#items article').count()>0);
 await page.locator('#saved').click();
 const related=page.locator('#items details.related > summary').first();
 if(await related.count())await related.click();
 await page.locator('#items a').filter({hasText:'関連情報・個別ページ'}).first().waitFor();
}
async function main(){
 for(const p of profiles){
  const browser=await p.engine.launch({headless:true});
  const {engine,name,...opts}=p,context=await browser.newContext(opts);
  // Local test uses bundled data; external providers are checked separately.
  if(base.startsWith('http://127.0.0.1:'))await context.route('**/*',route=>new URL(route.request().url()).origin===new URL(base).origin?route.continue():route.abort());
  let passed=0;
  try{
   for(const url of targets){
    const page=await context.newPage(),errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    try{
     const response=await page.goto(url,{waitUntil:'domcontentloaded',timeout:20000});
     assert.ok(response&&response.ok(),'HTTP '+response?.status());
     assert.ok(await page.title(),'Missing title');
     assert.ok(await page.locator('h1').count(),'Missing h1');
     if(url===targets[0])await checkHome(page);
     const layout=await page.evaluate(()=>({width:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));
     assert.ok(layout.scroll<=layout.width+3,'Horizontal overflow '+JSON.stringify(layout));
     assert.equal(errors.length,0,errors.join('; '));
     passed++;
    }catch(e){report.failures.push({profile:name,url,error:String(e.message).slice(0,500)});}
    finally{await page.close();}
   }
  }finally{await context.close();await browser.close();}
  report.profiles.push({name,passed,total:targets.length});
 }
 fs.mkdirSync('audit-results',{recursive:true});fs.writeFileSync('audit-results/browser.json',JSON.stringify(report,null,2));
 console.log(JSON.stringify(report));
 if(report.failures.length)process.exitCode=1;
}
main().catch(e=>{console.error(e);process.exitCode=1;});
