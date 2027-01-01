"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const root=path.resolve(__dirname,".."),dir=path.join(root,"data/pesticides/crops"),read=f=>JSON.parse(fs.readFileSync(path.join(dir,f),"utf8"));
const meta=read("index.json"),m=meta.sites;
const byYear={};
const numeric=x=>typeof x==="number"&&Number.isFinite(x)&&x>=0;
const near=(a,b)=>Math.abs(a-b)<=Math.max(.0001,Math.abs(b)*1e-10);
assert(meta.years.length>=1&&meta.years.length<=10);
assert.equal(meta.edition,meta.years.at(-1));
assert.deepEqual(meta.years,Array.from({length:meta.years.length},(_,i)=>meta.edition-meta.years.length+i+1));
assert.equal(new Set(m.map(s=>s.name)).size,m.length);
let count=0;
const profiles=new Map();
for(let i=0;i<meta.shards;i++){
 const data=read("shard-"+String(i).padStart(2,"0")+".json");
 for(const [site,p] of Object.entries(data)){
  assert.equal(m.find(s=>s.name===site)?.shard,i);assert(!profiles.has(site));profiles.set(site,p);
  assert.equal(new Set(p.ingredients).size,p.ingredients.length);
  assert(p.commodityAcres&&Object.entries(p.commodityAcres).every(([y,v])=>meta.years.includes(+y)&&(v===null||numeric(v))));
  for(const [year,rows] of Object.entries(p.years)){
   assert(meta.years.includes(+year));
   const total=p.totals[year];assert(total?.length===4);
   assert.equal(new Set(rows.map(r=>r[0])).size,rows.length);
   assert(rows.every(r=>r.length===5&&Number.isInteger(r[0])&&r[0]>=0&&r[0]<p.ingredients.length&&r.slice(1,3).every(v=>numeric(v)||v===null)&&r.slice(3).every(v=>Number.isInteger(v)&&v>=0)));
   for(let k=1;k<=2;k++){
    const present=rows.map(r=>r[k]).filter(numeric);
    if(present.length)assert(near(total[k-1],present.reduce((s,v)=>s+v,0)),site+" "+year);
    else assert.equal(total[k-1],null,site+" "+year+" missing must remain null");
   }
   for(let k=3;k<=4;k++)assert.equal(total[k-1],rows.reduce((s,r)=>s+r[k],0));
   const all=byYear[year]??=[0,0,0,0];for(let j=0;j<4;j++)all[j]+=total[j]??0;
   count+=rows.length;
  }
 }
}
assert.equal(profiles.size,m.length);
for(const s of meta.sources){
 assert(/^https:\/\/files\.cdpr\.ca\.gov\/pub\/outgoing\/pur\/data\//.test(s.url));
 assert(/^[0-9a-f]{64}$/.test(s.archiveSha256)&&/^[0-9a-f]{64}$/.test(s.memberSha256)&&/^[0-9a-f]{64}$/.test(s.top100AcresSha256));
 const all=byYear[s.year];
 assert(near(all[0],s.pounds)&&near(all[1],s.acres));
 assert.equal(all[2],s.missingPoundRows);assert.equal(all[3],s.missingAcreRows);
 assert(Math.abs(s.differencePounds)<=50);
}
if(meta.edition===2024&&meta.sources.at(-1).archiveSha256==="bd8731372db1959490239aaaf79df88cf455a34d73e76159148ccd9ce46d5694"){
 assert.equal(m.length,324);assert.equal(meta.sources.reduce((n,s)=>n+s.rows,0),253385);
 const a=profiles.get("ALMOND"),t=a.totals["2024"];
 assert(near(t[0],26295904.68585803));
 assert(near(t[1],39890543.04));
 assert(near(a.commodityAcres["2024"],24925332.005022958));
 assert.equal(a.commodityAcres["2016"],21764838);
 const profile=a.years["2024"].map(r=>({name:a.ingredients[r[0]],pounds:r[1]})).sort((x,y)=>(y.pounds??-1)-(x.pounds??-1));
 assert(profile.length>100&&profile[0].pounds>1000000);
 assert.equal(a.years["2024"].find(r=>a.ingredients[r[0]]==="SODIUM DICHLORO-S-TRIAZINETRIONE")[1],null);
}
const html=fs.existsSync(path.join(root,"california-pesticides.html"))?fs.readFileSync(path.join(root,"california-pesticides.html"),"utf8"):fs.readFileSync(path.join(root,"pur-crops.section.html"),"utf8");
for(const id of ["pur-crops","cropSearch","cropSite","cropYear","cropMetric","cropRankChart","cropTrendIngredient","cropTrendChart","cropTable"])assert(html.includes('id="'+id+'"'),id);
console.log("PUR crop explorer:",profiles.size,"published site names,",meta.years.length,"years,",count,"aggregated site/ingredient/year rows; annual totals, missing values, source provenance and markup passed.");
