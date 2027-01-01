"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const d3=require("../assets/vendor/d3-7.9.0.min.js");global.d3=d3;require("../assets/js/security.js");
const {construct}=require("../assets/js/fumigation-trend.js");
const p=n=>path.join(__dirname,"..",n),parse=(n,fn)=>PublicDataSecurity.parseCsv(fs.readFileSync(p(n),"utf8"),fn);
const quarterly=parse("data/fumigation/quarterly-use-2024-2026q3.csv",d=>({...d,year:+d.year,month:+d.month,records:+d.records,pounds_ai:+d.pounds_ai,adjusted_pounds:+d.adjusted_pounds,treated_acres:d.treated_acres===""?null:+d.treated_acres,acre_records:+d.acre_records}));
const history=parse("data/fumigation/historical-statewide-monthly.csv",d=>({year:+d.year,month:+d.month,pounds_ai:d.pounds_ai===""?null:+d.pounds_ai,valid_pounds_records:+d.valid_pounds_records,missing_pounds_records:+d.missing_pounds_records,undated_pounds_ai:+d.undated_pounds_ai,undated_records:+d.undated_records}));
const meta=JSON.parse(fs.readFileSync(p("data/fumigation/historical-statewide-source.json"),"utf8"));
const close=(a,b)=>assert(Math.abs(a-b)<.00001,a+" ≠ "+b);
assert.equal(history.length,120);
assert.equal(new Set(history.map(x=>[x.year,x.month].join("/"))).size,120);
assert.equal(meta.archives.length,10);
for(const a of meta.archives){
 const h=history.filter(d=>d.year===a.year);
 assert.equal(h.length,12);
 assert.equal(a.county_files,58);
 assert.equal(a.repeated_use_no_rows,0);
 assert.equal(a.duplicate_selected_fields,0);
 assert.equal(a.distinct_use_no,a.records);
 assert.match(a.sha256,/^[0-9a-f]{64}$/);
 close(d3.sum(h,d=>d.pounds_ai),+a.dated_pounds_ai);
 close(d3.sum(h,d=>d.pounds_ai)+ +a.undated_pounds_ai,+a.annual_pounds_ai);
 assert.equal(d3.sum(h,d=>d.valid_pounds_records)+d3.sum(h,d=>d.missing_pounds_records)+a.undated_records,a.records);
}
const a2015=meta.archives.find(d=>d.year===2015);
assert.equal(a2015.undated_records,41);close(+a2015.undated_pounds_ai,318338.3480909);
assert.equal(meta.archives.find(d=>d.year===2016).missing_pounds,1);
assert.equal(history.find(d=>d.year===2017&&d.month===12).pounds_ai,0);
assert.equal(history.find(d=>d.year===2017&&d.month===12).valid_pounds_records,0);
assert.equal(meta.archives.find(d=>d.year===2023).archive_minus_retrospective_report_pounds_ai,"0E-7");
const filters={region:"all",county:"all",crop:"all",ffm:"all"};
const input={quarterly,history,coverage:{2024:12,2025:12,2026:9},currentYear:2026,months:d3.range(1,13),metric:"pounds_ai",filters};
const result=construct(input);
assert.deepEqual(result.available,d3.range(2016,2026));
assert.equal(result.current.length,9);
assert.equal(result.previous.length,12);
assert.equal(result.maxima.length,12);
assert(result.maxima.every(d=>d.year<2026&&d.coverageYears===10));
close(result.current[0].value,354865.61);
close(result.previous[0].value,782976.98);
assert.equal(result.maxima[0].year,2025);
close(result.maxima[1].value,2197906.6987555);
assert.equal(result.maxima[1].year,2018);
assert.equal(result.maxima[10].year,2017);
close(result.maxima[10].value,2544379.391481);
assert.equal(result.maxima[11].year,2016);
assert.equal(result.previous[11].value,0);
for(const y of [2024,2025]){
 const t=construct({...input,currentYear:y});
 assert.deepEqual(t.available,d3.range(y-10,y));
 assert.equal(t.current.length,12);
 assert(t.maxima.every(d=>d.year<y));
}
for(const filter of [{county:"Fresno"},{region:"Coastal"},{crop:"Almond"},{ffm:"1224"}]){
 const filtered=construct({...input,filters:{...filters,...filter}});
 assert.deepEqual(filtered.available,[2024,2025]);
 assert(filtered.maxima.every(d=>d.source==="Quarterly workbook"&&d.coverageYears===2));
}
for(const metric of ["adjusted_pounds","records","treated_acres"]){
 const other=construct({...input,metric});
 assert(other.maxima.every(d=>d.source==="Quarterly workbook"));
}
const unavailable=construct({...input,currentYear:2024,filters:{...filters,county:"Fresno"}});
assert.equal(unavailable.previous.length,0);assert.equal(unavailable.maxima.length,0);
const tied=construct({...input,quarterly:[],history:[{year:2014,month:1,pounds_ai:7,valid_pounds_records:1},{year:2015,month:1,pounds_ai:7,valid_pounds_records:1},{year:2016,month:1,pounds_ai:null,valid_pounds_records:0}],coverage:{},currentYear:2024,months:[1,2]});
assert.deepEqual(tied.maxima[0].tiedYears,[2014,2015]);assert.equal(tied.maxima[0].coverageYears,2);assert.equal(tied.maxima.length,1);
const html=fs.readFileSync(p("1-3-d-fumigation.html"),"utf8");
for(const id of ["fumigation-seasonality","fumigation-geography","fumigation-commodities","fumigation-methods","fumigation-data","trendCoverage"])assert(html.includes('id="'+id+'"'));
const js=fs.readFileSync(p("assets/js/fumigation.js"),"utf8");
for(const cue of ["trend-bar","trend-prior-line","trend-maximum","symbolDiamond","stroke-dasharray","maximumLabel"])assert(js.includes(cue));
console.log("1,3-D monthly trend: 120 archival points; source/record and annual reconciliation; selected year bars, prior year, decade max, partial months and filtered scope passed.");
