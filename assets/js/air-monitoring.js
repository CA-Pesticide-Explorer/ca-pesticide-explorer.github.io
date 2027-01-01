(() => {
"use strict";
const $=id=>document.getElementById(id),fmt=d3.format(","),pct=n=>n==null?"—":d3.format(".1%")(n),ppb=n=>n==null?"—":d3.format(".4~g")(n);
const colors={nd:"#c9d3d2",trace:"#b6803d",q:"#625688",void:"#9b6a68",nr:"#8d8f99",fum:"#625688",op:"#986541"};
const studyNames={"combined":"AMN + long-term 1,3-D","257":"Air Monitoring Network","309":"Long-term 1,3-D (Merced/Fresno)","336":"2024 Stanislaus seasonal fumigants","311":"2017 Kern seasonal MITC","987":"2018 Kern organophosphates","989":"2018 Fresno/Tulare organophosphates","990":"2017 Siskiyou seasonal fumigants","991":"2017 Fresno seasonal MITC","992":"Santa Barbara seasonal chloropicrin","993":"2018 Imperial organophosphates","999":"Toxic Air Contaminant monitoring"};
let meta,expansion,geo,published,rows=[],downloadRows=[],weeklyCache=new Map(),weeklyRequest=0;
const state={study:"257",year:2024,site:"all",chemical:"all",quality:"all",detail:"1,3-dichloropropene"};
const november=new Set(["Imperial","San Joaquin","Stanislaus","Tulare"]);
const months=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const blank=()=>({nd:0,trace:0,q:0,v:0,nr:0,flag:0,max:null,prelim:0});
function add(a,r){a.nd+=r.nd;a.trace+=r.trace;a.q+=r.q;a.v+=r.v;a.nr+=r.nr;const n=total(r);if(r.flagged)a.flag+=n;if(r.preliminary)a.prelim+=n;if(r.max!==null)a.max=Math.max(a.max||0,r.max);return a;}
const sum=a=>a.reduce(add,blank()),valid=a=>a.nd+a.trace+a.q,total=a=>valid(a)+a.v+a.nr,detect=a=>a.trace+a.q,rate=a=>valid(a)?detect(a)/valid(a):null;
const description=a=>fmt(valid(a))+" valid · "+fmt(a.nd)+" ND · "+fmt(a.trace)+" Trace · "+fmt(a.q)+" quantifiable · "+fmt(a.v)+" void · "+fmt(a.nr)+" NR";
function opts(id,items,value){const sel=$(id);sel.replaceChildren(...items.map(([v,l])=>new Option(l,v)));sel.value=String(value);if(sel.selectedIndex<0&&sel.options.length)sel.selectedIndex=0;return sel.value;}
function makeMark(mark,label,read,fn){mark.attr("tabindex",0).attr("aria-label",label).on("mouseenter focus",()=>$(read).textContent=label).on("click",()=>{ $(read).textContent=label; if(fn)fn();}).on("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();$(read).textContent=label;if(fn)fn();}});mark.append("title").text(label);if(fn)mark.attr("role","button");}
function empty(svg,msg,W,H){svg.append("text").attr("x",W/2).attr("y",H/2).attr("text-anchor","middle").text(msg);}
const releaseEnd=()=>new Date((meta.coverageEnd||"2026-06-30")+"T00:00:00Z"),isPartialYear=year=>year===releaseEnd().getUTCFullYear()&&(releaseEnd().getUTCMonth()!==11||releaseEnd().getUTCDate()!==31);
const studyMatches=code=>state.study==="all"||state.study===code||(state.study==="combined"&&["257","309"].includes(code));
function filter({year=null,site=state.site,chem=state.chemical,quality=state.quality}={}){
return rows.filter(r=>studyMatches(r.site.study)&&(year===null||r.year===year)&&(site==="all"||r.site.code===site)&&(chem==="all"||r.chemical===chem)&&(quality==="all"||!r.flagged));}
function rebuildOptions(){const available=rows.filter(r=>studyMatches(r.site.study));const ys=Array.from(new Set(available.map(r=>r.year))).sort((a,b)=>b-a);
if(!ys.includes(state.year))state.year=ys[0];
opts("year",ys.map(y=>{let a=sum(available.filter(r=>r.year===y));return[y,String(y)+(a.prelim?" *":"")+(isPartialYear(y)?" †":"")]}),state.year);
const ay=available.filter(r=>r.year===state.year);
const codes=Array.from(new Set(ay.map(r=>r.site.code))).sort((a,b)=>meta.sites.find(x=>x.code===a).name.localeCompare(meta.sites.find(x=>x.code===b).name)||a.localeCompare(b));if(!codes.includes(state.site))state.site="all";
opts("site",[["all","All monitoring sites"],...codes.map(c=>{const s=meta.sites.find(x=>x.code===c);return[c,s.name+" ("+c+")"]})],state.site);
const c=Array.from(new Set(ay.filter(r=>state.site==="all"||r.site.code===state.site).map(r=>r.chemical))).sort((a,b)=>a.localeCompare(b));if(!c.includes(state.chemical))state.chemical="all";
opts("chemical",[["all","All chemicals"],...c.map(x=>[x,x])],state.chemical);
if(state.chemical!=="all")state.detail=state.chemical;
if(!c.includes(state.detail))state.detail=c[0];
opts("detailChem",c.map(x=>[x,x]),state.detail);
}
function recalc(){rebuildOptions();let selected=filter({year:state.year}),a=sum(selected);let n=total(a);
$("valid").textContent=fmt(valid(a));$("detect").textContent=pct(rate(a));$("quant").textContent=pct(valid(a)?a.q/valid(a):null);$("unavailable").textContent=fmt(a.v+a.nr);
$("detectN").textContent=fmt(detect(a))+" of "+fmt(valid(a))+" valid";$("quantN").textContent=fmt(a.q)+" of "+fmt(valid(a))+" valid";$("unavailN").textContent=fmt(a.v)+" void · "+fmt(a.nr)+" no result";
$("flag-note").textContent=fmt(a.flag)+" flagged records included in this view. A sample may yield multiple chemical result records; these are not unique air samples.";
const st=state.study==="all"?"All PAMR studies (mixed sampling designs)":state.study==="combined"?"AMN + long-term 1,3-D · Studies 257 & 309":studyNames[state.study]+" · Study "+state.study;
const dates=isPartialYear(state.year)?" · Partial year through "+fmtDate(releaseEnd()):"";const status=a.prelim?(a.prelim===n?" · Preliminary":" · Includes preliminary"):(n?" · Published results":" · No matching results");
$("scope").textContent=st+" · "+state.year+status+dates+" · "+new Set(selected.map(r=>r.site.code)).size+" site codes · "+new Set(selected.map(r=>r.chemical)).size+" chemicals";
renderMap();renderAnnual();renderMatrix();renderMonthly();renderTable(selected);renderWeekly();}
function renderMap(){const svg=d3.select("#map");svg.selectAll("*").remove();const projection=d3.geoConicConformal().parallels([34,40.5]).rotate([120,0]).center([0,37.25]).fitExtent([[25,12],[495,470]],geo);
svg.append("g").selectAll("path").data(geo.features).join("path").attr("d",d3.geoPath(projection)).attr("fill","#e5e6d9").attr("stroke","#b3c0b5").attr("stroke-width",.7);
const bySite=d3.rollups(filter({year:state.year,site:"all"}),sum,r=>r.site.code).map(([code,a])=>({s:meta.sites.find(x=>x.code===code),a}));const radius=d3.scaleSqrt().domain([0,d3.max(bySite,d=>total(d.a))||1]).range([4,11]);
for(const {s,a} of bySite){const [x,y]=projection([s.lon,s.lat]);const chosen=s.code===state.site;const mark=svg.append("circle").attr("cx",x).attr("cy",y).attr("r",radius(total(a))).attr("fill",chosen?"#e9a452":valid(a)?colors.q:"#a9a6b0").attr("opacity",state.site==="all"||chosen?1:.55).attr("stroke","#fff").attr("stroke-width",1.6);
const label=s.name+" ("+s.code+"): "+description(a);makeMark(mark,label,"mapRead",()=>{state.site=state.site===s.code?"all":s.code;recalc();});if(chosen||bySite.length<=7){svg.append("text").attr("x",x+radius(total(a))+3).attr("y",y-4).attr("font-size","11px").attr("font-weight",chosen?750:500).text(s.name).attr("pointer-events","none");}}
if(!bySite.length)empty(svg,"No sites in this selection",520,490);
$("mapRead").textContent=bySite.length+" monitoring site codes with matching result records. County outlines are reference geography; dot size reflects number of result records.";
}
function annualGroups(){const dates=filter({});return meta.years.filter(y=>dates.some(d=>d.year===y)).map(y=>({year:y,...sum(dates.filter(r=>r.year===y))}));}
function renderAnnual(){const svg=d3.select("#annual"),W=750,H=410,m={l:62,r:18,t:24,b:55};svg.selectAll("*").remove();const data=annualGroups(),mode=$("annualMode").value,p=mode!=="count",keys=mode==="quantOnly"?["q"]:mode==="detectOnly"?["trace","q"]:["nd","trace","q"];if(!data.length){empty(svg,"No matching data across years",W,H);return;}
const x=d3.scaleBand().domain(data.map(d=>d.year)).range([m.l,W-m.r]).padding(.18);
const maximum=p?((mode==="detectOnly"||mode==="quantOnly")?Math.min(1,Math.max(.1,d3.max(data,d=>mode==="quantOnly"?(valid(d)?d.q/valid(d):0):(rate(d)||0))*1.12)):1):(d3.max(data,valid)||1);
const y=d3.scaleLinear().domain([0,maximum]).nice(p?5:4).range([H-m.b,m.t]);
svg.append("g").attr("class","grid").attr("transform","translate("+m.l+",0)").call(d3.axisLeft(y).ticks(5).tickSize(-(W-m.l-m.r)).tickFormat(""));
svg.append("g").attr("class","axis").attr("transform","translate("+m.l+",0)").call(d3.axisLeft(y).ticks(5).tickFormat(p?d3.format(".0%"):d3.format("~s")));
svg.append("g").attr("class","axis").attr("transform","translate(0,"+(H-m.b)+")").call(d3.axisBottom(x).tickFormat(v=>{const d=data.find(q=>q.year===v);return String(v).slice(-2)+(d.prelim?"*":"")+(isPartialYear(v)?"†":"");}));
svg.append("text").attr("x",m.l).attr("y",12).attr("class","axisLabel").text(p?"% of valid results":"Valid result records");
const pick=data.find(d=>d.year===state.year);
if(pick)svg.append("rect").attr("x",x(state.year)-3).attr("y",m.t).attr("width",x.bandwidth()+6).attr("height",H-m.b-m.t).attr("fill","#ebe7f2");
for(const d of data){let low=0;const label=d.year+(d.prelim?" preliminary":"")+(isPartialYear(d.year)?" partial":"")+": "+description(d)+", detected "+pct(rate(d));for(const key of keys){let height=p?(valid(d)?d[key]/valid(d):0):d[key];if(height>0)svg.append("rect").attr("x",x(d.year)).attr("width",x.bandwidth()).attr("y",y(low+height)).attr("height",Math.max(0,y(low)-y(low+height))).attr("fill",colors[key]).attr("opacity",d.prelim?.73:1);low+=height;}
if(d.v+d.nr)svg.append("path").attr("d","M"+(x(d.year)+x.bandwidth()/2-4)+","+(H-m.b+6)+"l4,5l4,-5").attr("stroke","#9b6a68").attr("stroke-width",1.4).attr("fill","none");
const target=svg.append("rect").attr("x",x(d.year)).attr("width",x.bandwidth()).attr("y",m.t).attr("height",H-m.b-m.t).attr("fill","transparent");makeMark(target,label,"annualRead",()=>{state.year=d.year;recalc();});}
$("annualRead").textContent=pick?state.year+": "+description(pick)+", detected "+pct(rate(pick))+". * Preliminary · † partial · small chevron: unavailable result(s)":"Select a year to read counts.";
}
function renderMatrix(){const svg=d3.select("#matrix");svg.selectAll("*").remove();const scope=filter({year:state.year,site:"all",chem:"all"}),sites=Array.from(new Set(scope.map(r=>r.site.code))).sort((a,b)=>meta.sites.find(x=>x.code===a).name.localeCompare(meta.sites.find(x=>x.code===b).name)||a.localeCompare(b)),chem=Array.from(new Set(scope.map(r=>r.chemical)));
const byChem=d3.rollup(scope,sum,r=>r.chemical);chem.sort((a,b)=>a.localeCompare(b));const byCell=d3.rollup(scope,sum,r=>r.chemical,r=>r.site.code);const mode=$("matrixMode").value,cell=32,W=Math.max(820,230+78*sites.length),H=85+cell*chem.length;svg.attr("viewBox","0 0 "+W+" "+H).style("min-width",Math.min(3000,W)+"px");
if(!scope.length){empty(svg,"No valid records match the filters",W,120);svg.attr("viewBox","0 0 "+W+" 130");return;}
const max=mode==="coverage"?(d3.max(scope,valid)||1):1;let maxCell=mode==="coverage"?d3.max(Array.from(byCell.values()).flatMap(m=>Array.from(m.values())),valid)||1:max;
const cscale=d3.scaleSequential(d3.interpolateRgb("#eee9f5","#625688")).domain([0,maxCell]);const x=d3.scaleBand().domain(sites).range([208,W-12]).padding(.09);const y=d3.scaleBand().domain(chem).range([70,H-10]).padding(.08);
svg.append("g").selectAll("text").data(sites).join("text").attr("x",d=>x(d)+x.bandwidth()/2).attr("y",46).attr("text-anchor","middle").attr("class","axisLabel").attr("font-size","10px").text(d=>meta.sites.find(s=>s.code===d).name.length>13?meta.sites.find(s=>s.code===d).name.slice(0,12)+"…":meta.sites.find(s=>s.code===d).name);
svg.append("g").selectAll("text").data(sites).join("text").attr("x",d=>x(d)+x.bandwidth()/2).attr("y",59).attr("text-anchor","middle").style("font-size","10px").text(d=>d);
svg.append("g").selectAll("text").data(chem).join("text").attr("x",198).attr("y",d=>y(d)+y.bandwidth()/2+4).attr("text-anchor","end").style("font-size","11px").attr("font-weight",d=>state.chemical===d?750:400).text(d=>d);
const defs=svg.append("defs");const pattern=defs.append("pattern").attr("id","noResultPattern").attr("width",6).attr("height",6).attr("patternUnits","userSpaceOnUse");pattern.append("rect").attr("width",6).attr("height",6).attr("fill","#ede9e2");pattern.append("path").attr("d","M0,6L6,0").attr("stroke","#b6b7ac").attr("stroke-width",1);
for(const ch of chem){for(const s of sites){const a=byCell.get(ch)?.get(s)||blank(),v=valid(a),value=v?(mode==="coverage"?v:mode==="quant"?a.q/v:rate(a)):null;const selected=(state.chemical==="all"||state.chemical===ch)&&(state.site==="all"||state.site===s);const mark=svg.append("rect").attr("x",x(s)).attr("y",y(ch)).attr("width",x.bandwidth()).attr("height",y.bandwidth()).attr("rx",3).attr("fill",value===null?"url(#noResultPattern)":cscale(value)).attr("stroke",selected&&state.chemical!=="all"&&state.site!=="all"?"#b6803d":"transparent").attr("stroke-width",2).attr("opacity",selected?1:.45);
const name=meta.sites.find(d=>d.code===s).name;makeMark(mark,name+" ("+s+") · "+ch+" · "+description(a)+" · quantifiable "+pct(v?a.q/v:null)+" · any detection "+pct(rate(a)),"matrixRead",()=>{state.site=s;state.chemical=ch;state.detail=ch;recalc();});
if(x.bandwidth()>38&&value!==null)svg.append("text").attr("x",x(s)+x.bandwidth()/2).attr("y",y(ch)+y.bandwidth()/2+4).attr("text-anchor","middle").style("font-size","11px").style("fill",value/maxCell>.55?"#fff":"#44575b").attr("pointer-events","none").text(mode==="coverage"?fmt(value):d3.format(".0%")(value));}}
const legend=$("matrixLegend");legend.replaceChildren();[0,.25,.5,.75,1].forEach(f=>{const span=document.createElement("span"),i=document.createElement("i");i.style.background=cscale(maxCell*f);span.append(i,mode==="coverage"?fmt(Math.round(maxCell*f)):d3.format(".0%")(f));legend.append(span)});const span=document.createElement("span");span.textContent="▧ No valid results";legend.append(span);
$("matrixRead").textContent="Chemicals ordered alphabetically; color reflects "+(mode==="coverage"?"valid result count.":mode==="quant"?"quantifiable detection frequency.":"any detection frequency.")+" Matrix preserves the selected study/year; faded cells are outside site or chemical filters.";
}
function renderMonthly(){const detectionMode=$("monthlyMode").value,monthlyRate=d=>valid(d)?(detectionMode==="quant"?d.q:detect(d))/valid(d):null; $("monthlyModeTitle").textContent=detectionMode==="quant"?"Quantifiable detection frequency":"Any detection frequency (includes trace)";const source=filter({year:state.year,chem:state.detail}),data=months.map((name,i)=>({name,i:i+1,...sum(source.filter(r=>r.month===i+1))}));
$("monthSubtitle").textContent=state.detail+" · "+state.year+" · "+(state.site==="all"?"all selected-study sites":state.site)+". No imputation of missing results.";
for(const kind of ["monthly","concentration"]){const svg=d3.select("#"+kind),W=670,H=325,m={l:64,r:20,t:25,b:41};svg.selectAll("*").remove();const isMax=kind==="concentration",read=isMax?"concentrationRead":"monthRead";const x=d3.scaleBand().domain(months).range([m.l,W-m.r]).padding(.25);const y=d3.scaleLinear().domain([0,isMax?(d3.max(data,d=>d.max)||1):1]).nice(4).range([H-m.b,m.t]);svg.append("g").attr("class","grid").attr("transform","translate("+m.l+",0)").call(d3.axisLeft(y).ticks(5).tickSize(-(W-m.l-m.r)).tickFormat(""));svg.append("g").attr("class","axis").attr("transform","translate("+m.l+",0)").call(d3.axisLeft(y).ticks(5).tickFormat(isMax?d3.format("~g"):d3.format(".0%")));svg.append("g").attr("class","axis").attr("transform","translate(0,"+(H-m.b)+")").call(d3.axisBottom(x));svg.append("text").attr("x",m.l).attr("y",13).attr("class","axisLabel").text(isMax?"ppb (maximum quantifiable result)":"% of valid chemical results");
for(const d of data){const cx=x(d.name)+x.bandwidth()/2,value=isMax?d.max:monthlyRate(d);if(value!==null){if(isMax){svg.append("line").attr("x1",cx).attr("x2",cx).attr("y1",y(0)).attr("y2",y(value)).attr("stroke",colors.q).attr("stroke-width",2);svg.append("circle").attr("cx",cx).attr("cy",y(value)).attr("r",5).attr("fill",colors.q);}else svg.append("rect").attr("x",x(d.name)).attr("y",y(value)).attr("height",Math.max(1,y(0)-y(value))).attr("width",x.bandwidth()).attr("fill",colors.q).attr("rx",2);}
else if(!valid(d)){svg.append("text").attr("x",cx).attr("y",y(0)-7).attr("text-anchor","middle").style("fill",d.v?"#9b6a68":"#a0a7a3").text(d.v?"×":"–");}
const title=d.name+" "+state.year+" · "+description(d)+(isMax?" · maximum "+(d.max===null?"unavailable":ppb(d.max)+" ppb"):" · detected "+pct(monthlyRate(d)));makeMark(svg.append("rect").attr("x",x(d.name)).attr("width",x.bandwidth()).attr("y",m.t).attr("height",H-m.b-m.t).attr("fill","transparent"),title,read);}
$(read).textContent=isMax?"No marker = no quantifiable observation; × = voided without valid result; – = no valid result.": (detectionMode==="quant"?"Bars = quantifiable divided by valid results. ":"Bars = trace plus quantifiable divided by valid results. ")+"× = voided without valid result; – = no valid result.";
}}
function renderExpansion(){const mode=$("candidateCounty").value,source=expansion.candidates.filter(d=>mode==="all"||(mode==="selected"?november.has(d.county):d.county===mode));$("candidateCount").textContent=fmt(source.length);$("febCount").textContent=fmt(expansion.februarySites.length);$("abCount").textContent=fmt(expansion.ab617.length);
const svg=d3.select("#candidate"),W=1050,H=380,m={l:64,r:24,t:22,b:58};svg.selectAll("*").remove();const points=source.flatMap(d=>[{...d,kind:"fum",rank:d.fum},{...d,kind:"op",rank:d.op}]).filter(d=>d.rank!==null&&d.pc!==null);const x=d3.scaleLinear().domain([0,100]).range([m.l,W-m.r]);const high=d3.max(expansion.candidates.flatMap(d=>[d.fum,d.op]).filter(d=>d!==null))||50;const y=d3.scaleLinear().domain([1,high+2]).range([m.t,H-m.b]);
svg.append("g").attr("class","grid").attr("transform","translate("+m.l+",0)").call(d3.axisLeft(y).ticks(5).tickSize(-(W-m.l-m.r)).tickFormat(""));svg.append("g").attr("class","axis").attr("transform","translate("+m.l+",0)").call(d3.axisLeft(y).ticks(5));svg.append("g").attr("class","axis").attr("transform","translate(0,"+(H-m.b)+")").call(d3.axisBottom(x).ticks(10));svg.append("text").attr("x",(W+m.l)/2).attr("y",H-12).attr("text-anchor","middle").attr("class","axisLabel").text("Population characteristics percentile (as reported)");svg.append("text").attr("x",m.l).attr("y",12).attr("class","axisLabel").text("Use rank (lower = higher-ranked)");
for(const d of points){const selected=november.has(d.county);const mark=svg.append("circle").attr("cx",x(d.pc)).attr("cy",y(d.rank)).attr("r",6).attr("fill",selected?colors[d.kind]:"#fcfaf5").attr("stroke",colors[d.kind]).attr("stroke-width",2);makeMark(mark,d.community+" · "+d.county+" County · "+(d.kind==="fum"?"fumigant":"organophosphate")+" rank "+d.rank+" · PC percentile "+d.pc+(selected?" · county selected in November":""),"candidateRead");}
$("candidateRead").textContent=fmt(points.length)+" reported community/group rank observations. Coloring denotes pesticide group, not risk; open circles are outside the four November-selected counties.";
const tb=$("candidatesTable");tb.replaceChildren();for(const d of source.sort((a,b)=>a.county.localeCompare(b.county)||a.community.localeCompare(b.community))){const tr=document.createElement("tr");for(const v of [d.community,d.county,d.fum??"—",d.op??"—",d.pc??"—"]){const td=document.createElement("td");td.textContent=v;tr.append(td);}tb.append(tr);}}
function renderTable(selected){downloadRows=d3.rollups(selected,sum,r=>r.site.code,r=>r.chemical).flatMap(([site,groups])=>groups.map(([chemical,a])=>({year:state.year,study:meta.sites.find(s=>s.code===site).study,site_code:site,site_name:meta.sites.find(s=>s.code===site).name,chemical,nd:a.nd,trace:a.trace,quantifiable:a.q,void:a.v,no_result:a.nr,valid:valid(a),detected:detect(a),detected_pct:rate(a)===null?"":(rate(a)*100).toFixed(6),max_quant_ppb:a.max??"",flagged_count:a.flag,preliminary_count:a.prelim}))).sort((a,b)=>a.site_name.localeCompare(b.site_name)||a.site_code.localeCompare(b.site_code)||a.chemical.localeCompare(b.chemical));const tb=$("resultTable");tb.replaceChildren();const frag=document.createDocumentFragment();for(const r of downloadRows){const tr=document.createElement("tr");for(const v of [r.site_name+" ("+r.site_code+")",r.chemical,r.nd,r.trace,r.quantifiable,r.void,r.no_result,r.detected_pct===""?"—":Number(r.detected_pct).toFixed(1)+"%"]){const td=document.createElement("td");td.textContent=v;tr.append(td)}frag.append(tr);}tb.append(frag);}
function download(){const fields=["year","study","site_code","site_name","chemical","nd","trace","quantifiable","void","no_result","valid","detected","detected_pct","max_quant_ppb","flagged_count","preliminary_count"];const blob=new Blob([PublicDataSecurity.csvFormat(downloadRows,fields)],{type:"text/csv;charset=utf-8"});const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="PAMR-summary-"+state.year+"-"+state.study+".csv";a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);}
async function init(){try{[meta,expansion,geo,published]=await Promise.all([d3.json("data/air-monitoring/metadata.json"),d3.json("data/air-monitoring/expansion.json"),d3.json("data/pesticides/ca-counties-2024.geojson"),d3.json("data/air-monitoring/published-2025.json")]);const contents=await Promise.all(meta.files.map(f=>d3.json("data/air-monitoring/"+f)));rows=contents.flatMap((groups,i)=>groups.map(d=>({year:meta.years[i],month:d[0],site:meta.sites[d[1]],chemical:meta.chemicals[d[2]],preliminary:!!d[3],flagged:!!d[4],nd:d[5],trace:d[6],q:d[7],v:d[8],nr:d[9],max:d[10]})));
opts("study",[["257","Air Monitoring Network (257)"],["309","Long-term 1,3-D (309)"],["combined","AMN + long-term 1,3-D (257 & 309)"],["all","All PAMR studies"],...Object.entries(studyNames).filter(([k])=>!["257","309","combined"].includes(k)).map(([k,v])=>[k,v+" ("+k+")"])],state.study);
for(const id of ["study","year","site","chemical","quality","detailChem","reset","clearSite","download"])$(id).disabled=false;
$("study").onchange=e=>{state.study=e.target.value;state.site="all";state.chemical="all";recalc()};$("year").onchange=e=>{state.year=Number(e.target.value);recalc()};$("site").onchange=e=>{state.site=e.target.value;recalc()};$("chemical").onchange=e=>{state.chemical=e.target.value;recalc()};$("quality").onchange=e=>{state.quality=e.target.value;recalc()};$("detailChem").onchange=e=>{state.detail=e.target.value;if(state.chemical!=="all"){state.chemical=state.detail;$("chemical").value=state.chemical;recalc();}else renderMonthly()};
$("monthlyMode").onchange=renderMonthly;$("benchmarkMode").onchange=()=>renderBenchmarks(true);$("benchmarkSite").onchange=()=>renderBenchmarks(false);$("trendSite").onchange=renderTrend;$("annualMode").onchange=renderAnnual;$("matrixMode").onchange=renderMatrix;$("reset").onclick=()=>{Object.assign(state,{study:"257",year:2024,site:"all",chemical:"all",quality:"all",detail:"1,3-dichloropropene"});$("study").value=state.study;$("quality").value=state.quality;recalc();};$("clearSite").onclick=()=>{state.site="all";recalc()};$("download").onclick=download;
for(const c of Array.from(new Set(expansion.candidates.map(d=>d.county))).sort())$("candidateCounty").append(new Option(c+" County",c));$("candidateCounty").onchange=renderExpansion;recalc();renderExpansion();renderBenchmarks(true);renderTrend();setupReportNavigation();
}catch(error){console.error("Unable to build public PAMR charts",error);$("error").hidden=false;$("scope").textContent="Unable to load the public data."}}
const weeklyStyles=[
 {name:"Valid results",fill:"#81739f",text:"#fff"},
 {name:"Valid + unavailable",fill:"#bba17e",text:"#26232a"},
 {name:"Void only",fill:"#995a5e",text:"#fff"},
 {name:"Unavailable, no valid",fill:"#9e9a9e",text:"#222"},
 {name:"No recorded result",fill:"#fff",text:"#444"},
 {name:"Outside release coverage",fill:"#eae8e3",text:"#444"}
];
function appendLegend(container,items){
 container.replaceChildren();
 for(const [name,fill] of items){const span=document.createElement("span"),i=document.createElement("i");i.style.background=fill;span.append(i,name);container.append(span);}
}
const fmtDate=d=>d.toLocaleDateString("en-US",{month:"short",day:"numeric",timeZone:"UTC"});
function yearWeeks(year){const start=Date.UTC(year,0,1),end=Date.UTC(year+1,0,1),D=86400000;return Array.from({length:Math.ceil((end-start)/D/7)},(_,i)=>({week:i+1,start:new Date(start+i*7*D),end:new Date(Math.min(end-D,start+(i*7+6)*D))}));}
async function renderWeekly(){
 const request=++weeklyRequest,year=state.year,svg=d3.select("#weekly");$("weeklyRead").textContent="Loading weekly result records…";
 const src=meta.weeklyFiles?.[meta.years.indexOf(year)];if(!src){svg.selectAll("*").remove();$("weeklyRead").textContent="Weekly data unavailable for this edition.";return;}
 try{
  if(!weeklyCache.has(year))weeklyCache.set(year,d3.json("data/air-monitoring/"+src));
  const records=await weeklyCache.get(year);if(request!==weeklyRequest)return;
  const weeks=yearWeeks(year),coverage=isPartialYear(year)?releaseEnd():new Date(Date.UTC(year,11,31));
  const sites=Array.from(new Set(rows.filter(r=>r.year===year&&studyMatches(r.site.study)&&(state.site==="all"||r.site.code===state.site)).map(r=>r.site.code))).map(c=>meta.sites.find(s=>s.code===c)).sort((a,b)=>a.name.localeCompare(b.name)||a.code.localeCompare(b.code));
  const allowed=new Set(sites.map(s=>s.code)),byCell=new Map();
  for(const r of records){const site=meta.sites[r[1]],chemical=meta.chemicals[r[2]];if(!allowed.has(site.code)||(state.chemical!=="all"&&state.chemical!==chemical)||(state.quality==="clean"&&r[4]))continue;const key=site.code+"|"+r[0],a=byCell.get(key)||[0,0,0];a[0]+=r[5]+r[6]+r[7];a[1]+=r[8];a[2]+=r[9];byCell.set(key,a);}
  const W=1220,H=Math.max(140,82+sites.length*29),m={l:190,r:15,t:65,b:10};svg.selectAll("*").remove();svg.attr("viewBox","0 0 "+W+" "+H);
  const x=d3.scaleBand().domain(weeks.map(w=>w.week)).range([m.l,W-m.r]).padding(.11),y=d3.scaleBand().domain(sites.map(s=>s.code)).range([m.t,H-m.b]).padding(.15);
  svg.append("text").attr("x",m.l).attr("y",23).attr("class","axisLabel").text("Seven-day collection intervals • "+year);
  const xlabels=weeks.filter(w=>w.week===1||w.start.getUTCMonth()!==weeks[w.week-2]?.start.getUTCMonth());
  for(const w of xlabels){svg.append("text").attr("x",x(w.week)).attr("y",45).attr("class","axisLabel").text(w.start.toLocaleDateString("en-US",{month:"short",timeZone:"UTC"}));}
  const table=$("weeklyTable");table.replaceChildren();const frag=document.createDocumentFragment();
  let grand=[0,0,0],statusCounts=Array(6).fill(0);
  for(const site of sites){
   svg.append("text").attr("x",m.l-8).attr("y",y(site.code)+y.bandwidth()/2+4).attr("text-anchor","end").style("font-size","12px").text(site.name+" · "+site.code);
   for(const w of weeks){const a=byCell.get(site.code+"|"+w.week)||[0,0,0];const category=w.start>coverage?5:a[0]?(a[1]+a[2]?1:0):a[1]&&!a[2]?2:a[1]+a[2]?3:4;const sty=weeklyStyles[category];statusCounts[category]++;for(let i=0;i<3;i++)grand[i]+=a[i];
    const interval=fmtDate(w.start)+" – "+fmtDate(w.end),partial=w.start<=coverage&&w.end>coverage?" (partial release interval)":"";
    const label=site.name+" ("+site.code+") · "+interval+" · "+sty.name+partial+" · "+fmt(a[0])+" valid, "+fmt(a[1])+" void, "+fmt(a[2])+" NR";
    const mark=svg.append("rect").attr("x",x(w.week)).attr("y",y(site.code)).attr("width",x.bandwidth()).attr("height",y.bandwidth()).attr("rx",3).attr("fill",sty.fill).attr("stroke",category===5?"#ddd8cd":"#a4a1a1").attr("stroke-width",.65);
    if(category===5)mark.attr("stroke-dasharray","2,2");makeMark(mark,label,"weeklyRead");
    if(category===1||category===2||category===3)svg.append("text").attr("x",x(w.week)+x.bandwidth()/2).attr("y",y(site.code)+y.bandwidth()/2+3.5).attr("text-anchor","middle").style("font-size","10px").style("fill",sty.text).attr("pointer-events","none").text(category===1?"±":category===2?"V":"!");
    const tr=document.createElement("tr");for(const v of [site.name+" · "+site.code,interval,fmt(a[0]),fmt(a[1]),fmt(a[2]),sty.name+partial]){const td=document.createElement("td");td.textContent=v;tr.append(td);}frag.append(tr);
   }
  }
  table.append(frag);appendLegend($("weeklyLegend"),weeklyStyles.map(s=>[s.name,s.fill]));
  $("weeklyRead").textContent=sites.length+" site codes · "+year+" · "+fmt(grand[0])+" valid, "+fmt(grand[1])+" void and "+fmt(grand[2])+" NR result records. Focus a cell for counts and dates.";
  if(!sites.length)empty(svg,"No site records for this selection",W,H);
 }catch(error){if(request!==weeklyRequest)return;weeklyCache.delete(year);svg.selectAll("*").remove();$("weeklyRead").textContent="Weekly data could not be loaded; other charts remain available.";console.error("Weekly public aggregation unavailable",error);}
}
const reportSites=["Oxnard","Santa Maria","Shafter","Watsonville","Delhi","Parlier"];
const reportLabels={acute:"Acute concentration",subchronic:"Subchronic concentration",chronic:"Chronic concentration",cancer:"AMN lifetime cancer-risk estimate",lifetime:"Delhi & Parlier lifetime concentration"};
const benchColors=[["0–25%","#e8e5f0"],[">25–50%","#c9c2db"],[">50–75%","#9585b1"],[">75–<100%","#57456d"],["100%","#9c5a36"],[">100%","#8d3b3b"],["ND / Trace (reported category)","#fff"],["Unavailable","#e7e5e1"],["— Not in published table","#f1ede8"]];
function benchmarkBin(v){if(!v)return "not-monitored";if(v.status==="NA")return "missing";if(v.status!=="numeric")return "none";const p=Number(v.percent.replace("<",""));return p>100?"over":p===100?"at":p>75?"near":p>50?"high":p>25?"mid":"low";}
function renderBenchmarks(resetSite=false){
 const mode=$("benchmarkMode").value,data=published.benchmarks[mode],allSites=reportSites.filter(site=>data.some(d=>d.site===site));
 const prev=resetSite?"all":$("benchmarkSite").value;opts("benchmarkSite",[["all","All stations"],...allSites.map(s=>[s,s])],prev);
 const sites=$("benchmarkSite").value==="all"?allSites:[$("benchmarkSite").value],chems=Array.from(new Set(data.map(d=>d.chemical))).sort((a,b)=>a.localeCompare(b)),byCell=new Map(data.map(d=>[d.chemical+"|"+d.site,d]));
 const table=$("benchmarkTable"),thead=table.tHead,tbody=table.tBodies[0];thead.replaceChildren();tbody.replaceChildren();const head=document.createElement("tr");for(const t of ["Chemical",...sites]){const th=document.createElement("th");th.scope="col";th.textContent=t;head.append(th);}thead.append(head);
 for(const chem of chems){const tr=document.createElement("tr"),th=document.createElement("th");th.scope="row";th.textContent=chem;tr.append(th);
  for(const site of sites){const v=byCell.get(chem+"|"+site),td=document.createElement("td"),button=document.createElement("button");button.type="button";button.className="benchmark-cell";button.dataset.bin=benchmarkBin(v);
   let value,sub;if(!v){value="—";sub="Not in table";}else if(v.status==="numeric"){value=v.percent+"%";sub=v.ppb+" ppb";}else{value=v.status==="NA"?"N/A":v.status;sub=v.status==="NA"?"Not assessed":"As reported";}
   const small=document.createElement("small");small.textContent=sub;button.append(value,small);const label=site+" · "+chem+" · "+reportLabels[mode]+" · "+value+" · "+sub+(mode==="cancer"?" cumulative average concentration; percent of 1 in 100,000 cancer-risk target":"");button.title=label;button.setAttribute("aria-label",label);
   for(const ev of ["mouseenter","focus","click"])button.addEventListener(ev,()=>$("benchmarkRead").textContent=label);td.append(button);tr.append(td);
  }tbody.append(tr);
 }
 appendLegend($("benchmarkLegend"),benchColors);
 const notes={acute:"AMN Table 3 and long-term monitoring Tables 2–3. Highest measured 24-hour results compared with applicable acute references; for 1,3-D the 72-hour target is compared using 24-hour samples.",subchronic:"AMN Table 4 uses maximum 4–13-week rolling averages; long-term 1,3-D uses a 90-day comparison. Published percentages relate to the applicable chemical-specific reference.",chronic:"AMN Table 5 and long-term monitoring Tables 2–3. Full-year 2025 results for 1,3-D and methyl bromide are unavailable following the recall; N/A is not zero.",cancer:"AMN Tables 6–8: historical cumulative-average concentrations and estimated cancer risks compared with the 1-in-100,000 risk target. These estimates are distinct from the long-term monitoring concentration target; shorter monitoring histories are illustrative.",lifetime:"Long-term monitoring Tables 2–3: cumulative averages through October 6, 2025 compared with the 0.56 ppb lifetime concentration target, not 2025-only averages or direct measurements over 70 years."};
 $("benchmarkScope").textContent="2025 final report · "+reportLabels[mode]+" · "+sites.length+" published station"+(sites.length===1?"":"s")+" · percentages as printed";
 $("benchmarkRead").textContent="Focus a cell for concentration, percentage, or original source classification. The 100% reference is not a diagnosis.";
 $("benchmarkNote").textContent=notes[mode];
}
function renderTrend(){
 const site=$("trendSite").value,series=published.trend.filter(d=>d.site===site),svg=d3.select("#trendChart"),W=1100,H=500,m={l:90,r:30},x=d3.scaleBand().domain(series.map(d=>d.year)).range([m.l,W-m.r]).padding(.27);svg.selectAll("*").remove();
 const cx=d=>x(d.year)+x.bandwidth()/2;
 function axis(y,bottom,ticks){svg.append("g").attr("class","grid").attr("transform","translate("+m.l+",0)").call(d3.axisLeft(y).ticks(ticks).tickSize(-(W-m.l-m.r)).tickFormat(""));svg.append("g").attr("class","axis").attr("transform","translate("+m.l+",0)").call(d3.axisLeft(y).ticks(ticks));svg.append("line").attr("x1",m.l).attr("x2",W-m.r).attr("y1",bottom).attr("y2",bottom).attr("stroke","#b8b1b1");}
 const annualTarget=published.targets.annual,lifetimeTarget=published.targets.lifetime;
 const y1=d3.scaleLinear().domain([0,Math.max(annualTarget,d3.max(series,d=>d.annual)||0)*1.15]).nice(4).range([203,40]);
 const y2=d3.scaleLinear().domain([0,Math.max(lifetimeTarget,d3.max(series,d=>d.longterm)||0)*1.25]).nice(4).range([448,282]);
 axis(y1,203,4);axis(y2,448,4);
 svg.append("text").attr("x",m.l).attr("y",18).attr("class","axisLabel").text("Annual mean (ppb)");svg.append("text").attr("x",m.l).attr("y",260).attr("class","axisLabel").text("Running average (ppb)");
 const ref=(y,t,label)=>{svg.append("line").attr("x1",m.l).attr("x2",W-m.r).attr("y1",y(t)).attr("y2",y(t)).attr("stroke","#965c57").attr("stroke-width",1.8).attr("stroke-dasharray","6,4");svg.append("text").attr("x",W-m.r-3).attr("y",y(t)-5).attr("text-anchor","end").style("font-size","11px").style("fill","#784744").text(label);};
 ref(y1,annualTarget,"Chronic SL: 2 ppb");ref(y2,lifetimeTarget,"Lifetime RT: 0.56 ppb");
 const regulationX=x(2024)-8;for(const [t,b] of [[40,203],[282,448]])svg.append("line").attr("x1",regulationX).attr("x2",regulationX).attr("y1",t).attr("y2",b).attr("stroke","#51766d").attr("stroke-dasharray","3,4");
 svg.append("text").attr("x",regulationX+4).attr("y",32).style("font-size","11px").style("fill","#365c55").text("2024 residential rule");
 for(const d of series){if(d.annual!==null){const mark=svg.append("rect").attr("x",x(d.year)).attr("width",x.bandwidth()).attr("y",y1(d.annual)).attr("height",y1(0)-y1(d.annual)).attr("rx",3).attr("fill","#a69ac3");makeMark(mark,site+" "+d.year+" · annual mean "+d.annual.toFixed(2)+" ppb","trendRead");svg.append("text").attr("x",cx(d)).attr("y",y1(d.annual)-6).attr("text-anchor","middle").style("font-size","11px").text(d.annual.toFixed(2));}else{const mark=svg.append("text").attr("x",cx(d)).attr("y",y1(0)-10).attr("text-anchor","middle").style("fill","#706968").text("N/A");makeMark(mark,site+" "+d.year+" · annual mean not available due to recall","trendRead");}}
 svg.append("path").datum(series).attr("d",d3.line().x(cx).y(d=>y2(d.longterm))).attr("fill","none").attr("stroke","#625688").attr("stroke-width",3);
 for(const d of series){const mark=svg.append("circle").attr("cx",cx(d)).attr("cy",y2(d.longterm)).attr("r",5.5).attr("fill","#625688").attr("stroke","white").attr("stroke-width",1.5);makeMark(mark,site+" "+d.year+" · long-term average "+d.longterm.toFixed(2)+" ppb"+(d.year===2025?" · through October 6":""),"trendRead");svg.append("text").attr("x",cx(d)).attr("y",y2(d.longterm)-10).attr("text-anchor","middle").style("font-size","11px").text(d.longterm.toFixed(2));}
 svg.append("g").attr("class","axis").attr("transform","translate(0,448)").call(d3.axisBottom(x).tickFormat(y=>y===2025?"2025*":y));const last=series.at(-1),peak=d3.greatest(series,d=>d.longterm);
 const summary=$("trendSummary");summary.replaceChildren();for(const [lab,val] of [["2025 long-term",last.longterm.toFixed(2)+" ppb"],["Lifetime reference",lifetimeTarget.toFixed(2)+" ppb"],["Peak running average",peak.longterm.toFixed(2)+" ppb · "+peak.year],["2025 annual","Not available"]]){const div=document.createElement("div"),strong=document.createElement("strong"),span=document.createElement("span");strong.textContent=val;span.textContent=lab;div.append(strong,span);summary.append(div);}
 const table=$("trendTable");table.replaceChildren();for(const d of series){const tr=document.createElement("tr");for(const v of [d.year+(d.year===2025?"*":""),d.annual===null?"N/A":d.annual.toFixed(2),d.longterm.toFixed(2)]){const td=document.createElement("td");td.textContent=v;tr.append(td);}table.append(tr);}
 $("trendRead").textContent=site+" · annual means and running averages from the published tables. *2025 running average through October 6; no annual value.";
 $("trendNote").textContent=(site==="Parlier"?"The high October 2018 measurement (140.23 ppb) strongly influences the long-term running average. Later, generally lower measurements have reduced it overall from 2.15 ppb in 2018 to 0.95 ppb in 2025; it remains above the lifetime reference. ":"Delhi's 2025 running average was 0.29 ppb, below the lifetime reference. ")+"The annual average for 2025 was not assessable due to recalled data. The 2024 regulatory marker identifies timing, not proof that the rules caused the trend. The occupational regulations took effect in January 2026, outside this series.";
}
function setupReportNavigation(){const nav=document.querySelector(".air-section-nav"),header=document.querySelector("header");const size=()=>{document.documentElement.style.setProperty("--air-header-height",header.getBoundingClientRect().height+"px");document.documentElement.style.setProperty("--air-section-height",nav.getBoundingClientRect().height+"px");};size();if("ResizeObserver" in window){const resize=new ResizeObserver(size);resize.observe(header);resize.observe(nav);}const links=Array.from(document.querySelectorAll(".air-section-nav a"));for(const link of links)link.addEventListener("click",()=>{for(const x of links)x.removeAttribute("aria-current");link.setAttribute("aria-current","location");});if("IntersectionObserver" in window){const observer=new IntersectionObserver(entries=>{const visible=entries.filter(e=>e.isIntersecting).sort((a,b)=>a.boundingClientRect.top-b.boundingClientRect.top);if(!visible.length)return;for(const link of links){if(link.hash==="#"+visible[0].target.id)link.setAttribute("aria-current","location");else link.removeAttribute("aria-current");}},{rootMargin:"-15% 0px -55% 0px"});for(const link of links){const section=document.querySelector(link.hash);if(section)observer.observe(section);}}}

init();
})();
