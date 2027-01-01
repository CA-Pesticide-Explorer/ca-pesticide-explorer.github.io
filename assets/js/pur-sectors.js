"use strict";
(() => {
 const $=id=>document.getElementById(id);
 if(!$('pur-sectors'))return;
 const fmt=d3.format(",.0f"), pct=d3.format(".1f"), human=d=>d3.format(".3s")(d).replace("G","B");
 const controls=['sectorScope','sectorMetric','sectorYear'].map($);
 const finite=v=>v!==''&&v!=null&&Number.isFinite(+v)&&+v>=0;
 let info,rows;
 const share=(n,d)=>d>0?n/d*100:0;
 function addOption(select,value,label){const opt=document.createElement('option');opt.value=value;opt.textContent=label;select.append(opt);}
 function calculate(r,keys){return d3.sum(keys,k=>r[k]);}
 function render(){
  const nonag=$('sectorScope').value==='nonag',byShare=$('sectorMetric').value==='share',year=+$('sectorYear').value;
  const sectors=info.sectors.filter(s=>!nonag||s.id!=='production_agriculture'),keys=sectors.map(s=>s.id);
  const selected=rows.find(r=>r.year===year),visible=calculate(selected,keys);
  $('sectorSummary').textContent=year+' · '+fmt(visible)+' lb '+(nonag?'nonagricultural use':'total reported use')+' · '+pct(share(selected.production_agriculture,selected.total))+'% production agriculture statewide';
  $('sectorCaption').textContent=(nonag?'Seven nonagricultural reporting categories':'All eight reporting categories')+' · '+(byShare?'share of '+(nonag?'nonagricultural':'all statewide')+' pounds':'reported pounds applied')+' · Select a segment for annual details.';
  $('sectorDetailTitle').textContent=year+' sector breakdown';
  const data=rows.map(r=>{const denom=calculate(r,keys);return {...r,...Object.fromEntries(keys.map(k=>[k,byShare?share(r[k],denom):r[k]]))};});
  const svg=d3.select('#sectorChart');svg.selectAll('*').remove();
  const x=d3.scaleBand().domain(rows.map(r=>r.year)).range([78,716]).padding(.20);
  const y=d3.scaleLinear().domain([0,byShare?100:d3.max(rows,r=>calculate(r,keys))*1.07||1]).nice().range([298,16]);
  svg.append('g').attr('transform','translate(78,0)').call(d3.axisLeft(y).ticks(5).tickSize(-638).tickFormat(byShare?d=>d+'%':human)).call(g=>g.select('.domain').remove());
  svg.append('g').attr('transform','translate(0,298)').call(d3.axisBottom(x).tickSizeOuter(0));
  svg.append('text').attr('x',78).attr('y',335).text(byShare?'Share of displayed total (%)':'Reported pounds applied');
  const base=d3.stack().keys(keys)(data);
  const get=s=>sectors.find(d=>d.id===s);
  const describe=(segment,r)=>{const original=rows.find(d=>d.year===r.year),denom=calculate(original,keys);$('sectorReadout').textContent=r.year+' · '+segment.label+' · '+fmt(original[segment.id])+' lb · '+pct(share(original[segment.id],denom))+'% of displayed total · '+pct(share(original[segment.id],original.total))+'% of statewide total';};
  base.forEach(stack=>{
   const sector=get(stack.key);
   svg.append('g').attr('fill',sector.color).selectAll('rect').data(stack).join('rect').attr('x',d=>x(d.data.year)).attr('width',x.bandwidth()).attr('y',d=>y(d[1])).attr('height',d=>Math.max(0,y(d[0])-y(d[1]))).attr('tabindex','0').attr('role','button').attr('aria-label',d=>{const original=rows.find(r=>r.year===d.data.year);return d.data.year+' '+sector.label+': '+fmt(original[sector.id])+' pounds; select year for details';}).on('pointerenter',(_,d)=>describe(sector,d.data)).on('focus',(_,d)=>describe(sector,d.data)).on('click',(_,d)=>{$('sectorYear').value=d.data.year;render();describe(sector,d.data);}).on('keydown',(e,d)=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();$('sectorYear').value=d.data.year;updateDetail();describe(sector,d.data);}});
  });
  svg.append('rect').attr('x',x(year)-3).attr('width',x.bandwidth()+6).attr('y',13).attr('height',289).attr('fill','none').attr('stroke','#253c49').attr('stroke-dasharray','4 4').attr('rx',3).attr('pointer-events','none').attr('aria-hidden','true');
  const legend=d3.select('#sectorLegend');legend.selectAll('*').remove();
  const li=legend.selectAll('li').data(sectors).join('li');li.append('span').attr('class','sector-swatch').attr('aria-hidden','true').style('background-color',d=>d.color);li.append('span').text(d=>d.label);
  updateDetail();
 }
 function updateDetail(){
  const year=+$('sectorYear').value, nonag=$('sectorScope').value==='nonag',keys=info.sectors.filter(s=>!nonag||s.id!=='production_agriculture').map(s=>s.id),selected=rows.find(r=>r.year===year),visible=calculate(selected,keys);
  $('sectorDetailTitle').textContent=year+' sector breakdown';
  $('sectorSummary').textContent=year+' · '+fmt(visible)+' lb '+(nonag?'nonagricultural use':'total reported use')+' · '+pct(share(selected.production_agriculture,selected.total))+'% production agriculture statewide';
  const details=info.sectors.filter(s=>keys.includes(s.id)).map(s=>({label:s.label,value:selected[s.id],color:s.color}));details.push({label:nonag?'Nonagricultural total':'Statewide total',value:visible,color:null});
  const tbody=d3.select('#sectorTable tbody');tbody.selectAll('*').remove();
  const tr=tbody.selectAll('tr').data(details).join('tr');tr.append('th').attr('scope','row').text(d=>d.label);tr.append('td').text(d=>fmt(d.value));tr.append('td').text(d=>pct(share(d.value,selected.total))+'%');
  $('sectorReadout').textContent=year+' · '+fmt(visible)+' lb in displayed sectors; focus a bar segment for detail.';
  const x=d3.scaleBand().domain(rows.map(r=>r.year)).range([78,716]).padding(.20);d3.select('#sectorChart rect[aria-hidden="true"]').attr('x',x(year)-3);
 }
 Promise.all([fetch('data/pesticides/sector-totals.json').then(r=>{if(!r.ok)throw Error('sector metadata');return r.json();}),PublicDataSecurity.csv('data/pesticides/sector-totals.csv')]).then(([metadata,raw])=>{
  if(metadata.sectors.length!==8||metadata.years.length!==10||raw.length!==10||new Set(raw.map(r=>r.year)).size!==10)throw Error('invalid sector coverage');
  const keys=metadata.sectors.map(s=>s.id);
  if(keys.some(k=>!/^[a-z_]+$/.test(k))||metadata.sectors.some(s=>!/^#[0-9a-f]{6}$/i.test(s.color)))throw Error('invalid sector metadata');
  rows=raw.map(r=>{if(![...keys,'total'].every(k=>finite(r[k]))||!metadata.years.includes(+r.year))throw Error('invalid sector row');const parsed=Object.fromEntries([...keys,'total'].map(k=>[k,+r[k]]));if(Math.abs(d3.sum(keys,k=>parsed[k])-parsed.total)>.01)throw Error('sector sum mismatch');return {year:+r.year,...parsed};}).sort((a,b)=>a.year-b.year);
  info=metadata;for(const y of info.years)addOption($('sectorYear'),y,y);$('sectorYear').value=info.years.at(-1);$('sectorEdition').textContent=info.edition+' DPR ANNUAL REPORT';
  $('sectorNote').textContent=info.note||''; // Public references only, with a narrowly approved HTTPS host.
  for(const [id,url] of [['sectorReport',info.report],['sectorArchive',info.source]]){const u=new URL(url);if(u.protocol==='https:'&&['www.cdpr.ca.gov','files.cdpr.ca.gov'].includes(u.hostname))$(id).href=u.href;}
  controls.forEach(c=>{c.disabled=false;c.addEventListener('change',render);});render();
 }).catch(()=>{$('sectorSummary').textContent='';$('sectorError').hidden=false;$('sectorError').textContent='The public sector data could not be validated. Try reloading the page.';});
})();
