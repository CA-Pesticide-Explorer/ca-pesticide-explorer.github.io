"use strict";
(() => {
 const $=id=>document.getElementById(id), fmt=d3.format(",.0f"), compact=d3.format(".3s");
 const controls=["categoryFrom","categoryTo","categoryMetric","categorySelect","categoryReset"].map($);
 const signed=(v,suffix="")=> v==null?"N/A":(Math.round(Math.abs(v))===0?"0":(v>0?"+":"−")+fmt(Math.abs(v)))+suffix;
 const change=(a,b)=>({delta:b-a,pct:a>0?(b-a)/a*100:null});
 const human=(v)=>compact(v).replace("G","B");
 let metadata, series;
 const label=c=>metadata.categories.find(d=>d.id===c).label;
 const unit=()=> $("categoryMetric").value==="pounds"?"lb":"cumulative acres";
 function option(select,value,label){const x=document.createElement("option");x.value=value;x.textContent=label;select.append(x);}
 function render(){
  const from=+$("categoryFrom").value,to=+$("categoryTo").value,metric=$("categoryMetric").value;
  const rows=metadata.categories.map(({id,label})=>{
   const a=series.get(id).get(from),b=series.get(id).get(to);
   return {id,label,pounds:change(a.pounds,b.pounds),acres:change(a.acres,b.acres)};
  });
  $("categoryStatus").textContent=from+" → "+to+" · Statewide · "+metadata.edition+" DPR annual-report edition";
  $("categoryTableCaption").textContent="Change in use from "+from+" to "+to;
  const tbody=d3.select("#categoryTable tbody");
  tbody.selectAll("*").remove();
  const tr=tbody.selectAll("tr").data(rows).join("tr");
  tr.append("th").attr("scope","row").text(d=>d.label+(["biopesticides","oils"].includes(d.id)?"*":""));
  for(const [m,k,suffix] of [["pounds","delta",""],["pounds","pct","%"],["acres","delta",""],["acres","pct","%"]]){
   tr.append("td").attr("class",d=>d[m][k]>0?"category-positive":d[m][k]<0?"category-negative":"category-neutral").text(d=>signed(d[m][k],suffix));
  }
  const svg=d3.select("#categoryChangeChart");svg.selectAll("*").remove();
  const max=d3.max(rows,d=>Math.abs(d[metric].pct??0))||1;
  const x=d3.scaleLinear().domain([-max*1.22,max*1.22]).nice().range([177,532]);
  const y=d3.scaleBand().domain(rows.map(d=>d.id)).range([8,312]).padding(.24);
  svg.append("g").attr("transform","translate(0,316)").call(d3.axisBottom(x).ticks(4).tickFormat(d=>signed(d,"%")));
  svg.append("line").attr("x1",x(0)).attr("x2",x(0)).attr("y1",7).attr("y2",312).attr("stroke","#9caba3");
  const marks=svg.selectAll("g.cat-mark").data(rows).join("g").attr("class","cat-mark");
  marks.append("text").attr("x",3).attr("y",d=>y(d.id)+y.bandwidth()/2+4).text(d=>d.label);
  const select=d=>{$("categorySelect").value=d.id;renderTrend();};
  marks.append("rect").attr("x",d=>Math.min(x(0),x(d[metric].pct??0))).attr("y",d=>y(d.id)).attr("height",y.bandwidth()).attr("width",d=>Math.max(2,Math.abs(x(d[metric].pct??0)-x(0)))).attr("rx",3)
   .attr("fill",d=>d[metric].pct>0?"#4e9387":d[metric].pct<0?"#b5825c":"#a5afa7").attr("tabindex",0).attr("role","button").attr("aria-label",d=>d.label+": "+signed(d[metric].pct,"%")+", view annual trend")
   .on("click",(_,d)=>select(d)).on("keydown",(e,d)=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();select(d);}});
  marks.append("text").attr("class","category-value").attr("x",d=>x(d[metric].pct??0)+(d[metric].pct<0?-6:6)).attr("text-anchor",d=>d[metric].pct<0?"end":"start").attr("y",d=>y(d.id)+y.bandwidth()/2+4).text(d=>signed(d[metric].pct,"%"));
  renderTrend();
 }
 function renderTrend(){
  const from=+$("categoryFrom").value,to=+$("categoryTo").value,metric=$("categoryMetric").value,id=$("categorySelect").value;
  const data=Array.from(series.get(id).values()).sort((a,b)=>a.year-b.year);
  const svg=d3.select("#categoryTrendChart");svg.selectAll("*").remove();
  $("categoryTrendCaption").textContent=label(id)+" · "+(metric==="pounds"?"pounds applied":"cumulative acres treated")+" · "+metadata.years[0]+"–"+metadata.years.at(-1);
  const x=d3.scalePoint().domain(data.map(d=>d.year)).range([65,527]),y=d3.scaleLinear().domain([0,d3.max(data,d=>d[metric])*1.12||1]).nice().range([306,17]);
  const selected=data.filter(d=>d.year===from||d.year===to);
  svg.append("rect").attr("x",Math.min(x(from),x(to))).attr("width",Math.max(2,Math.abs(x(to)-x(from)))).attr("y",17).attr("height",289).attr("fill","#e3eee6").attr("opacity",.65);
  svg.append("g").attr("transform","translate(65,0)").call(d3.axisLeft(y).ticks(5).tickSize(-462).tickFormat(human)).call(g=>g.select(".domain").remove());
  svg.append("g").attr("transform","translate(0,306)").call(d3.axisBottom(x).tickSizeOuter(0));
  const line=d3.line().x(d=>x(d.year)).y(d=>y(d[metric]));
  svg.append("path").datum(data).attr("d",line).attr("fill","none").attr("stroke","#176d69").attr("stroke-width",2.75);
  const describe=d=>{$("categoryPoint").textContent=label(id)+" · "+d.year+": "+fmt(d[metric])+" "+unit();};
  svg.selectAll("circle").data(data).join("circle").attr("cx",d=>x(d.year)).attr("cy",d=>y(d[metric])).attr("r",d=>selected.includes(d)?6:4).attr("fill",d=>selected.includes(d)?"#176d69":"#fffdf9").attr("stroke","#176d69").attr("stroke-width",2).attr("tabindex",0).attr("role","img").attr("aria-label",d=>d.year+": "+fmt(d[metric])+" "+unit()).on("pointerenter",(_,d)=>describe(d)).on("focus",(_,d)=>describe(d)).on("click",(_,d)=>describe(d));
  const a=series.get(id).get(from),b=series.get(id).get(to);
  $("categoryPoint").textContent=from+": "+fmt(a[metric])+" → "+to+": "+fmt(b[metric])+" "+unit()+" ("+signed(change(a[metric],b[metric]).pct,"%")+")";
  if(window.PurCategoryDrivers)window.PurCategoryDrivers.update({metadata,category:id,categoryLabel:label(id),from,to,metric,categoryTotals:{from:a[metric],to:b[metric]}});
 }
 function reset(){ $("categoryFrom").value=metadata.years[0];$("categoryTo").value=metadata.years.at(-1);$("categoryMetric").value="pounds";$("categorySelect").value=metadata.categories[0].id;render(); }
 Promise.all([fetch("data/pesticides/category-totals.json").then(r=>{if(!r.ok)throw Error("metadata");return r.json();}),PublicDataSecurity.csv("data/pesticides/category-totals.csv",d=>({category:d.category,year:+d.year,pounds:d.pounds===""?NaN:+d.pounds,acres:d.acres===""?NaN:+d.acres}))]).then(([m,rows])=>{
  metadata=m;series=d3.group(rows,d=>d.category,d=>d.year);
  if(m.categories.length!==8||m.years.length!==10||rows.length!==80||rows.some(r=>!Number.isFinite(r.pounds)||!Number.isFinite(r.acres)||r.pounds<0||r.acres<0))throw Error("invalid category totals");
  for(const c of m.categories)for(const y of m.years){const r=series.get(c.id)?.get(y);if(r?.length!==1)throw Error("missing or duplicate annual total");series.get(c.id).set(y,r[0]);}
  for(const y of m.years){option($("categoryFrom"),y,y);option($("categoryTo"),y,y);}
  for(const c of m.categories)option($("categorySelect"),c.id,c.label);
  $("categoryEdition").textContent=m.edition+" DPR ANNUAL REPORT";
  PublicDataSecurity.setSourceLink($("categorySourceLink"),m.summaryPage);
  PublicDataSecurity.setSourceLink($("categoryZipLink"),m.source);
  controls.forEach(c=>c.disabled=false);
  ["categoryFrom","categoryTo","categoryMetric"].forEach(id=>$(id).addEventListener("change",render));
  $("categorySelect").addEventListener("change",renderTrend);$("categoryReset").addEventListener("click",reset);reset();
 }).catch(e=>{$("categoryStatus").textContent="Category totals could not be loaded. Open the official source files below.";controls.forEach(c=>c.disabled=true);console.error(e);});
})();
