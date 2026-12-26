"use client";
import React, {useEffect,useMemo,useRef,useState} from "react";
import { deadlineLabel } from "@/lib/discover-time";
import Link from "next/link";
import Image from "next/image";
import {Bookmark,Calendar,Search,SlidersHorizontal,X} from "lucide-react";
import type {DiscoverCard,DiscoverCategory} from "@/lib/discover-data";
import {useClientSession} from "@/components/common/SessionAndBookmarkProvider";

const GROUPS: Array<{id:DiscoverCategory|"all";label:string;slug?:string}>=[
 {id:"all",label:"All"},{id:"internship",label:"Internships",slug:"internships"},
 {id:"hackathon",label:"Hackathons",slug:"hackathons"},{id:"scholarship",label:"Scholarships",slug:"scholarships"},
 {id:"competition",label:"Competitions",slug:"competitions"},{id:"campus",label:"Campus programs",slug:"campus-opportunities"},
 {id:"jobs",label:"Jobs",slug:"jobs"},
];
const DATE=new Intl.DateTimeFormat("en-IN",{day:"numeric",month:"short",year:"numeric",timeZone:"Asia/Kolkata"});
const initialFilters=()=>({order:"featured",remote:false,free:false,soon:false});
const iconFor=(type:DiscoverCategory)=>["jobs","other"].includes(type)?"internship":type;
const GUEST_KEY="nimblux_guest_bookmarks";
const normalize=(v:string)=>v.toLowerCase().normalize("NFKD").replace(/[^\w\u0080-\uffff]+/g," ").trim();

