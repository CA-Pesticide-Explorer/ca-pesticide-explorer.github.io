"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const {prepare,rank,val}=require("../assets/js/pur-drivers.js");
const root=path.join(__dirname,"..");
global.d3=require(path.join(root,"assets/vendor/d3-7.9.0.min.js"));
require(path.join(root,"assets/js/security.js"));
const m=JSON.parse(fs.readFileSync(path.join(root,"data/pesticides/category-drivers.json")));
const c=JSON.parse(fs.readFileSync(path.join(root,"data/pesticides/category-totals.json")));
const rows=PublicDataSecurity.parseCsv(fs.readFileSync(path.join(root,"data/pesticides/category-drivers.csv"),"utf8"),r=>({category:r.category,ingredient:r.ingredient,year:+r.year,pounds:val(r.pounds),acres:val(r.acres)}));
const series=prepare(rows,m,c);
assert.equal(series.size,8);
const totals=PublicDataSecurity.parseCsv(fs.readFileSync(path.join(root,"data/pesticides/category-totals.csv"),"utf8"));
for(const row of totals)for(const metric of ["pounds","acres"])assert.equal(Number(row[metric]),Number(m.reconciliation[row.category][metric][row.year].officialTotal));
for(const id of series.keys())for(const from of m.years)for(const to of m.years){
 const r=rank(series.get(id),from,to,"pounds");
 assert(r.ranked.length<=10); assert(r.ranked.every(x=>x.delta!==0));
 if(!r.missing)assert(Math.abs(r.sum-(Number(m.reconciliation[id].pounds[to].officialTotal)-Number(m.reconciliation[id].pounds[from].officialTotal)))<.01);
}
function ai(a,b){return new Map([[2015,{pounds:a}],[2024,{pounds:b}]])}
const synthetic=new Map([["known zero",ai(0,3)],["missing",ai(null,2)],["decrease",ai(4,0)],["unchanged",ai(0,0)]]);
const r=rank(synthetic,2015,2024,"pounds");assert.equal(r.missing,1);
assert.deepEqual(r.ranked.map(x=>[x.name,x.delta]),[["known zero",3],["decrease",-4]]);
assert.equal(r.sum,-1);assert.equal(val(""),null);assert.equal(val("0"),0);
assert.equal(rank(synthetic,2024,2015,"pounds").ranked[0].name,"decrease");
assert.equal(rank(synthetic,2015,2015,"pounds").ranked.length,0);
assert.throws(()=>prepare(rows,{...m,edition:1999},c),/editions differ/);
if(m.archiveSha256==="bd8731372db1959490239aaaf79df88cf455a34d73e76159148ccd9ce46d5694"){
 assert.equal(rows.length,5410);
 const fum=rank(series.get("fumigants"),2015,2024,"pounds");
 const actual=fum.all.find(x=>x.name==="1,3-DICHLOROPROPENE");
 assert(Math.abs(actual.delta+8703908.6596212)<.001);
 assert(Math.abs(Number(m.reconciliation.biopesticides.acres[2024].difference)+482875.45568709684)<.001);
}
console.log("Ingredient rankings, all comparison year pairs, matching totals, zero vs missing, and nonadditive acreage verified.");
