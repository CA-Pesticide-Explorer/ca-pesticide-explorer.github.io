"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const dir=path.join(__dirname,"../data/air-monitoring"),read=f=>JSON.parse(fs.readFileSync(path.join(dir,f),"utf8"));
const m=read("metadata.json"),p=read("published-2025.json");
assert(/^\d{4}-\d{2}-\d{2}$/.test(m.coverageEnd));if(m.sourceDate==="2026-12-30"){assert.equal(m.uniqueResults,129479);assert.equal(m.rawRows,129515);assert.equal(m.coverageEnd,"2026-06-30");}
assert.equal(m.weeklyFiles.length,m.files.length);
let sum=0;const counts=(a,offset)=>a.reduce((n,r)=>n.map((v,i)=>v+r[offset+i]),[0,0,0,0,0]);
for(let i=0;i<m.years.length;i++){const monthly=read(m.files[i]),weekly=read(m.weeklyFiles[i]);assert.deepEqual(counts(weekly,5),counts(monthly,5),String(m.years[i]));for(const row of weekly){assert.equal(row.length,10);assert(row[0]>=1&&row[0]<=53);assert(row[1]>=0&&row[1]<m.sites.length);assert(row[2]>=0&&row[2]<m.chemicals.length);assert([0,1].includes(row[3])&&[0,1].includes(row[4]));assert(row.slice(5).every(x=>Number.isInteger(x)&&x>=0));}sum+=counts(weekly,5).reduce((a,b)=>a+b,0);}
assert.equal(sum,m.uniqueResults);const v=(mode,chem,site)=>p.benchmarks[mode].find(x=>x.chemical===chem&&x.site===site);
assert.equal(v("acute","Captan","Oxnard").percent,"12");assert.equal(v("subchronic","Chloropicrin","Oxnard").percent,"73");assert.equal(v("chronic","1,3-dichloropropene","Parlier").status,"NA");assert.equal(v("lifetime","1,3-dichloropropene","Parlier").percent,"170");assert.equal(v("cancer","1,3-dichloropropene","Shafter").percent,"86");assert(!p.benchmarks.cancer.some(x=>x.site==="Parlier"));assert.equal(p.trend.find(x=>x.year===2025&&x.site==="Parlier").annual,null);assert.equal(p.trend.find(x=>x.year===2025&&x.site==="Parlier").longterm,.95);
console.log("All "+m.years.length+" weekly year files reconcile to "+sum.toLocaleString("en-US")+" unique records; verified separate published endpoints and missing annual results.");
