/* Public MillPay comparison charts; no missing observations imputed. */
"use strict";
(function(root){
  function buildModel(rows,sourceYears,partial){
    const years=sourceYears.filter(y=>y<partial).sort((a,b)=>a-b);
    const end=years.at(-1),start=end-10;
    if(!years.includes(start))throw Error("Ten-year baseline unavailable");
    const endRows=rows.filter(r=>Number.isFinite(r.values[end]));
    const startRows=rows.filter(r=>Number.isFinite(r.values[start]));
    const endTotal=endRows.reduce((s,r)=>s+r.values[end],0);
    const startTotal=startRows.reduce((s,r)=>s+r.values[start],0);
    if(!(endTotal>0&&startTotal>0))throw Error("Invalid sales denominator");
    const positive=endRows.filter(r=>r.values[end]>0);
    const positiveTotal=positive.reduce((s,r)=>s+r.values[end],0);
    let cumulative=0;
    const pareto=positive.map(r=>({name:r.name,value:r.values[end]}))
      .sort((a,b)=>b.value-a.value||a.name.localeCompare(b.name)).slice(0,20)
      .map(r=>({...r,share:100*r.value/positiveTotal,cumulative:100*(cumulative+=r.value)/positiveTotal}));
    const milestones=[5,10,20].filter(rank=>rank<=pareto.length).map(rank=>({rank,...pareto[rank-1]}));
    const paired=rows.filter(r=>Number.isFinite(r.values[end])&&Number.isFinite(r.values[start])).map(r=>{
      const before=r.values[start],after=r.values[end];
      return {name:r.name,before,after,absolute:after-before,
        startShare:100*before/startTotal,endShare:100*after/endTotal,
        share:100*(after/endTotal-before/startTotal)};
    });
    function extremes(key){
      return [...paired.filter(r=>r[key]>0).sort((a,b)=>b[key]-a[key]||a.name.localeCompare(b.name)).slice(0,10),
        ...paired.filter(r=>r[key]<0).sort((a,b)=>b[key]-a[key]||a.name.localeCompare(b.name)).slice(-10)];
    }
    return {start,end,startTotal,endTotal,positiveTotal,pareto,milestones,paired:paired.length,
      startOnly:startRows.length-paired.length,endOnly:endRows.length-paired.length,
      absolute:extremes("absolute"),share:extremes("share")};
  }
  function render(rows,sourceYears,partial){
    const m=buildModel(rows,sourceYears,partial);
    const el=id=>document.getElementById(id);
    const lbs=new Intl.NumberFormat("en-US",{maximumFractionDigits:4});
    const whole=new Intl.NumberFormat("en-US",{maximumFractionDigits:0});
    const signed=(n,fmt)=> (n>0?"+":"")+fmt(n);
    const compact=n=>Math.abs(n)>=1e9?d3.format(".2~f")(n/1e9)+"B":Math.abs(n)>=1e6?d3.format(".2~f")(n/1e6)+"M":Math.abs(n)>=1e3?d3.format(".2~f")(n/1e3)+"k":d3.format(".2~g")(n);
    const colors={rank:"#bfa77b",line:"#6b5891",increase:"#35665b",decrease:"#a45d45"};
    const shorten=(s,n)=>s.length>n?s.slice(0,n-1)+"…":s;
    function readMark(sel,label,reveal){
      sel.attr("tabindex",0).attr("role","img").attr("aria-label",label)
        .on("pointerenter",(_,d)=>reveal(d)).on("focus",(_,d)=>reveal(d));
      sel.append("title").text(label);
    }
    function table(id,records,columns){
      const tr=d3.select("#"+id).selectAll("tr").data(records).join("tr");
      tr.selectAll("*").remove();
      tr.append("th").attr("scope","row").text(d=>d.name);
      for(const column of columns)tr.append("td").text(column);
    }
    el("paretoHeading").textContent="Top 20 ingredients · "+m.end;
    el("paretoSummary").textContent=m.end+" · "+m.milestones.map(d=>"Top "+d.rank+": "+d.cumulative.toFixed(1)+"%").join(" · ")+" of all positive reported pounds sold.";
    const period=m.start+"–"+m.end;
    el("absHeading").textContent="Change in pounds · "+period;
    el("shareHeading").textContent="Change in share · "+period;
    document.querySelectorAll(".sales-pair-note").forEach(n=>n.textContent="Comparisons use "+whole.format(m.paired)+" names reported in both years. "+whole.format(m.startOnly)+" names have a record only in "+m.start+" and "+whole.format(m.endOnly)+" only in "+m.end+"; those are excluded rather than treated as zero.");
    // Conventional Pareto: descending vertical bars, cumulative share on the right.
    {
      const svg=d3.select("#paretoChart"),W=1100,left=80,right=80,top=47,bottom=214,H=615,w=W-left-right,h=H-top-bottom;
      svg.selectAll("*").remove();
      svg.attr("viewBox","0 0 "+W+" "+H);
      const g=svg.append("g").attr("transform","translate("+left+","+top+")");
      const x=d3.scaleBand().domain(m.pareto.map(d=>d.name)).range([0,w]).padding(.14);
      const y=d3.scaleLinear().domain([0,d3.max(m.pareto,d=>d.value)]).nice().range([h,0]);
      const p=d3.scaleLinear().domain([0,100]).range([h,0]);
      const cx=d=>x(d.name)+x.bandwidth()/2;
      g.append("g").attr("class","axis grid").call(d3.axisLeft(y).ticks(5).tickFormat(compact).tickSize(-w));
      g.append("g").attr("class","axis pareto-pounds-axis").call(d3.axisLeft(y).ticks(0));
      g.append("g").attr("class","axis sales-percent-axis").attr("transform","translate("+w+",0)").call(d3.axisRight(p).tickValues([0,25,50,75,100]).tickFormat(d=>d+"%"));
      g.append("line").attr("x1",0).attr("x2",w).attr("y1",h).attr("y2",h).attr("stroke","#aeb6af");
      const ticks=g.selectAll(".pareto-ingredient-label").data(m.pareto).join("text").attr("class","pareto-ingredient-label")
        .attr("transform",d=>"translate("+cx(d)+","+(h+13)+") rotate(-52)").attr("text-anchor","end")
        .attr("dy",".24em").text(d=>shorten(d.name,38));
      ticks.append("title").text(d=>d.name);
      const label=d=>d.name+": "+lbs.format(d.value)+" lb; "+d.share.toFixed(2)+"% of positive reported pounds; cumulative "+d.cumulative.toFixed(2)+"%.";
      const reveal=d=>el("paretoReadout").textContent=label(d);
      const bars=g.selectAll("rect.pareto-bar").data(m.pareto).join("rect").attr("class","bar pareto-bar").attr("x",d=>x(d.name)).attr("y",d=>y(d.value)).attr("width",x.bandwidth()).attr("height",d=>Math.max(1,h-y(d.value))).attr("rx",2).attr("fill",colors.rank);
      readMark(bars,label,reveal);
      g.append("path").datum(m.pareto).attr("class","pareto-cumulative-line").attr("d",d3.line().x(cx).y(d=>p(d.cumulative))).attr("fill","none").attr("stroke",colors.line).attr("stroke-width",2.8).attr("pointer-events","none");
      const milestoneNames=new Set(m.milestones.map(d=>d.name));
      const points=g.selectAll("circle.pareto-point").data(m.pareto).join("circle").attr("class","bar pareto-point").attr("cx",cx).attr("cy",d=>p(d.cumulative)).attr("r",d=>milestoneNames.has(d.name)?5.7:4.2).attr("fill",colors.line).attr("stroke","#fff").attr("stroke-width",1.4);
      readMark(points,label,reveal);
      const labels=g.selectAll(".pareto-milestone").data(m.milestones).join("text").attr("class","pareto-milestone").attr("data-rank",d=>d.rank)
        .attr("x",cx).attr("y",d=>p(d.cumulative)-25).attr("text-anchor","middle").attr("aria-label",d=>"Top "+d.rank+" ingredients: "+d.cumulative.toFixed(1)+"% of positive reported pounds sold");
      labels.append("tspan").attr("x",cx).text(d=>"Top "+d.rank);
      labels.append("tspan").attr("x",cx).attr("dy","1.25em").text(d=>d.cumulative.toFixed(1)+"%");
      svg.append("text").attr("class","chart-label").attr("x",left).attr("y",21).text("Reported pounds sold (lb)");
      svg.append("text").attr("class","chart-label sales-percent-title").attr("x",W-right).attr("y",21).attr("text-anchor","end").text("Cumulative share of positive reported pounds (%)");
      svg.append("text").attr("class","chart-label").attr("x",left+w/2).attr("y",H-10).attr("text-anchor","middle").text("Active ingredient");
      table("paretoTable",m.pareto,[d=>lbs.format(d.value),d=>d.share.toFixed(2)+"%",d=>d.cumulative.toFixed(2)+"%"]);
      el("paretoReadout").textContent=el("paretoSummary").textContent+" Hover or focus any bar or dot for details.";
    }
    // Same comparison period for both charts; rank independently by each measure.
    function changeChart(key,data,svgId,readoutId,tableId){
      const share=key==="share",svg=d3.select("#"+svgId),W=635,left=214,right=35,top=24,bottom=50,rowH=31,H=top+rowH*data.length+bottom,w=W-left-right,h=rowH*data.length;
      svg.selectAll("*").remove();
      svg.attr("viewBox","0 0 "+W+" "+H);
      const g=svg.append("g").attr("transform","translate("+left+","+top+")");
      const x=d3.scaleLinear().domain([Math.min(0,d3.min(data,d=>d[key])||0),Math.max(0,d3.max(data,d=>d[key])||1)]).nice().range([0,w]);
      const y=d3.scaleBand().domain(data.map(d=>d.name)).range([0,h]).padding(.26);
      const cy=d=>y(d.name)+y.bandwidth()/2;
      const fmt=share?n=>d3.format(".2~f")(n)+" pp":compact;
      g.append("g").attr("class","axis grid").attr("transform","translate(0,"+h+")").call(d3.axisBottom(x).ticks(5).tickFormat(fmt).tickSize(-h));
      g.append("line").attr("x1",x(0)).attr("x2",x(0)).attr("y1",0).attr("y2",h).attr("stroke","#5b6360").attr("stroke-width",1.4);
      g.selectAll(".name").data(data).join("text").attr("class","chart-label").attr("x",-9).attr("y",cy).attr("dy",".35em").attr("text-anchor","end").text(d=>shorten(d.name,28)).append("title").text(d=>d.name);
      const label=d=>d.name+": "+(share?m.start+" "+d.startShare.toFixed(3)+"%; "+m.end+" "+d.endShare.toFixed(3)+"%; change "+signed(d.share,n=>n.toFixed(3))+" percentage points.":m.start+" "+lbs.format(d.before)+" lb; "+m.end+" "+lbs.format(d.after)+" lb; change "+signed(d.absolute,n=>lbs.format(n))+" lb.");
      const bars=g.selectAll("rect.change-bar").data(data).join("rect").attr("class","bar change-bar").attr("x",d=>Math.min(x(0),x(d[key]))).attr("y",d=>y(d.name)).attr("width",d=>Math.max(1,Math.abs(x(d[key])-x(0)))).attr("height",y.bandwidth()).attr("rx",2).attr("fill",d=>d[key]>0?colors.increase:colors.decrease);
      readMark(bars,label,d=>el(readoutId).textContent=label(d));
      svg.append("text").attr("class","chart-small").attr("x",left).attr("y",H-10).text(share?"Percentage-point change in statewide net reported sales share":"Change in reported pounds sold");
      table(tableId,data,share?[d=>d.startShare.toFixed(3)+"%",d=>d.endShare.toFixed(3)+"%",d=>signed(d.share,n=>n.toFixed(3))+" pp"]:[d=>lbs.format(d.before),d=>lbs.format(d.after),d=>signed(d.absolute,n=>lbs.format(n))]);
      el(readoutId).textContent="Ten largest increases and ten largest decreases. Hover or focus a bar for exact values.";
    }
    changeChart("absolute",m.absolute,"absoluteChart","absoluteReadout","absoluteTable");
    changeChart("share",m.share,"shareChart","shareReadout","shareTable");
    for(const n of document.querySelectorAll(".sales-base-year"))n.textContent=m.start;
    for(const n of document.querySelectorAll(".sales-end-year"))n.textContent=m.end;
    return m;
  }
  const api={buildModel,render};
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  else root.PesticideSalesComparisons=api;
})(globalThis);
