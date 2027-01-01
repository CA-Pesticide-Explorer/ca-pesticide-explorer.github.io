"use strict";
(() => {
 const menus={
  "index.html":{label:"Home",sections:[["featured","Featured visualization"],["gallery","Visualization gallery"],["about","About the project"]]},
  "viz-gallery.html":{label:"Gallery",sections:[["published-projects","Dashboards"],["gallery-context","Data & approach"]]},
  "maps.html":{label:"Maps",sections:[["map-collection","Map collection"],["map-context","Interpretation"]]},
  "california-pesticides.html":{label:"Pesticide Use",sections:[["pur-overview","Overview"],["pur-map","County map"],["pur-counties","County comparisons"],["pur-statewide","Statewide trend"],["pur-categories","Pesticide categories"],["pur-drivers","Category drivers"],["pur-crops","Crop explorer"],["pur-sectors","Use sectors"],["pur-data","Data & methods"]]},
  "1-3-d-fumigation.html":{label:"1,3-D Use",sections:[["filterHeading","Overview"],["fumigation-seasonality","Monthly use"],["fumigation-geography","County map"],["fumigation-commodities","Crops"],["fumigation-methods","Fumigation methods"],["fumigation-data","Data table"],["methods","Methods"]]},
  "california-pesticide-sales.html":{label:"Pesticide Sales",sections:[["summaryHeading","Overview"],["trendHeading","Annual sales"],["rankHeading","Top ingredients"],["ingredientHeading","Ingredient detail"],["sales-pareto","Pareto"],["sales-absolute-change","Absolute change"],["sales-share-change","Share change"],["methods","Data & methods"]]},
  "air-monitoring.html":{label:"Air",sections:[["overview","Overview"],["mapH","Locations"],["sampling","Sampling"],["detections","Detections"],["matrixH","Chemical fingerprint"],["monthH","Seasonality"],["health-comparisons","Health comparisons"],["long-term","1,3-D trends"],["expansion","Expansion"],["methods","Data & methods"]]},
  "surface-water.html":{label:"Surface Water",sections:[["explore","Overview"],["surf-map","County map"],["surf-annual","Annual trends"],["surf-chemicals","Chemicals"],["surf-detail","Chemical detail"],["surf-seasonality","Seasonality"],["surf-sites","Sampling sites"],["methods","Data & methods"]]},
  "groundwater.html":{label:"Groundwater",sections:[["explore-heading","Overview"],["gw-map","County map"],["gw-annual","Annual trends"],["gw-chemicals","Chemicals"],["gw-protection","Protection areas"],["methods","Data & methods"]]},
  "produce-residues.html":{label:"Produce Residues",sections:[["explore","Overview"],["annualH","Annual trends"],["burdenH","Sample composition"],["commodityH","Commodities"],["originH","Origin"],["toleranceH","Tolerance findings"],["chemicalH","Pesticides"],["tableH","Data table"],["methods","Methods"]]},
  "pesticide-enforcement.html":{label:"Enforcement",sections:[["explore","Overview"],["enforcement-map","County map"],["enforcement-trend","Annual trend"],["enforcement-inspections","Notices & inspections"],["enforcement-context","Statewide context"],["enforcement-data","Data table"],["methods","Methods"]]},
  "pesticide-illness.html":{label:"Illness Surveillance",sections:[["explore","Overview"],["trendH","Annual trends"],["agH","Exposure sources"],["profileH","Exposure profiles"],["methods","Data & methods"]]},
  "about.html":{label:"About",sections:[["about-purpose","Purpose"],["about-projects","Dashboards"],["about-workflow","Workflow"]]}
 };
 if(typeof module==="object"&&module.exports){module.exports=menus;return;}
 const header=document.querySelector(".site-nav"),nav=header?.querySelector(".nav-links");
 if(!nav)return;
 const page=location.pathname.split("/").pop()||"index.html";
 for(const [id] of menus[page]?.sections||[])document.getElementById(id)?.setAttribute("data-dashboard-section","");
 const panel=document.createElement("nav");
 panel.id="dashboard-hover-nav";panel.className="dashboard-hover-nav";panel.hidden=true;panel.setAttribute("aria-label","Page sections");
 const inner=document.createElement("div");inner.className="dashboard-hover-inner";panel.append(inner);header.append(panel);
 let current=null,activeLink=null,touchFile=null,restoreFocus=false;
 const links=new Map();
 function close(restore=false){
  const previous=activeLink;
  if(previous)previous.setAttribute("aria-expanded","false");
  panel.hidden=true;current=null;activeLink=null;
  if(restore&&previous){restoreFocus=true;previous.focus();restoreFocus=false;}
 }
 function open(file,focus=false){
  if(current!==file){
   if(activeLink)activeLink.setAttribute("aria-expanded","false");
   current=file;activeLink=links.get(file);activeLink.setAttribute("aria-expanded","true");
   panel.setAttribute("aria-label",menus[file].label+" sections");
   inner.replaceChildren();
   // The page label is a normal link, providing direct navigation on touch.
   const pageLink=document.createElement("a");pageLink.className="dashboard-hover-label";pageLink.href=file;pageLink.textContent=menus[file].label;inner.append(pageLink);
   for(const [id,label] of menus[file].sections){
    const a=document.createElement("a");a.href=file+"#"+id;a.textContent=label;
    inner.append(a);
   }
   for(const a of inner.querySelectorAll("a"))a.addEventListener("click",()=>close());
  }
  panel.hidden=false;if(focus)inner.querySelector("a").focus();
 }
 for(const link of Array.from(nav.querySelectorAll("a"))){
  const file=link.getAttribute("href");
  if(!menus[file]){
   link.addEventListener("pointerenter",()=>{if(!panel.contains(document.activeElement))close();});
   link.addEventListener("focus",()=>close());
   continue;
  }
  links.set(file,link);
  link.setAttribute("aria-expanded","false");
  link.setAttribute("aria-controls",panel.id);
  link.setAttribute("aria-keyshortcuts","ArrowDown");
  link.addEventListener("pointerenter",e=>{if(e.pointerType==="mouse"||e.pointerType==="pen")open(file);});
  link.addEventListener("pointerdown",e=>{touchFile=e.pointerType==="touch"?file:null;});
  link.addEventListener("focus",()=>{if(!restoreFocus&&touchFile!==file&&document.activeElement===link)open(file);});
  link.addEventListener("keydown",e=>{if(e.key==="ArrowDown"){e.preventDefault();open(file,true);}});
  link.addEventListener("click",e=>{
   if(touchFile===file&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey){
    touchFile=null;
    if(current!==file||panel.hidden){e.preventDefault();open(file);}
   }
  });
 }
 header.addEventListener("pointerleave",()=>{if(!panel.contains(document.activeElement))close();});
 header.addEventListener("focusout",e=>{if(!header.contains(e.relatedTarget))close();});
 document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!panel.hidden){e.preventDefault();close(panel.contains(document.activeElement));}});
 document.addEventListener("pointerdown",e=>{if(!header.contains(e.target))close();});
 const size=()=>document.documentElement.style.setProperty("--dashboard-header-height",header.getBoundingClientRect().height+"px");
 size();if("ResizeObserver" in window)new ResizeObserver(size).observe(header);
})();
