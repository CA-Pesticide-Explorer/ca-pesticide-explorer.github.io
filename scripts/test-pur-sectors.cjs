'use strict';
const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');
const base=path.resolve(__dirname,'..');
const metadata=JSON.parse(fs.readFileSync(path.join(base,'data/pesticides/sector-totals.json'),'utf8'));
const lines=fs.readFileSync(path.join(base,'data/pesticides/sector-totals.csv'),'utf8').trim().split(/\r?\n/);const fields=lines.shift().split(',');
const rows=lines.map(line=>Object.fromEntries(line.split(',').map((v,i)=>[fields[i],Number(v)])));
const ids=metadata.sectors.map(s=>s.id);assert.equal(ids.length,8);assert.deepEqual(rows.map(r=>r.year),metadata.years);assert.equal(rows.length,10);assert.equal(new Set(ids).size,8);
for(const r of rows){assert.ok(ids.every(k=>Number.isFinite(r[k])&&r[k]>=0));assert.ok(Math.abs(ids.reduce((n,k)=>n+r[k],0)-r.total)<.01);const nonag=ids.filter(k=>k!=='production_agriculture');assert.ok(Math.abs(nonag.reduce((n,k)=>n+r[k],0)-(r.total-r.production_agriculture))<.01);assert.ok(Math.abs(ids.reduce((n,k)=>n+r[k]/r.total*100,0)-100)<.00001);}
for(const [y,v] of Object.entries(metadata.reconciliation)){const r=rows.find(r=>r.year===+y);assert.ok(Math.abs(+v.countyTextSum-r.total)<.01);assert.ok(Math.abs(+v.sectorTotal-r.total)<.01);}
if(metadata.edition===2024){const r=rows.at(-1);assert.equal(Math.round(r.total),179096065);assert.equal(Math.round(r.production_agriculture),162394908);assert.equal(Math.round(100*r.production_agriculture/r.total),91);assert.equal(Math.round(rows.find(r=>r.year===2023).total),176325587);assert.ok(metadata.note.includes('175,325,587'));}
console.log('PUR sector data: 10 years, 80 sector values, two county total checks, annual and nonagricultural share math passed.');
