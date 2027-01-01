"use strict";
(() => {
 const header=document.querySelector(".site-nav"), nav=header?.querySelector(".nav-links");
 if(!nav)return;
 const menus={
  "california-pesticides.html":{label:"Pesticide Use",sections:[["pur-overview","Overview"],["pur-map","County map"],["pur-counties","County comparisons"],["pur-statewide","Statewide trend"],["pur-categories","Pesticide categories"],["pur-data","Data & methods"]]},
  "air-monitoring.html":{label:"Air",sections:[["overview","Overview"],["sampling","Sampling"],["detections","Detections"],["health-comparisons","Health comparisons"],["long-term","1,3-D trends"],["expansion","Expansion"]]}
 };
 const panel=document.createElement("nav");
 panel.id="dashboard-hover-nav";panel.className="dashboard-hover-nav";panel.hidden=true;panel.setAttribute("aria-label","Dashboard sections");
 const inner=document.createElement("div");inner.className="dashboard-hover-inner";panel.append(inner);header.append(panel);
 let current=null,activeButton=null;
 const buttons=new Map();
 function close(restore=false){
  if(activeButton){activeButton.setAttribute("aria-expanded","false");if(restore)activeButton.focus();}
  panel.hidden=true;current=null;activeButton=null;
 }
 function open(file,focus=false){
  if(current!==file){
   if(activeButton)activeButton.setAttribute("aria-expanded","false");
   current=file;activeButton=buttons.get(file);activeButton.setAttribute("aria-expanded","true");
   inner.replaceChildren();
   const text=document.createElement("span");text.className="dashboard-hover-label";text.textContent=menus[file].label;inner.append(text);
   for(const [id,label] of menus[file].sections){
    const a=document.createElement("a");a.href=file+"#"+id;a.textContent=label;
    a.addEventListener("click",()=>{close();});inner.append(a);
   }
  }
  panel.hidden=false;if(focus)inner.querySelector("a").focus();
 }
 for(const link of Array.from(nav.querySelectorAll("a"))){
  const file=link.getAttribute("href");
  if(!menus[file]){link.addEventListener("pointerenter",()=>{if(!panel.contains(document.activeElement))close();});continue;}
  const button=document.createElement("button");button.type="button";button.className="dashboard-menu-trigger";button.textContent="⌄";button.setAttribute("aria-label","Show "+menus[file].label+" sections");button.setAttribute("aria-expanded","false");button.setAttribute("aria-controls",panel.id);
  link.after(button);buttons.set(file,button);
  for(const el of [link,button]){
   el.addEventListener("pointerenter",e=>{if(e.pointerType==="mouse"||e.pointerType==="pen")open(file);});
   el.addEventListener("keydown",e=>{if(e.key==="ArrowDown"){e.preventDefault();open(file,true);}});
  }
  button.addEventListener("click",()=>{if(current===file && !panel.hidden)close();else open(file,true);});
 }
 header.addEventListener("pointerleave",()=>{if(!panel.contains(document.activeElement)&&!Array.from(buttons.values()).includes(document.activeElement))close();});
 header.addEventListener("focusout",e=>{if(!header.contains(e.relatedTarget))close();});
 document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!panel.hidden){e.preventDefault();close(panel.contains(document.activeElement));}});
 document.addEventListener("pointerdown",e=>{if(!header.contains(e.target))close();});
 const size=()=>document.documentElement.style.setProperty("--dashboard-header-height",header.getBoundingClientRect().height+"px");
 size();if("ResizeObserver" in window)new ResizeObserver(size).observe(header);
})();
