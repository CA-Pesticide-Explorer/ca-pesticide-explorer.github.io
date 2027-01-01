"use strict";
(async function(){
const el=id=>document.getElementById(id);
const months="Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" "),years=[2024,2025,2026],colors={2024:"#bc9279",2025:"#8c4e35",2026:"#45697a"};
const fmt=new Intl.NumberFormat("en-US",{maximumFractionDigits:2}),compact=x=>d3.format(".3~s")(x).replace("G","B");
const defs={pounds_ai:{label:"Pounds active ingredient",unit:"lb AI"},adjusted_pounds:{label:"Adjusted total pounds",unit:"ATP"},records:{label:"Reported records",unit:"records"},treated_acres:{label:"Cumulative treated acres",unit:"acres"}};
const ids=["year","period","month","region","county","crop","ffm","metric"];
const state=Object.fromEntries(ids.map(id=>[id,el(id).value]));
const total=(rows,key)=>key==="treated_acres"&&!rows.some(d=>d.acre_records>0)?null:d3.sum(rows,d=>d[key]);
const display=(v,key)=>v===null?"Unavailable":fmt.format(v)+" "+defs[key].unit;
let url=null;
function clickMarks(s,label,select){s.attr("tabindex",0).attr("role","button").attr("aria-label",label).on("click",(_,d)=>select(d)).on("keydown",(e,d)=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();select(d)}});}
function readout(s,fn){s.on("pointerenter",(_,d)=>fn(d)).on("focus",(_,d)=>fn(d))}
function choose(key,value){state[key]=state[key]===String(value)?"all":String(value);el(key).value=state[key];render();}
let data,geo,project,path;
let historical=[];
function option(id,values,label=String){const select=el(id),old=select.value;for(const x of values)select.add(new Option(label(x),x));select.value=old;}
function subset(){return data.filter(d=>(state.year==="all"||d.year===+state.year)&&(state.period==="all"||d.month<=9)&&(state.month==="all"||d.month===+state.month)&&["region","county","crop","ffm"].every(k=>state[k]==="all"||state[k]===d[k]));}
function blank(svg,msg){svg.append("text").attr("class","chart-empty").attr("x","50%").attr("y","50%").attr("text-anchor","middle").text(msg)}
function chartUnit(svg,w,h,key){svg.append("text").attr("x",w/2).attr("y",h-7).attr("text-anchor","middle").attr("fill","#59666a").attr("font-size",12).text(defs[key].label+" ("+defs[key].unit+")")}
function trend(rows,key){
 const svg=d3.select("#trend");svg.selectAll("*").remove();
 const activeYears=years.filter(y=>state.year==="all"||+state.year===y);
 const currentYear=state.year==="all"?years.at(-1):+state.year;
 const maxMonth=state.period==="matched"?9:12,shownMonths=state.month==="all"?d3.range(1,maxMonth+1):[+state.month];
 const series=FumigationMonthlyTrend.construct({quarterly:data,history:historical,coverage:{2024:12,2025:12,2026:9},currentYear,months:shownMonths,metric:key,filters:state});
 const barColor="#8c4e35",lineColor="#45697a",diamondColor="#564c64";
 const legend=(label,klass)=>{const s=document.createElement("span"),i=document.createElement("i");i.className=klass;s.append(i,document.createTextNode(label));return s;};
 const available=series.available,coverage=available.length===10?"10 prior years · "+available[0]+"–"+available.at(-1):available.length?available.length+" available year"+(available.length===1?"":"s")+" · "+available[0]+(available.length>1?"–"+available.at(-1):""):"no comparable prior data";
 el("yearKey").replaceChildren(legend(currentYear+(currentYear===2026?" (partial)":"")+" bars","trend-key-current"),legend((currentYear-1)+" dashed"+(series.previous.some(p=>p.value!==null)?"":" (unavailable)"),"trend-key-previous"),legend("Prior maximum · "+coverage,"trend-key-maximum"));
 const yearTotals=el("yearTotals");yearTotals.replaceChildren(...activeYears.map(y=>{const d=document.createElement("div"),rs=rows.filter(r=>r.year===y),allowed=shownMonths.some(m=>m<=(y===2026?9:12)),t=total(rs,key),lab=document.createElement("small"),strong=document.createElement("strong"),sub=document.createElement("small");lab.textContent=y+(y===2026?" · partial":"");strong.textContent=allowed?(t===null?"Unavailable":fmt.format(t)):"Unpublished";strong.style.color=y===currentYear?barColor:y===currentYear-1?lineColor:colors[y];sub.textContent=defs[key].unit+" · "+(state.month!=="all"?months[+state.month-1]:state.period==="matched"?"Jan–Sep":y===2026?"Jan–Sep":"Jan–Dec");d.append(lab,strong,sub);return d;}));
 const m={left:70,right:28,top:20,bottom:48},w=1050-m.left-m.right,h=340-m.top-m.bottom,g=svg.append("g").attr("transform",`translate(${m.left},${m.top})`);
 const x=d3.scalePoint().domain(shownMonths).range([0,w]).padding(.5),flat=[...series.current,...series.previous,...series.maxima].filter(d=>d.value!==null),y=d3.scaleLinear().domain([Math.min(0,d3.min(flat,d=>d.value)??0),Math.max(1,d3.max(flat,d=>d.value)??0)]).nice().range([h,0]);
 g.append("g").attr("class","axis chart-grid").call(d3.axisLeft(y).ticks(5).tickSize(-w).tickFormat(compact));
 g.append("g").attr("class","axis").attr("transform",`translate(0,${h})`).call(d3.axisBottom(x).tickFormat(i=>months[i-1]));
 const barWidth=Math.min(54,x.step()*.53);
 const limitation=d=>d.source==="Annual PUR archive"?(d.undatedRecords?" · "+fmt.format(d.undatedPounds)+" lb unassigned in this year (missing application date)":"")+(d.missingPoundsRecords?" · "+fmt.format(d.missingPoundsRecords)+" dated records without pounds this month":""):"";
 const pointLabel=d=>d.year+" "+months[d.month-1]+": "+display(d.value,key)+" · "+d.source+(d.count?"":" · no matching reported records")+limitation(d);
 const showPoint=d=>el("trendReadout").textContent=pointLabel(d);
 const attach=(marks,role,describe,show)=>{marks.attr("data-series",role);clickMarks(marks,describe,d=>choose("month",d.month));readout(marks,show);marks.append("title").text(describe);};
 const bars=g.selectAll(".trend-bar").data(series.current.filter(d=>d.value!==null)).join("rect").attr("class","trend-bar").attr("x",d=>x(d.month)-barWidth/2).attr("y",d=>Math.min(y(0),y(d.value))-(d.value===0?1:0)).attr("width",barWidth).attr("height",d=>Math.max(1,Math.abs(y(d.value)-y(0)))).attr("rx",2).attr("fill",barColor);
 attach(bars,"current",pointLabel,showPoint);
 const line=d3.line().defined(d=>d.value!==null).x(d=>x(d.month)).y(d=>y(d.value));
 g.append("path").datum(series.previous).attr("d",line).attr("class","trend-prior-line").attr("fill","none").attr("stroke",lineColor).attr("stroke-width",3).attr("stroke-dasharray","7 5").attr("pointer-events","none");
 const prior=g.selectAll(".trend-prior").data(series.previous.filter(d=>d.value!==null)).join("circle").attr("class","trend-dot trend-prior").attr("cx",d=>x(d.month)).attr("cy",d=>y(d.value)).attr("r",5).attr("fill",lineColor);
 attach(prior,"previous",pointLabel,showPoint);
 const maximumLabel=d=>"Highest prior value · "+months[d.month-1]+" "+d.tiedYears.join(", ")+": "+display(d.value,key)+" · "+d.coverageYears+" of 10 prior years available"+(d.tiedYears.length>1?" · tied years":"")+" · "+d.source+limitation(d);
 // Slight horizontal offset preserves both targets if the previous-year point is the maximum.
 const diamonds=g.selectAll(".trend-maximum").data(series.maxima).join("path").attr("class","trend-dot trend-maximum").attr("d",d3.symbol().type(d3.symbolDiamond).size(100)).attr("transform",d=>`translate(${x(d.month)+10},${y(d.value)})`).attr("fill",diamondColor);
 attach(diamonds,"maximum",maximumLabel,d=>el("trendReadout").textContent=maximumLabel(d));
 if(!flat.length)blank(svg,"No comparable reported values");
 chartUnit(svg,1050,340,key);
 const sourceText=series.useArchive&&historical.length?"Historical statewide physical pounds are sums of dated annual PUR records before 2024, with the quarterly workbook used from 2024 onward. Some annual records lack dates or pounds; their use cannot be assigned to a month, so the diamond is the highest available reported monthly amount, not necessarily the true maximum. Annual archive and quarterly snapshots may differ due to revisions.":"Historical comparisons are limited to matching published quarterly data (2024 onward); the annual archives support statewide physical pounds only.";
 el("trendCoverage").textContent="Prior maximum: "+coverage+". "+sourceText+(state.period==="matched"&&state.month==="all"?" Choose All reported months to show October–December historical comparisons.":"")+(currentYear===2026?" October–December 2026 are unpublished.":"");
 el("trendReadout").textContent=defs[key].label+". Hover or focus a bar, point or diamond for the year and amount; select to filter the month.";
}
function ranking(rows,key,dimension,svgId,readId){
 const svg=d3.select("#"+svgId);svg.selectAll("*").remove();const label=s=>dimension==="ffm"?(s==="Unknown"?"Unknown code":"FFM "+s):s;
 const list=d3.rollups(rows,v=>total(v,key),d=>d[dimension]).filter(x=>x[1]!==null).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).slice(0,10).map(([name,value])=>({name,value}));
 if(!list.length){blank(svg,"No matching values");el(readId).textContent="No reported values for this selection.";return;}
 const m={left:dimension==="crop"?168:118,right:88,top:15,bottom:46},w=555-m.left-m.right,h=420-m.top-m.bottom,g=svg.append("g").attr("transform",`translate(${m.left},${m.top})`);
 const x=d3.scaleLinear().domain([0,d3.max(list,d=>d.value)||1]).nice().range([0,w]),y=d3.scaleBand().domain(list.map(d=>d.name)).range([0,h]).padding(.24);
 g.append("g").attr("class","axis chart-grid").attr("transform",`translate(0,${h})`).call(d3.axisBottom(x).ticks(4).tickSize(-h).tickFormat(compact));
 const bars=g.selectAll("rect").data(list).join("rect").attr("class","mark").attr("x",0).attr("y",d=>y(d.name)).attr("width",d=>Math.max(1,x(d.value))).attr("height",y.bandwidth()).attr("rx",3).attr("fill",dimension==="ffm"?"#45697a":"#8c4e35");
 clickMarks(bars,d=>label(d.name)+": "+display(d.value,key),d=>choose(dimension,d.name));readout(bars,d=>el(readId).textContent=label(d.name)+": "+display(d.value,key));
 g.selectAll(".name").data(list).join("text").attr("class","bar-label").attr("text-anchor","end").attr("x",-8).attr("y",d=>y(d.name)+y.bandwidth()/2).attr("dy",".35em").text(d=>{const t=label(d.name);return t.length>24?t.slice(0,22)+"…":t}).append("title").text(d=>label(d.name));
 g.selectAll(".val").data(list).join("text").attr("class","bar-label").attr("x",d=>x(d.value)+5).attr("y",d=>y(d.name)+y.bandwidth()/2).attr("dy",".35em").text(d=>compact(d.value));
 chartUnit(svg,555,420,key);el(readId).textContent="Select a bar to filter "+dimension+"; "+defs[key].label+".";
}
function map(rows,key){
 const svg=d3.select("#map");svg.selectAll("*").remove();const vals=new Map(d3.rollups(rows,v=>total(v,key),d=>d.county)),max=d3.max(vals.values())||1,col=d3.scaleSqrt().domain([0,max]).range(["#f1e5dc","#8c4e35"]);
 el("mapMax").textContent=vals.size?display(d3.max(vals.values())??null,key):"No values";
 const d=geo.features.map(f=>({f,name:f.properties.county,value:vals.get(f.properties.county)??null}));
 const s=svg.selectAll("path").data(d).join("path").attr("d",p=>path(p.f)).attr("class","county").attr("fill",p=>p.value===null?"#d4d2c7":col(p.value)).classed("active",p=>state.county===p.name);
 clickMarks(s,p=>p.name+" County: "+(p.value===null?"No reported value":display(p.value,key)),p=>{if(data.some(d=>d.county===p.name))choose("county",p.name)});readout(s,p=>el("countyReadout").textContent=p.name+" County: "+(p.value===null?"No reported value":display(p.value,key)));
 svg.append("text").attr("class","map-sea").attr("x",18).attr("y",445).attr("transform","rotate(-40 18 445)").text("PACIFIC OCEAN");
 svg.append("text").attr("x",475).attr("y",30).attr("font-size",14).attr("fill","#59666a").text("N");
 svg.append("path").attr("d","M480 42 l-7 17 7 -4 7 4Z").attr("fill","#59666a");
}
function render(){
 const rows=subset(),key=state.metric;
 const periodText=state.month!=="all"?months[+state.month-1]:state.period==="matched"?"January–September":"all reported months (2026 ends September)";
 const unpublished=state.year==="2026"&&+state.month>9;
 el("scope").textContent=(state.year==="all"?"2024–2026":state.year)+" · "+periodText+" · "+fmt.format(d3.sum(rows,d=>d.records))+" matching records"+(unpublished?" · month is unpublished, not zero":"");
 el("month").querySelectorAll("option").forEach(o=>{o.disabled=o.value!=="all"&&state.period==="matched"&&+o.value>9});
 const value=(id,k)=>{const v=total(rows,k);el(id).textContent=unpublished?"Unpublished":v===null?"Unavailable":fmt.format(v)};
 value("pounds","pounds_ai");value("atp","adjusted_pounds");value("records","records");value("acres","treated_acres");
 const missing=d3.sum(rows,d=>d.records-d.acre_records);el("acreNote").textContent=unpublished?"October–December 2026 unavailable":"Cumulative; "+(missing?fmt.format(missing)+" records excluded (unit/missing)":"not unique land area");
 trend(rows,key);ranking(rows,key,"county","counties","countyReadout");map(rows,key);ranking(rows,key,"crop","crops","cropReadout");ranking(rows,key,"ffm","methodsChart","methodReadout");
 const tb=d3.select("#table");tb.selectAll("*").remove();const tr=tb.selectAll("tr").data(rows).join("tr");
 [d=>d.year,d=>months[d.month-1],d=>d.county,d=>d.region,d=>d.crop,d=>d.ffm,d=>fmt.format(d.records),d=>fmt.format(d.pounds_ai),d=>fmt.format(d.adjusted_pounds),d=>d.treated_acres===null?"Unavailable":fmt.format(d.treated_acres)].forEach(fn=>tr.append("td").text(fn));
 if(url)URL.revokeObjectURL(url);
 url=URL.createObjectURL(new Blob([PublicDataSecurity.csvFormat(rows,["year","month","county","region","crop","ffm","records","pounds_ai","adjusted_pounds","treated_acres","acre_records"])],{type:"text/csv;charset=utf-8"}));
 el("download").href=url;el("download").download="california-13d-filtered.csv";
}
try{
 [data,geo]=await Promise.all([PublicDataSecurity.csv("data/fumigation/quarterly-use-2024-2026q3.csv",d=>({...d,year:+d.year,month:+d.month,records:+d.records,pounds_ai:+d.pounds_ai,adjusted_pounds:+d.adjusted_pounds,treated_acres:d.treated_acres===""?null:+d.treated_acres,acre_records:+d.acre_records})),d3.json("data/pesticides/ca-counties-2024.geojson")]);
 if(data.length!==1119||d3.sum(data,d=>d.records)!==8775||geo.features.length!==58||data.some(d=>!years.includes(d.year)||d.month<1||d.month>12||d.year===2026&&d.month>9||!geo.features.some(f=>f.properties.county===d.county)))throw Error("Unexpected source snapshot");
 try{
  historical=await PublicDataSecurity.csv("data/fumigation/historical-statewide-monthly.csv",d=>({year:+d.year,month:+d.month,pounds_ai:d.pounds_ai===""?null:+d.pounds_ai,valid_pounds_records:+d.valid_pounds_records,missing_pounds_records:+d.missing_pounds_records,undated_pounds_ai:+d.undated_pounds_ai,undated_records:+d.undated_records}));
  if(historical.length!==120||new Set(historical.map(d=>d.year+"-"+d.month)).size!==historical.length||historical.some(d=>d.year<2014||d.year>2023||d.month<1||d.month>12||(d.pounds_ai!==null&&!Number.isFinite(d.pounds_ai))||![d.valid_pounds_records,d.missing_pounds_records,d.undated_records].every(n=>Number.isSafeInteger(n)&&n>=0)||!Number.isFinite(d.undated_pounds_ai)))throw Error("Unexpected historic archive aggregate");
 }catch(error){historical=[];console.warn("Annual PUR history unavailable; quarterly comparison retained.",error);}
 geo.features.forEach(f=>{if(d3.geoArea(f)>2*Math.PI){const polys=f.geometry.type==="Polygon"?[f.geometry.coordinates]:f.geometry.coordinates;polys.forEach(poly=>poly.forEach(ring=>ring.reverse()))}});
 project=d3.geoConicConformal().parallels([34,40.5]).rotate([120,0]).center([0,37.25]).fitExtent([[48,15],[486,551]],geo);path=d3.geoPath(project);
 option("month",d3.range(1,13),m=>months[m-1]);for(const k of ["region","county","crop","ffm"])option(k,[...new Set(data.map(d=>d[k]))].sort(),s=>k==="ffm"&&s!=="Unknown"?"FFM "+s:s);
 ids.forEach(id=>el(id).addEventListener("change",()=>{state[id]=el(id).value;if(id==="period"&&state.period==="matched"&&+state.month>9){state.month="all";el("month").value="all"}render()}));
 el("reset").addEventListener("click",()=>{ids.forEach(id=>{state[id]=el(id).options[0].value;el(id).value=state[id]});render()});
 render();
}catch(err){console.error("1,3-D data:",err);el("error").hidden=false}
})();
