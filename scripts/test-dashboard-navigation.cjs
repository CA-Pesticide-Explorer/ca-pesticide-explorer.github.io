"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const root=path.resolve(__dirname,".."),menus=require("../assets/js/dashboard-navigation.js");
assert.equal(Object.keys(menus).length,13,"All pages with multiple navigable sections");
const dashboardPages=["california-pesticides.html","1-3-d-fumigation.html","california-pesticide-sales.html","air-monitoring.html","surface-water.html","groundwater.html","produce-residues.html","pesticide-enforcement.html","pesticide-illness.html"];
for(const file of dashboardPages)assert(menus[file]?.sections.length>=4,file);
for(const [file,menu] of Object.entries(menus)){
 const html=fs.readFileSync(path.join(root,file),"utf8");
 for(const [id,label] of menu.sections){
  assert(label&&/^[A-Za-z0-9_-]+$/.test(id));
  assert.equal((html.match(new RegExp('\\bid="'+id+'"','g'))||[]).length,1,file+" invalid section: "+id);
  assert(new RegExp('<[^>]+id="'+id+'"[^>]*data-dashboard-section').test(html),file+" missing scroll offset: "+id);
 }
}
const code=fs.readFileSync(path.join(root,"assets/js/dashboard-navigation.js"),"utf8");
assert(!code.includes("dashboard-menu-trigger")&&!code.includes("⌄"));
// Exercise the shared disclosure behavior without additional dependencies.
class El{
 constructor(tag="div"){this.tagName=tag.toUpperCase();this.children=[];this.attrs={};this.events={};this.hidden=false;}
 setAttribute(k,v){this.attrs[k]=v;}
 getAttribute(k){return this.attrs[k];}
 append(...els){for(const el of els){this.children.push(el);el.parent=this;}}
 replaceChildren(...els){this.children=[];this.append(...els);}
 querySelectorAll(sel){return this.children.flatMap(c=>[...(sel==="a"&&c.tagName==="A"?[c]:[]),...c.querySelectorAll(sel)]);}
 querySelector(sel){if(sel===".nav-links")return this.children[0];return this.querySelectorAll(sel)[0]||null;}
 addEventListener(name,fn){(this.events[name]??=[]).push(fn);}
 fire(name,e={}){for(const f of this.events[name]||[])f(e);}
 contains(el){return this===el||this.children.some(c=>c.contains(el));}
 focus(){document.activeElement=this;this.fire("focus");}
 getBoundingClientRect(){return {height:68}}
}
const header=new El("header"),nav=new El("div"),outside=new El(),d=new El("document");const document=d;
const pur=new El("a"),air=new El("a"),sales=new El("a"),articles=new El("a");
for(const [link,file] of [[pur,"california-pesticides.html"],[air,"air-monitoring.html"],[sales,"california-pesticide-sales.html"],[articles,"articles.html"]])link.setAttribute("href",file);
header.append(nav);nav.append(pur,air,sales,articles);
d.querySelector=()=>header;d.getElementById=()=>null;d.createElement=tag=>new El(tag);d.documentElement={style:{setProperty(){}}};d.activeElement=outside;
vm.runInNewContext(code,{document:d,window:{},location:{pathname:"/index.html"}});
const panel=header.children[1],inner=panel.children[0];assert(panel.hidden);
pur.fire("pointerenter",{pointerType:"mouse"});assert(!panel.hidden);assert.equal(pur.attrs["aria-expanded"],"true");assert(inner.querySelectorAll("a").some(a=>a.href==="california-pesticides.html#pur-categories"));
air.fire("pointerenter",{pointerType:"mouse"});assert.equal(pur.attrs["aria-expanded"],"false");assert.equal(air.attrs["aria-expanded"],"true");
header.fire("pointerleave");assert(panel.hidden);
sales.focus();let prevented=false;sales.fire("keydown",{key:"ArrowDown",preventDefault(){prevented=true;}});assert(prevented&&panel.contains(d.activeElement));d.fire("keydown",{key:"Escape",preventDefault(){}});assert(panel.hidden&&d.activeElement===sales);
sales.fire("pointerdown",{pointerType:"touch"});prevented=false;sales.fire("click",{preventDefault(){prevented=true}});assert(prevented&&!panel.hidden);
sales.fire("pointerdown",{pointerType:"touch"});prevented=false;sales.fire("click",{preventDefault(){prevented=true}});assert(!prevented,"second tap navigates");
d.fire("pointerdown",{target:outside});assert(panel.hidden);
pur.fire("pointerenter",{pointerType:"mouse"});articles.fire("pointerenter",{pointerType:"mouse"});assert(panel.hidden);
console.log("All 13 applicable hover menus, valid unique anchors, touch, keyboard and escape checks passed.");
