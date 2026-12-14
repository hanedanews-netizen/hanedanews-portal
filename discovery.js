'use strict';
(function(root){
const normalize=s=>String(s||'').normalize('NFKC').toLowerCase().replace(/\s+/g,'');
const municipalities=['大田区','品川区','世田谷区','新宿区','千代田区','杉並区','練馬区','豊島区','目黒区','葛飾区','板橋区','港区','中央区','文京区','台東区','墨田区','江東区','渋谷区','中野区','北区','荒川区','足立区','江戸川区','八王子市','立川市','武蔵野市','三鷹市','青梅市','府中市','昭島市','調布市','町田市','小金井市','日野市','東村山市','国分寺市','国立市','福生市','狛江市','東大和市','東久留米市','武蔵村山市','多摩市','稲城市','羽村市','あきる野市','西東京市','小平市','清瀬市','山形市','秋田市'];
const people=['内藤ゆうや','小林洋子','山片けんいち','浜田けんたろう','はまもりかおり','はまもとかおり','大門さちえ','吉住健一','竹本はるか','山下こういち','鈴木晶雅','森沢きょうこ','竹谷とし子','黒田あさひ','桃野芳文','高際みゆき','岡たかし'];
const series=[
 {id:'ota-convenience',title:'大田区・コンビニ交付停止',test:t=>t.includes('大田区')&&t.includes('コンビニ交付')},
 {id:'kamakama',title:'新空港線（蒲蒲線）',test:t=>/蒲蒲線|新空港線/.test(t)},
 {id:'ota-plaza',title:'大田区民プラザ・個人情報管理',test:t=>t.includes('大田区民プラザ')&&/個人情報|漏えい|情報流出/.test(t)},
 {id:'ota-sagawa',title:'大田区・佐川急便の情報流出懸念',test:t=>t.includes('大田区')&&t.includes('佐川急便')},
 {id:'ota-izu',title:'大田区立伊豆高原学園・情報管理',test:t=>t.includes('伊豆高原学園')&&/情報流出|個人情報/.test(t)}
];
const safeTitle=t=>!/(?:LAN\s*専用|内部\s*業務|独自.{0,15}閲覧システム|議会動画.{0,5}字幕検索|localhost|https?:\/\/|\/share\/)/iu.test(t);
const valid=e=>e&&typeof e.title==='string'&&safeTitle(e.title)&&e.visibility!=='private'&&e.approved!==false&&((e.media==='note'&&/^n[0-9a-f]+$/.test(e.id)&&e.url==='https://note.com/hanedayukimasa/n/'+e.id)||(e.media==='YouTube'&&/^[\w-]{11}$/.test(e.id)&&e.url==='https://www.youtube.com/watch?v='+e.id));
function classify(e){
 const t=normalize(e.title),tags=(Array.isArray(e.tags)?e.tags:[]).map(normalize);
 return {places:municipalities.filter(n=>t.includes(n)||tags.includes(n)),names:people.filter(n=>t.includes(normalize(n))),series:series.filter(s=>s.test(t)).map(s=>s.id),topic:e.topic&&e.topic!=='未分類'?e.topic:null,tags};
}
const dedup=(rows,opts={})=>root.PortalVideoVersions?root.PortalVideoVersions.select(rows,opts).rows:rows.filter(e=>e.id!==opts.exclude?.id).slice(0,opts.limit??rows.length);
function build(entries){
 const rows=entries.filter(valid),meta=new Map(rows.map(e=>[e.id,classify(e)])),groups=[];
 for(const [kind,field,values] of [['municipality','places',municipalities],['person','names',people],['series','series',series.map(s=>s.id)]]){
  for(const value of values){const items=rows.filter(e=>meta.get(e.id)[field].includes(value));if(!items.length)continue;
   groups.push({kind,id:value,title:kind==='series'?series.find(s=>s.id===value).title:value,rows:dedup(items,{mode:'recommendation'}).sort((a,b)=>(b.date||'').localeCompare(a.date||''))});
  }
 }
 return {rows,meta,groups};
}
function recommend(current,index,limit=3){
 const m=index.meta.get(current.id)||classify(current);
 const common=(a,b)=>a.filter(v=>b.includes(v)).length;
 const ranked=index.rows.filter(e=>e.id!==current.id).map(e=>{
  const n=index.meta.get(e.id);
  const score=common(m.series,n.series)*12+common(m.names,n.names)*8+common(m.places,n.places)*5+(m.topic&&m.topic===n.topic?3:0)+Math.min(2,common(m.tags,n.tags))+(e.media!==current.media?0.25:0);
  return {e,score};
 }).filter(x=>x.score>=3).sort((a,b)=>b.score-a.score||(b.e.date||'').localeCompare(a.e.date||''));
 return dedup(ranked.map(x=>x.e),{exclude:current,limit,mode:'recommendation'});
}
root.PortalDiscovery=Object.freeze({build,classify,recommend,valid,version:'1.0'});
})(globalThis);
