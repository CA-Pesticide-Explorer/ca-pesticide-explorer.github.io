"use strict";
(function(root){
 const val=x=>x===""||x==null?null:Number(x), known=x=>Number.isFinite(x)&&x>=0;
 function prepare(rows,m,categoryMetadata){
  if(m.edition!==categoryMetadata.edition||m.archiveSha256!==categoryMetadata.archiveSha256||JSON.stringify(m.years)!==JSON.stringify(categoryMetadata.years))throw Error("Ingredient and category data editions differ");
  for(const [name,hash] of Object.entries(m.sourceMembers))if(categoryMetadata.sourceMembers[name]!==hash)throw Error("Ingredient and category sources differ");
  const series=new Map();
  for(const r of rows){
   if(!m.years.includes(r.year)||!categoryMetadata.categories.some(c=>c.id===r.category)||!r.ingredient||["pounds","acres"].some(k=>r[k]!==null&&!known(r[k])))throw Error("Invalid ingredient record");
   if(!series.has(r.category))series.set(r.category,new Map());
   const cat=series.get(r.category);
   if(!cat.has(r.ingredient))cat.set(r.ingredient,new Map());
   const ai=cat.get(r.ingredient);if(ai.has(r.year))throw Error("Duplicate ingredient record");
   ai.set(r.year,r);
  }
  for(const {id} of categoryMetadata.categories){
   const cat=series.get(id);if(!cat||cat.size!==m.ingredientCount[id])throw Error("Ingredient count mismatch");
   for(const years of cat.values())if(years.size!==m.years.length)throw Error("Missing ingredient year");
   for(const metric of ["pounds","acres"])for(const y of m.years){
    const c=m.reconciliation[id][metric][y]; const numbers=[...cat.values()].map(v=>v.get(y)[metric]).filter(known);
    const sum=numbers.reduce((a,b)=>a+b,0);
    if(numbers.length!==cat.size-c.missing||Math.abs(sum-Number(c.listedRowSum))>.01||Math.abs(Number(c.officialTotal)-sum-Number(c.difference))>.01)throw Error("Reconciliation mismatch");
    if(metric==="pounds"&&!c.missing&&Math.abs(Number(c.difference))>.01)throw Error("Pounds do not reconcile");
   }
  }
  return series;
 }
 function rank(cat,from,to,metric,limit=5){
  const all=[...cat].map(([name,years])=>{
   const before=years.get(from)?.[metric],after=years.get(to)?.[metric];
   return {name,before,after,delta:known(before)&&known(after)?after-before:null};
  });
  const eligible=all.filter(d=>d.delta!==null), pos=eligible.filter(d=>d.delta>0).sort((a,b)=>b.delta-a.delta||a.name.localeCompare(b.name)).slice(0,limit);
  const neg=eligible.filter(d=>d.delta<0).sort((a,b)=>a.delta-b.delta||a.name.localeCompare(b.name)).slice(0,limit);
  return {all,ranked:[...pos,...neg],missing:all.length-eligible.length,sum:eligible.reduce((s,d)=>s+d.delta,0)};
 }
 if(typeof module!=="undefined"&&module.exports){module.exports={prepare,rank,val};return}
 const $=id=>document.getElementById(id);
 const quantity=n=>n===null||n===undefined||!Number.isFinite(n)?"Unavailable":(n===0?"0":Math.abs(n)<.01?n.toPrecision(3):new Intl.NumberFormat("en-US",{maximumFractionDigits:2}).format(n));
 const signed=n=>n===null?"Unavailable":(n>0?"+":n<0?"−":"")+quantity(Math.abs(n));
 const unit=m=>m==="pounds"?"lb":"cumulative acres";
 const compact=n=>d3.format(".3s")(n).replace("G","B");
 const short=n=>n.length>30?n.slice(0,29)+"…":n;
 const titleCase=s=>s;
 let current, series, metadata, loading, selected=null, selectedCat=null;
 const picker=()=>$("driverIngredient");
 function selectedData(){
  if(!series||!current)return null;
  const cat=series.get(current.category);if(!cat)return null;
  return {cat,...rank(cat,current.from,current.to,current.metric)};
 }
 function displayTrend(){
  const d=selectedData();if(!d)return;
  selected=picker().value;const records=d.cat.get(selected);if(!records)return;
  const {from,to,metric}=current,u=unit(metric);
  const values=[...records.values()].sort((a,b)=>a.year-b.year);
  $("driverTrendCaption").textContent=titleCase(selected)+" · "+u;
  const svg=d3.select("#driverTrendChart");svg.selectAll("*").remove();
  const x=d3.scalePoint().domain(metadata.years).range([62,527]);
  const valid=values.filter(v=>known(v[metric]));const max=d3.max(valid,v=>v[metric])||1;
  const y=d3.scaleLinear().domain([0,max*1.12]).nice().range([306,20]);
  svg.append("rect").attr("x",Math.min(x(from),x(to))).attr("width",Math.max(2,Math.abs(x(to)-x(from)))).attr("y",20).attr("height",286).attr("fill","#e3eee6");
  svg.append("g").attr("transform","translate(62,0)").call(d3.axisLeft(y).ticks(5).tickSize(-465).tickFormat(compact)).call(g=>g.select(".domain").remove());
  svg.append("g").attr("transform","translate(0,306)").call(d3.axisBottom(x).tickSizeOuter(0));
  const line=d3.line().defined(v=>known(v[metric])).x(v=>x(v.year)).y(v=>y(v[metric]));
  if(valid.length)svg.append("path").datum(values).attr("d",line).attr("fill","none").attr("stroke","#176d69").attr("stroke-width",2.65);
  const describe=v=>{$("driverTrendReadout").textContent=selected+" · "+v.year+": "+quantity(v[metric])+" "+u;};
  const circles=svg.selectAll("circle").data(valid).join("circle").attr("cx",v=>x(v.year)).attr("cy",v=>y(v[metric])).attr("r",v=>v.year===from||v.year===to?6:4).attr("fill",v=>v.year===from||v.year===to?"#176d69":"#fffdf9").attr("stroke","#176d69").attr("stroke-width",2).attr("tabindex",0).attr("role","img").attr("aria-label",v=>v.year+": "+quantity(v[metric])+" "+u).on("pointerenter",(_,v)=>describe(v)).on("focus",(_,v)=>describe(v)).on("click",(_,v)=>describe(v));
  circles.append("title").text(v=>v.year+": "+quantity(v[metric])+" "+u);
  const a=records.get(from)?.[metric],b=records.get(to)?.[metric];
  $("driverTrendReadout").textContent=from+": "+quantity(a)+" → "+to+": "+quantity(b)+" "+u+" ("+signed(known(a)&&known(b)?b-a:null)+")";
  if(!valid.length)svg.append("text").attr("x",275).attr("y",163).attr("text-anchor","middle").text("No published values");
 }
 function render(){
  const d=selectedData();if(!d)return;
  const {category,from,to,metric,categoryLabel,categoryTotals}=current,u=unit(metric),rows=d.ranked;
  const names=[...d.cat.keys()].sort((a,b)=>a.localeCompare(b));
  if(selectedCat!==category||!names.includes(selected)){
   selected=rows.slice().sort((a,b)=>Math.abs(b.delta)-Math.abs(a.delta)||a.name.localeCompare(b.name))[0]?.name||names[0];
  }
  selectedCat=category;picker().replaceChildren();
  for(const n of names){const o=document.createElement("option");o.value=n;o.textContent=n;picker().append(o)}
  picker().value=selected;picker().disabled=false;
  $("driverStatus").textContent=categoryLabel+" · "+from+" to "+to+" · "+u+" · "+names.length+" listed ingredients/groups"+(d.missing?", "+d.missing+" unavailable comparisons":"");
  const svg=d3.select("#driverChangeChart");svg.selectAll("*").remove();
  const max=d3.max(rows,v=>Math.abs(v.delta))||1;
  const x=d3.scaleLinear().domain([-max*1.1,max*1.1]).nice().range([218,535]);
  const y=d3.scaleBand().domain(rows.map(v=>v.name)).range([8,368]).padding(.27);
  if(rows.length){
   svg.append("g").attr("transform","translate(0,375)").call(d3.axisBottom(x).ticks(4).tickFormat(compact));
   svg.append("line").attr("x1",x(0)).attr("x2",x(0)).attr("y1",7).attr("y2",368).attr("stroke","#9caba3");
   svg.selectAll("text.driver-name").data(rows).join("text").attr("class","driver-name").attr("x",3).attr("y",v=>y(v.name)+y.bandwidth()/2+4).text(v=>short(v.name)).append("title").text(v=>v.name);
   const describe=v=>{$("driverChangeReadout").textContent=v.name+" · "+from+": "+quantity(v.before)+" → "+to+": "+quantity(v.after)+" "+u+"; change "+signed(v.delta);};
   const choose=v=>{selected=v.name;picker().value=v.name;describe(v);displayTrend();};
   const bars=svg.selectAll("rect.driver-mark").data(rows).join("rect").attr("class","driver-mark").attr("x",v=>Math.min(x(0),x(v.delta))).attr("y",v=>y(v.name)).attr("width",v=>Math.max(1,Math.abs(x(v.delta)-x(0)))).attr("height",y.bandwidth()).attr("rx",3).attr("fill",v=>v.delta>0?"#4e9387":"#b5825c").attr("tabindex",0).attr("role","button").attr("aria-label",v=>v.name+": "+signed(v.delta)+" "+u+", view trend").on("pointerenter",(_,v)=>describe(v)).on("focus",(_,v)=>describe(v)).on("click",(_,v)=>choose(v)).on("keydown",(e,v)=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();choose(v)}});
   bars.append("title").text(v=>v.name+": "+signed(v.delta)+" "+u);
   $("driverChangeReadout").textContent="Showing up to five increases and five decreases, ordered by absolute change within each direction.";
   svg.append("text").attr("x",375).attr("y",405).attr("text-anchor","middle").text("Change in "+u);
  }else{
   svg.append("text").attr("x",275).attr("y",182).attr("text-anchor","middle").text(d.missing===names.length?"No comparable ingredient values":"No nonzero changes");
   $("driverChangeReadout").textContent="Choose any ingredient from the selector to see its trend.";
  }
  $("driverTableCaption").textContent="All listed ingredient changes · "+categoryLabel+" · "+u;
  $("driverBefore").textContent=from+" ("+u+")";$("driverAfter").textContent=to+" ("+u+")";
  const sorted=d.all.slice().sort((a,b)=>(b.delta??-Infinity)-(a.delta??-Infinity)||a.name.localeCompare(b.name));
  const tbody=d3.select("#driverTable tbody");tbody.selectAll("*").remove();
  const tr=tbody.selectAll("tr").data(sorted).join("tr");tr.append("th").attr("scope","row").text(v=>v.name);tr.append("td").text(v=>quantity(v.before));tr.append("td").text(v=>quantity(v.after));tr.append("td").attr("class",v=>v.delta>0?"driver-positive":v.delta<0?"driver-negative":"").text(v=>signed(v.delta));
  const change=categoryTotals.to-categoryTotals.from;
  const residual=change-d.sum;
  $("driverReconciliation").textContent=metric==="pounds"&&!d.missing&&Math.abs(residual)<.01
   ?"All "+names.length+" listed ingredient/group changes sum to the published category change ("+signed(change)+" lb)."
   : "Published category change: "+signed(change)+" "+u+". Sum of comparable listed ingredient/group changes: "+signed(d.sum)+" "+u+". Difference: "+signed(residual)+" "+u+". "+(metric==="acres"?"Ingredient-level acres are nonadditive, so this is not a partition of the category total.":"Unavailable comparisons are excluded; no missing values are imputed.");
  displayTrend();
 }
 function update(state){
  current=state;if(!$("pur-drivers"))return;
  if(!loading){
   picker().addEventListener("change",displayTrend);
   loading=Promise.all([
    fetch("data/pesticides/category-drivers.json").then(r=>{if(!r.ok)throw Error("Ingredient metadata");return r.json()}),
    PublicDataSecurity.csv("data/pesticides/category-drivers.csv",r=>({category:r.category,ingredient:r.ingredient,year:Number(r.year),pounds:val(r.pounds),acres:val(r.acres)}))
   ]).then(([m,rows])=>{metadata=m;series=prepare(rows,m,current.metadata);render()}).catch(e=>{$("driverStatus").textContent="Ingredient detail is unavailable; use the official report files above.";picker().disabled=true;console.error(e)});
  }else if(series){try{render()}catch(e){$("driverStatus").textContent="Ingredient detail could not be displayed.";console.error(e)}}
 }
 root.PurCategoryDrivers={update};
})(typeof globalThis!=="undefined"?globalThis:this);
