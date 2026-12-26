/** Narrow untrusted query parameters before constructing database queries or cache keys. */
const ENUMS: Record<string,ReadonlySet<string>> = {
  category:new Set(["all","internships","jobs","hackathons","events","scholarships","competitions","workshops","courses","fellowships","conferences","webinars","volunteering","campus-opportunities","other","student-ambassador-programs"]),
  mode:new Set(["all","remote","hybrid","onsite","on-site","in_person"]),
  comp:new Set(["all","paid","unpaid","not_disclosed"]),
  fee:new Set(["all","free","paid","not_disclosed"]),
  paid:new Set(["true","false","all","free","paid"]),
  deadline:new Set(["open","all","closed","24h","7d","30d"]),
  status:new Set(["open","all","closed","24h","7d","30d"]),
  experience:new Set(["all","entry","intermediate","senior"]),
  education:new Set(["any","undergraduate","postgraduate","graduate","school","high_school","doctoral","diploma","all"]),
  sort:new Set(["latest","relevance","deadline","trending","popular","featured","oldest"]),
  verified:new Set(["all","true","false"]),
  featured:new Set(["all","true","false"]),
  includeExpired:new Set(["true","false"]),
};
export function boundedText(value:unknown,max=120):string|undefined{
 const text=typeof value==="string"?value.trim().slice(0,max):"";
 return text||undefined;
}
export function boundedPage(value:unknown):number {
 const n=typeof value==="string"||typeof value==="number"?Number(value):NaN;
 return Number.isSafeInteger(n)?Math.min(500,Math.max(1,n)):1;
}
export function boundedIds(value:unknown):string|undefined{
 const ids=boundedText(value,8000)?.split(",").map(x=>x.trim()).filter(x=>/^[A-Za-z0-9_-]{1,80}$/.test(x))||[];
 return Array.from(new Set(ids)).sort().slice(0,50).join(",")||undefined;
}
export function normalizeDiscoveryParams<T extends object>(params:T):T{
 const result:Record<string,unknown>={};
 for(const [key,v] of Object.entries(params)){
   if(key==="page"){result.page=String(boundedPage(v));continue;}
   if(key==="ids"){const ids=boundedIds(v);if(ids)result.ids=ids;continue;}
   if(key==="limit"){if(typeof v==="number"&&Number.isFinite(v))result.limit=Math.max(1,Math.min(50,Math.floor(v)));continue;}
   const s=boundedText(v,key==="q"?120:100);
   if(!s)continue;
   if(Object.prototype.hasOwnProperty.call(ENUMS,key)){
     const normalized=s.toLowerCase();
     if(ENUMS[key].has(normalized))result[key]=normalized;
   } else if(["q","skills","location","type"].includes(key)) result[key]=s;
 }
 return result as T;
}
/** Never write arbitrarily unique visitor inputs to the shared persistent cache. */
export function isCacheableDiscoveryQuery(p:{q?:string;skills?:string;location?:string;ids?:string;page?:string;type?:string;limit?:number}):boolean{
 return !p.q&&!p.skills&&!p.location&&!p.ids&&!p.type&&boundedPage(p.page)<=4&&(p.limit===undefined||p.limit===12);
}
