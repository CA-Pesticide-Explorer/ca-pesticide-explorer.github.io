"use strict";
const fs=require("node:fs"),assert=require("node:assert/strict"),path=require("node:path");
global.d3=require("../assets/vendor/d3-7.9.0.min.js");require("../assets/js/security.js");
const root=path.join(__dirname,".."),p=path.join(root,"data/pesticides");
const m=JSON.parse(fs.readFileSync(path.join(p,"category-totals.json")));
const rows=PublicDataSecurity.parseCsv(fs.readFileSync(path.join(p,"category-totals.csv"),"utf8"));
assert.equal(rows.length,80);assert.equal(m.categories.length,8);assert.equal(m.years.length,10);assert.equal(m.years[9],m.edition);assert.equal(m.years[0],m.edition-9);
assert.match(m.archiveSha256,/^[0-9a-f]{64}$/);assert.equal(Object.keys(m.sourceMembers).length,18);
for(const c of m.categories)for(const y of m.years){
 const r=rows.filter(x=>x.category===c.id&&+x.year===y);assert.equal(r.length,1);
 for(const metric of ["pounds","acres"])assert(r[0][metric]!==""&&Number.isFinite(+r[0][metric])&&+r[0][metric]>=0);
}
// Fixed public 2024 summary example; the UI calculates from annual totals.
if(m.edition===2024){
 const expected=[[2499987,36,2574561,39],[-11071338,-27,-61524,-1],[-13109295,-28,-1963303,-21],[-1902197,-43,-1387918,-39],[-11712647,-26,-186425,-53],[-454974,-78,-177970,-41],[-3365991,-38,-1484583,-31],[-14439690,-29,-1594591,-48]];
 for(const [i,c] of m.categories.entries()){
  const a=rows.find(r=>r.category===c.id&&+r.year===2015),b=rows.find(r=>r.category===c.id&&+r.year===2024);
  assert.deepEqual([Math.round(+b.pounds-a.pounds),Math.round((b.pounds-a.pounds)/a.pounds*100),Math.round(b.acres-a.acres),Math.round((b.acres-a.acres)/a.acres*100)],expected[i],c.id);
 }
}
const html=fs.readFileSync(path.join(root,"california-pesticides.html"),"utf8");
for(const id of ["pur-overview","pur-map","pur-counties","pur-statewide","pur-categories","pur-data"])assert(html.includes('id="'+id+'"')&&html.includes('href="#'+id+'"'),id);
for(const f of fs.readdirSync(root).filter(n=>n.endsWith(".html")))assert(fs.readFileSync(path.join(root,f),"utf8").includes("assets/js/dashboard-navigation.js?v=20270101-hover"),f);
console.log("PUR category totals, published example and section links passed.");