export default function DiscoverHome({items,dataStatus,fetchedAt}:{items:DiscoverCard[];dataStatus:"ok"|"stale_fallback"|"unavailable";fetchedAt:string|null}){
 const {user,sessionLoaded,bookmarkedIds,setLocalBookmark}=useClientSession();
 const [guest,setGuest]=useState<string[]>([]);
 const [pending,setPending]=useState<string[]>([]);
 const [notice,setNotice]=useState("");
 const [query,setQuery]=useState("");
 const [category,setCategory]=useState<DiscoverCategory|"all">("all");
 const [filters,setFilters]=useState(initialFilters);
 const [draft,setDraft]=useState(initialFilters);
 const [limit,setLimit]=useState(6);
 const [now,setNow]=useState<number|null>(null);
 const dialog=useRef<HTMLDialogElement>(null);
 const heading=useRef<HTMLHeadingElement>(null);
 const search=useRef<HTMLInputElement>(null);
 const requestRef=useRef<Set<string>>(new Set());
 useEffect(()=>{
   const refresh = () => setNow(Date.now());
   refresh();
   const timer = window.setInterval(refresh, 60000);
   document.addEventListener("visibilitychange", refresh);
   try{const v=JSON.parse(localStorage.getItem(GUEST_KEY)||"[]");if(Array.isArray(v))setGuest(v.filter((x):x is string=>typeof x==="string").slice(0,500));}catch{}
   return () => {
     window.clearInterval(timer);
     document.removeEventListener("visibilitychange", refresh);
   };
 },[]);
 useEffect(() => {
   if (!notice) return;
   const timeout = window.setTimeout(() => setNotice(""), 3000);
   return () => window.clearTimeout(timeout);
 }, [notice]);
 const savedSet=useMemo(()=>user?bookmarkedIds:new Set(guest),[user,bookmarkedIds,guest]);
 const visibleItems=useMemo(()=>{
   const words=normalize(query).split(" ").filter(Boolean);
   let result=items.filter(x=>{
     const time=Date.parse(x.deadline);
     return (now===null||time>now) && (category==="all"||x.category===category)
       &&(!filters.remote||x.mode==="REMOTE")&&(!filters.free||x.free)
       &&(!filters.soon||now===null||time-now<=7*86400000)
       &&words.every(word=>normalize([x.title,x.organization,x.categoryLabel,x.keywords,...x.tags].join(" ")).includes(word));
   });
   if(filters.order==="date")result=[...result].sort((a,b)=>Date.parse(a.deadline)-Date.parse(b.deadline));
   return result;
 },[items,category,filters,query,now]);
 function reset(){setQuery("");setCategory("all");setFilters(initialFilters());setLimit(6);if(search.current)search.current.value="";}
 async function toggleSave(item:DiscoverCard){
   if(!sessionLoaded||requestRef.current.has(item.id))return;
   if(!user){
     const next=savedSet.has(item.id)?guest.filter(id=>id!==item.id):[...guest,item.id].slice(-500);
     try{localStorage.setItem(GUEST_KEY,JSON.stringify(next));setGuest(next);setNotice(next.includes(item.id)?"Saved on this device":"Removed from saved");}catch{setNotice("Could not save on this device.");}
     return;
   }
   requestRef.current.add(item.id);setPending(p=>[...p,item.id]);
   try{
     const res=await fetch("/api/bookmarks",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({opportunityId:item.id})});
     if(!res.ok)throw Error("Could not save");
     const data=await res.json();
     if(typeof data.saved!=="boolean")throw Error("Unexpected response");
     setLocalBookmark(item.id,data.saved);setNotice(data.saved?"Opportunity saved":"Removed from saved");
   }catch{setNotice("Could not update saved opportunities. Try again.");}
   finally{requestRef.current.delete(item.id);setPending(p=>p.filter(id=>id!==item.id));}
 }
 const dirParams=new URLSearchParams();
 const slug=GROUPS.find(x=>x.id===category)?.slug;
 if(slug)dirParams.set("category",slug);
 if(query)dirParams.set("q",query);
 if(filters.remote)dirParams.set("mode","remote");
 if(filters.free)dirParams.set("fee","free");
 if(filters.soon)dirParams.set("deadline","7d");
 if(filters.order==="date")dirParams.set("sort","deadline");
 const directory="/opportunities"+(dirParams.size?"?"+dirParams.toString():"");
 const refinements=[filters.remote&&"Remote",filters.free&&"Free registration",filters.soon&&"Closing in 7 days",filters.order==="date"&&"Closest deadline"].filter(Boolean);
 const applied=query ? [`“${query}”`, ...refinements] : refinements;
 const count=visibleItems.length;
 const matchText=count===1 ? "1 featured match" : `${count} featured matches`;
 return <div className="nmx-reference">
  <section className="hero wrap" aria-labelledby="headline">
   <div className="intro">
    <h1 id="headline">Find your next<br/><span>opportunity.<svg viewBox="0 0 400 28" aria-hidden="true" preserveAspectRatio="none"><path d="M4 22C80 7 238 -4 392 13C399 14 398 18 390 18C251 9 108 17 9 27C3 28 -2 25 4 22Z" fill="#ffc428"/></svg></span></h1>
    <p>NIMBLUX helps students in India find internships, hackathons, jobs and scholarships.<span className="comparison"><br className="long"/> Compare deadlines, fees and stipends before you apply.</span></p>
    <form id="search" role="search" action="/opportunities" onSubmit={e=>{e.preventDefault();setQuery(search.current?.value.trim().slice(0,120)||"");setLimit(6);heading.current?.scrollIntoView({block:"start"});heading.current?.focus({preventScroll:true});}}>
     <Search className="ic" aria-hidden="true"/><input ref={search} type="search" name="q" aria-label="Search by skill, role or company" placeholder="Skill, role or company" autoComplete="off" maxLength={120}/>
     <button className="primary" type="submit">Search</button>
    </form>
    <div className="popular"><span>Popular</span><Link prefetch={false} href="/opportunities?category=internships&mode=remote&comp=paid&deadline=open">Paid remote internships</Link><Link prefetch={false} href="/opportunities?category=hackathons&fee=free&deadline=open">Free hackathons</Link><Link prefetch={false} href="/ai-ml-internships">AI &amp; ML</Link></div>
   </div>
   {/* Source artwork from Dev's approved private preview; self-hosted without runtime optimisation requests. */}
   <Image priority unoptimized className="hero-art" src="/discover/students.webp" alt="Two students exploring opportunities on a laptop" width={1536} height={1024}/>
  </section>
  <section id="browse" aria-labelledby="title"><div className="wrap">
    <div className="row"><h2 ref={heading} id="title" tabIndex={-1}>{query?"Search results":category==="all"?"Featured opportunities":"Opportunities"}</h2><Link prefetch={false} href={directory} className="all">View all</Link></div>
    <div className="filters"><div className="categories" role="group" aria-label="Filter by category">{GROUPS.map(g=><button key={g.id} type="button" aria-pressed={category===g.id} onClick={()=>{setCategory(g.id);setLimit(6);}}>{g.label}</button>)}</div>
    <button id="tune" type="button" aria-haspopup="dialog" aria-label="Filters and sorting" onClick={()=>{setDraft({...filters});dialog.current?.showModal();}}><SlidersHorizontal className="ic"/><span>Filters</span>{refinements.length>0&&<b>{refinements.length}</b>}</button></div>
    {dataStatus!=="ok"&&<p className="nmx-error" role="status">{dataStatus==="stale_fallback"?"Showing the last available public snapshot. Confirm deadlines on official listings.":"Live opportunities are temporarily unavailable. No listings have been deleted; please try again later."}</p>}
    {(applied.length>0||category!=="all")&&<div id="applied"><span>{matchText}{applied.length?" · "+applied.join(" · "):""}</span><button onClick={reset} type="button">Clear all</button></div>}
    <div id="results" className="grid">{visibleItems.slice(0,limit).map(x=>{
      const left=now===null?null:deadlineLabel(x.deadline,now);
      return <article key={x.id} className={"card "+x.category}>
        <div className="types"><div className="detail"><img className="art" src={"/discover/"+iconFor(x.category)+".svg"} alt="" width={56} height={56}/>{x.categoryLabel}</div>
        <button type="button" className="save" aria-label={(savedSet.has(x.id)?"Unsave ":"Save ")+x.title} aria-pressed={savedSet.has(x.id)} disabled={!sessionLoaded||pending.includes(x.id)} onClick={()=>void toggleSave(x)}><Bookmark className="ic"/></button></div>
        <h3><Link prefetch={false} href={"/opportunity/"+encodeURIComponent(x.slug)}>{x.title}</Link></h3><p className="org">{x.organization}</p>
        <div className="facts">{x.tags.map((t,i)=><span key={i}>{t}</span>)}<span>{x.verified?"Source verified":"Check official source"}</span></div>
        <div className="deadline"><Calendar className="ic"/><time dateTime={x.deadline}>Apply by {DATE.format(new Date(x.deadline))}</time>{left&&<span className="soon">{left}</span>}</div>
      </article>;
    })}</div>
    {!visibleItems.length&&dataStatus!=="unavailable"&&<div id="empty"><h3>No featured matches</h3><p>Search all listings with your current filters or clear them to start again.</p><button className="primary" onClick={reset}>Show featured opportunities</button></div>}
    <div className="end">{limit<visibleItems.length&&<button id="expand" onClick={()=>setLimit(v=>v+6)}>Show more</button>}<Link prefetch={false} href={directory}>{query ? "Search the full directory" : "Browse all opportunities on NIMBLUX"}</Link></div>
    {notice && <div id="toast" aria-hidden="true">{notice}</div>}
    <p id="notice">{fetchedAt?"Listings last loaded "+DATE.format(new Date(fetchedAt))+". ":""}Check the official source for updates before applying.</p><span className="sr" role="status">{matchText}. {notice}</span>
  </div></section>
  <dialog id="sheet" ref={dialog} aria-labelledby="filter-title"><form id="refine" onSubmit={e=>{e.preventDefault();setFilters({...draft});setLimit(6);dialog.current?.close();}}>
    <div className="row"><h2 id="filter-title">Filters</h2><button id="dismiss" type="button" aria-label="Close filters" onClick={()=>dialog.current?.close()}><X className="ic"/></button></div>
    <fieldset><legend>Sort by</legend><label><input type="radio" name="order" checked={draft.order==="featured"} onChange={()=>setDraft(x=>({...x,order:"featured"}))}/>Featured first</label><label><input type="radio" name="order" checked={draft.order==="date"} onChange={()=>setDraft(x=>({...x,order:"date"}))}/>Closest deadline</label></fieldset>
    <fieldset><legend>Show only</legend>{([["remote","Remote opportunities"],["free","Free registration"],["soon","Closing in the next 7 days"]] as const).map(([k,l])=><label key={k}><input type="checkbox" checked={draft[k]} onChange={e=>setDraft(x=>({...x,[k]:e.target.checked}))}/>{l}</label>)}</fieldset>
    <div className="row"><button type="reset" onClick={()=>setDraft(initialFilters())}>Reset</button><button className="primary" type="submit">Apply filters</button></div>
  </form></dialog>
 </div>;
}
