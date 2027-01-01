// Test public MillPay comparison derivation independently of the DOM.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const root=path.resolve(__dirname,'..');
const d3=require(path.join(root,'assets/vendor/d3-7.9.0.min.js'));
const {buildModel}=require(path.join(root,'assets/js/sales-comparisons.js'));
const buffer=fs.readFileSync(path.join(root,'data/mill/pounds-sold-2015-2026.csv'));
const csv=d3.csvParse(buffer.toString('utf8'));
const years=csv.columns.filter(v=>/^\d{4}$/.test(v)).map(Number).sort((a,b)=>a-b);
const partial=years.at(-1);
const rows=csv.map(r=>({name:r.ai_name,values:Object.fromEntries(years.map(y=>[y,r[y]===''?null:Number(r[y])]))}));
const m=buildModel(rows,years,partial);
assert.equal(m.end,partial-1);
assert.equal(m.start,m.end-10);
assert.equal(m.pareto.length,20);
assert.deepEqual(m.milestones.map(d=>d.rank),[5,10,20]);
for(const d of m.milestones)assert.equal(d.cumulative,m.pareto[d.rank-1].cumulative);
assert.ok(m.pareto.every((d,i)=>i===0||d.value<=m.pareto[i-1].value&&d.cumulative>=m.pareto[i-1].cumulative));
assert.ok(m.pareto.at(-1).cumulative<=100+1e-9);
assert.equal(m.absolute.length,20);
assert.equal(m.share.length,20);
assert.equal(m.paired+m.startOnly,rows.filter(r=>Number.isFinite(r.values[m.start])).length);
assert.equal(m.paired+m.endOnly,rows.filter(r=>Number.isFinite(r.values[m.end])).length);
for(const arr of [m.absolute,m.share])for(const d of arr){
  assert.equal(d.after-d.before,d.absolute);
  assert.ok(Math.abs(d.share-(d.endShare-d.startShare))<1e-12);
}
if(crypto.createHash('sha256').update(buffer).digest('hex')==='baf36f896d832cc07c8be1d3dad6fabe78075b25fdc436c6a4b2aab00d5f86b0'){
  assert.equal(m.paired,791);assert.equal(m.startOnly,115);assert.equal(m.endOnly,112);
  assert.equal(m.pareto[0].name,'SODIUM HYPOCHLORITE');
  assert.equal(m.absolute[0].name,'ISOPROPYL ALCOHOL');assert.equal(m.absolute.at(-1).name,'CARBON DIOXIDE');
  assert.ok(Math.abs(m.endTotal-714223411.5775495)<.001);
  assert.ok(Math.abs(m.startTotal-978303391.9309394)<.001);
  assert.ok(Math.abs(m.positiveTotal-714257643.9500772)<.001);
  assert.ok(Math.abs(m.pareto.at(-1).cumulative-79.4892736141618)<1e-9);
  assert.deepEqual(m.milestones.map(d=>d.cumulative.toFixed(1)),["55.1","67.8","79.5"]);
}
const synthetic=buildModel([
  {name:'A',values:{2020:5,2030:10}},{name:'B',values:{2020:null,2030:2}},
  {name:'C',values:{2020:3,2030:null}},{name:'D',values:{2020:2,2030:0}},
  {name:'E',values:{2020:4,2030:-1}}
],[2020,2030,2031],2031);
assert.equal(synthetic.paired,3);assert.equal(synthetic.startOnly,1);assert.equal(synthetic.endOnly,1);
assert.equal(synthetic.endTotal,11);assert.equal(synthetic.positiveTotal,12);
assert.equal(synthetic.pareto.at(-1).cumulative,100);
assert.deepEqual(synthetic.milestones,[]);
console.log("MillPay: public ten-year comparison data validated");
