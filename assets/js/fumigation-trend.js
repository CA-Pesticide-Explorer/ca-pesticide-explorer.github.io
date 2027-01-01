"use strict";
// Pure month-level comparison logic. Quarterly series and annual archives
// are kept separate so unmatched dimensions or unpublished months are never zero-filled.
(function(root){
  function construct({quarterly,history,coverage,currentYear,months,metric,filters}){
    const matches = d=>["region","county","crop","ffm"].every(k=>filters[k]==="all"||d[k]===filters[k]);
    const scoped=quarterly.filter(matches);
    const useArchive=metric==="pounds_ai"&&["region","county","crop","ffm"].every(k=>filters[k]==="all");
    const quarterlyValue=(year,month)=>{
      if(!coverage[year]||month>coverage[year])return null;
      const rows=scoped.filter(d=>d.year===year&&d.month===month);
      const valid=metric!=="treated_acres"||rows.some(d=>d.acre_records>0);
      return {year,month,value:valid?rows.reduce((a,d)=>a+(d[metric]??0),0):null,count:rows.length,source:"Quarterly workbook"};
    };
    const point=(year,month)=>{
      const q=quarterlyValue(year,month);
      if(q)return q;
      if(coverage[year]||!useArchive)return null;
      const h=history.find(d=>d.year===year&&d.month===month);
      return h?{year,month,value:h.pounds_ai,count:h.valid_pounds_records,source:"Annual PUR archive",undatedPounds:h.undated_pounds_ai,undatedRecords:h.undated_records,missingPoundsRecords:h.missing_pounds_records}:null;
    };
    const priorYears=Array.from({length:10},(_,i)=>currentYear-10+i);
    const available=priorYears.filter(y=>months.some(m=>point(y,m)?.value!=null));
    const current=months.map(m=>point(currentYear,m)).filter(Boolean);
    const previous=months.map(m=>point(currentYear-1,m)).filter(Boolean);
    const maxima=months.map(month=>{
      const pts=priorYears.map(y=>point(y,month)).filter(p=>p?.value!=null);
      if(!pts.length)return null;
      const value=Math.max(...pts.map(d=>d.value));
      const tied=pts.filter(d=>d.value===value);
      return {...tied.at(-1),tiedYears:tied.map(d=>d.year),coverageYears:pts.length};
    }).filter(Boolean);
    const sources=[...new Set([...previous,...maxima].map(p=>p.source))];
    return {current,previous,maxima,available,useArchive,sources};
  }
  const api=Object.freeze({construct});
  if(typeof module==="object"&&module.exports)module.exports=api;
  else root.FumigationMonthlyTrend=api;
})(globalThis);
