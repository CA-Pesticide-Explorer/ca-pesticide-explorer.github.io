"use strict";
(() => {
 const $=id=>document.getElementById(id);
 if(!$("pur-crops")) return;
 const fmt=new Intl.NumberFormat("en-US",{maximumFractionDigits:2}), fmtDetail=new Intl.NumberFormat("en-US",{maximumFractionDigits:8});
 const numeric=v=>typeof v==="number"&&Number.isFinite(v)&&v>=0;
 const show=v=>numeric(v)?fmt.format(v):"—", exact=v=>numeric(v)?fmtDetail.format(v):"—";
 const short=(s,n)=>s.length>n?s.slice(0,n-1)+"…":s;
 const compact=v=>d3.format(".3~s")(v).replace("G","B");
 const inputIds=["cropSearch","cropSite","cropYear","cropMetric","cropReset"];
 const metricIndex=()=>$("cropMetric").value==="acres"?2:1;
 const unit=()=>metricIndex()===2?"cumulative acres":"lb";
 let meta,site,profile,seq=0;
 const cache=new Map();
 const directory="data/pesticides/crops/";
 function opt(select,value,label){const n=document.createElement("option");n.value=value;n.textContent=label;select.append(n);}
 function setSites(query="",selected="ALMOND"){
  const list=meta.sites.filter(r=>r.name.toLowerCase().includes(query.trim().toLowerCase()));
  $("cropSite").replaceChildren();
  for(const r of list)opt($("cropSite"),r.name,r.name==="NONE"?"NONE (no site name supplied)":r.name);
  if(list.some(r=>r.name===selected))$("cropSite").value=selected;
  $("cropSite").disabled=!list.length;
  return list.length;
 }
 async function getShard(i){
  if(!cache.has(i))cache.set(i,fetch(directory+"shard-"+String(i).padStart(2,"0")+".json").then(r=>{if(!r.ok)throw Error("Crop data unavailable");return r.json();}).catch(e=>{cache.delete(i);throw e;}));
  return cache.get(i);
 }
 function checkProfile(p){
  if(!p||!Array.isArray(p.ingredients)||!p.years||!p.totals)throw Error("Invalid site profile");
  for(const [year,rows] of Object.entries(p.years)){
   if(!meta.years.includes(+year)||!Array.isArray(rows))throw Error("Invalid profile year");
   for(const r of rows)if(!Array.isArray(r)||!Number.isInteger(r[0])||r[0]<0||r[0]>=p.ingredients.length||![r[1],r[2]].every(v=>v===null||numeric(v)))throw Error("Invalid reported value");
  }
  return p;
 }
 async function load(){
  const token=++seq, selected=$("cropSite").value, row=meta.sites.find(r=>r.name===selected);
  profile=null;
  $("cropTrendIngredient").disabled=true;
  if(!row){$("cropStatus").textContent="No matching crop or site. Try a different search.";clear();return;}
  $("cropStatus").textContent="Loading "+selected+"…";clear();
  try{
   const shard=await getShard(row.shard);
   if(token!==seq)return;
   site=selected;profile=checkProfile(shard[site]);
   $("cropTrendIngredient").replaceChildren();opt($("cropTrendIngredient"),"all","All reported ingredients/groups");
   for(const [i,name] of profile.ingredients.entries())opt($("cropTrendIngredient"),String(i),name);
   $("cropTrendIngredient").disabled=false;
   render();
  }catch(e){if(token===seq){$("cropStatus").textContent="Site data could not be loaded. See DPR source below.";clear();console.error(e);}}
 }
 function clear(){
  for(const id of ["cropPounds","cropAcres","cropIngredientCount"])$(id).textContent="—";
  for(const id of ["cropRankChart","cropTrendChart"])d3.select("#"+id).selectAll("*").remove();
  d3.select("#cropTable tbody").selectAll("*").remove();
  $("cropRankReadout").textContent="No selection data shown.";
  $("cropTrendReadout").textContent="No selection data shown.";
 }
 function yearRows(){
  const rows=profile.years[$("cropYear").value]||[];
  return rows.map(r=>({id:r[0],name:profile.ingredients[r[0]],pounds:r[1],acres:r[2],missingPounds:r[3],missingAcres:r[4]}));
 }
 function measure(d){return metricIndex()===2?d.acres:d.pounds;}
 function missing(d){return metricIndex()===2?d.missingAcres:d.missingPounds;}
 function describe(d){return d.name+" · "+$("cropYear").value+": "+exact(measure(d))+" "+unit()+(missing(d)?" · "+missing(d)+" relevant source amount(s) missing":"");}
 function render(){
  if(!profile)return;
  const year=$("cropYear").value, rows=yearRows(),total=profile.totals[year];
  $("cropStatus").textContent=site+" · "+year+" · statewide annual report"+(total?(total[2]||total[3]?" · Some source amounts missing":""):" · No rows for this site name in this edition");
  $("cropPounds").textContent=show(total?.[0]);$("cropAcres").textContent=show(profile.commodityAcres?.[year]);$("cropIngredientCount").textContent=total?fmt.format(rows.length):"—";
  const ranked=rows.filter(r=>numeric(measure(r))&&measure(r)>0).sort((a,b)=>measure(b)-measure(a)||a.name.localeCompare(b.name)).slice(0,12);
  const svg=d3.select("#cropRankChart");svg.selectAll("*").remove();
  if(!ranked.length){
   svg.append("text").attr("x",22).attr("y",40).text("No positive numeric values for this selection.");
   $("cropRankReadout").textContent="No numeric positive values reported; a missing amount is not a zero.";
  }else{
   const x=d3.scaleLinear().domain([0,d3.max(ranked,measure)*1.08]).nice().range([245,589]);
   const y=d3.scaleBand().domain(ranked.map(d=>d.id)).range([8,372]).padding(.22);
   svg.append("g").attr("transform","translate(0,385)").call(d3.axisBottom(x).ticks(4).tickFormat(compact).tickSizeOuter(0));
   const g=svg.selectAll("g.crop-mark").data(ranked).join("g");
   g.append("text").attr("x",235).attr("text-anchor","end").attr("y",d=>y(d.id)+y.bandwidth()/2+4).text(d=>short(d.name,32)).append("title").text(d=>d.name);
   const update=d=>{$("cropRankReadout").textContent=describe(d);};
   const select=d=>{$("cropTrendIngredient").value=String(d.id);update(d);renderTrend();};
   g.append("rect").attr("x",x(0)).attr("y",d=>y(d.id)).attr("width",d=>Math.max(1,x(measure(d))-x(0))).attr("height",y.bandwidth()).attr("rx",3).attr("fill","#4e9387").attr("tabindex",0).attr("role","button").attr("aria-label",d=>describe(d)+"; show annual trend").on("pointerenter",(_,d)=>update(d)).on("focus",(_,d)=>update(d)).on("click",(_,d)=>select(d)).on("keydown",(e,d)=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();select(d);}}).append("title").text(describe);
   g.append("text").attr("class","crop-value").attr("x",d=>x(measure(d))+5).attr("y",d=>y(d.id)+y.bandwidth()/2+4).text(d=>compact(measure(d)));
   svg.append("text").attr("x",420).attr("text-anchor","middle").attr("y",417).text(unit());
   $("cropRankReadout").textContent="Select an ingredient to view its annual trend. Values are known reported amounts.";
  }
  const tbody=d3.select("#cropTable tbody");tbody.selectAll("*").remove();
  const tr=tbody.selectAll("tr").data(rows.sort((a,b)=>(measure(b)??-1)-(measure(a)??-1)||a.name.localeCompare(b.name))).join("tr");
  tr.append("th").attr("scope","row").text(d=>d.name);tr.append("td").text(d=>exact(d.pounds));tr.append("td").text(d=>exact(d.acres));tr.append("td").text(d=>d.missingPounds+" / "+d.missingAcres);
  renderTrend();
 }
 function renderTrend(){
  if(!profile)return;
  const ai=$("cropTrendIngredient").value,idx=metricIndex(),name=ai==="all"?"All reported ingredients/groups":profile.ingredients[+ai];
  const annual=meta.years.map(year=>{
   const i=ai==="all"?profile.totals[year]:profile.years[year]?.find(r=>r[0]===+ai);
   return {year,value:ai==="all"&&idx===2?(profile.commodityAcres?.[year]??null):(i?.[ai==="all"?idx-1:idx]??null),missing:ai==="all"&&idx===2?0:(i?.[(ai==="all"?idx-1:idx)+2]??0)};
  });
  $("cropTrendCaption").textContent=name+" · "+unit()+" · annual public editions"+(ai==="all"&&idx===2?" (published top-100 site acreage)":"");
  const svg=d3.select("#cropTrendChart");svg.selectAll("*").remove();
  if(!annual.some(r=>numeric(r.value))){svg.append("text").attr("x",22).attr("y",40).text("No numeric values for this measure.");$("cropTrendReadout").textContent="No numeric amount reported in the available years.";return;}
  const x=d3.scalePoint().domain(annual.map(d=>d.year)).range([66,528]);
  const y=d3.scaleLinear().domain([0,d3.max(annual,d=>numeric(d.value)?d.value:0)*1.1||1]).nice().range([300,21]);
  svg.append("g").attr("transform","translate(66,0)").call(d3.axisLeft(y).ticks(5).tickSize(-462).tickFormat(compact)).call(g=>g.select(".domain").remove());
  svg.append("g").attr("transform","translate(0,300)").call(d3.axisBottom(x).tickSizeOuter(0));
  svg.append("path").datum(annual).attr("d",d3.line().defined(d=>numeric(d.value)).x(d=>x(d.year)).y(d=>y(d.value))).attr("fill","none").attr("stroke","#176d69").attr("stroke-width",2.6);
  const label=d=>d.year+": "+exact(d.value)+" "+unit()+(d.missing?" · "+d.missing+" relevant source amount(s) missing":"");
  const read=d=>{$("cropTrendReadout").textContent=name+" · "+label(d);};
  svg.selectAll("circle").data(annual.filter(d=>numeric(d.value))).join("circle").attr("cx",d=>x(d.year)).attr("cy",d=>y(d.value)).attr("r",d=>d.year===+$("cropYear").value?6:4).attr("fill",d=>d.missing?"#e7c39e":d.year===+$("cropYear").value?"#176d69":"#fffdf9").attr("stroke","#176d69").attr("stroke-width",2).attr("tabindex",0).attr("role","img").attr("aria-label",label).on("pointerenter",(_,d)=>read(d)).on("focus",(_,d)=>read(d)).on("click",(_,d)=>read(d)).append("title").text(label);
  $("cropTrendReadout").textContent="Gaps are unavailable, not zero. Gold fill indicates an amount based on available rows with some relevant source amounts missing.";
 }
 function reset(){
  $("cropSearch").value="";setSites();$("cropYear").value=String(meta.years.at(-1));$("cropMetric").value="pounds";load();
 }
 fetch(directory+"index.json").then(r=>{if(!r.ok)throw Error("metadata");return r.json();}).then(m=>{
  if(!Array.isArray(m.sites)||!Array.isArray(m.years)||!m.years.length||!Number.isInteger(m.shards)||m.sites.some(r=>typeof r.name!=="string"||!Number.isInteger(r.shard)||r.shard<0||r.shard>=m.shards))throw Error("Invalid crop metadata");
  meta=m;$("cropEdition").textContent=m.years[0]+"–"+m.years.at(-1)+" PUBLIC REPORTS";
  PublicDataSecurity.setSourceLink($("cropSourceLink"),m.summaryPage);
  for(const y of [...m.years].reverse())opt($("cropYear"),String(y),String(y));
  inputIds.forEach(id=>$(id).disabled=false);
  $("cropSearch").addEventListener("input",()=>{const current=$("cropSite").value;setSites($("cropSearch").value,current);if($("cropSite").value!==current)load();});
  $("cropSite").addEventListener("change",load);
  $("cropYear").addEventListener("change",render);$("cropMetric").addEventListener("change",render);
  $("cropTrendIngredient").addEventListener("change",renderTrend);$("cropReset").addEventListener("click",reset);
  reset();
 }).catch(e=>{$("cropStatus").textContent="The public crop summaries could not be loaded. Open the published source links below.";console.error(e);});
})();
