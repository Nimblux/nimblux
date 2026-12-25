import { describe,it,expect,vi } from "vitest";
import { isSafeUrl, sanitizeRedirectPath } from "@/lib/security";
import { serializeJsonLd } from "@/lib/json-ld";
import { boundedIds,boundedPage,normalizeDiscoveryParams,isCacheableDiscoveryQuery } from "@/lib/discovery-query-limits";
import { toDiscoverCard,discoverSelect } from "@/lib/discover-data";

describe("Safe and bounded public redesign",()=>{
 it("cannot embed a closing script tag in JSON-LD",()=>{
   const value={name:"</script><script>alert(1)</script>&"};
   const rendered=serializeJsonLd(value);
   expect(rendered).not.toContain("<");
   expect(JSON.parse(rendered)).toEqual(value);
 });
 it("rejects external URL smuggling via relative paths, backslashes or control characters",()=>{
   expect(isSafeUrl("/\\evil.example")).toBe(false);
   expect(isSafeUrl("/\t/evil.example")).toBe(false);
   expect(isSafeUrl("javascript:alert(1)")).toBe(false);
   expect(isSafeUrl("/opportunities?q=javascript")).toBe(true);
   expect(sanitizeRedirectPath("/\\evil.example")).toBe("/dashboard");
 });
 it("caps pagination, length and bookmark IDs and safely handles repeated params",()=>{
   const input=normalizeDiscoveryParams({q:"x".repeat(1000),page:"999999999",comp:["paid","unpaid"],sort:"relevance",education:"HIGH_SCHOOL"});
   expect(input.q).toHaveLength(120);
   expect(input.page).toBe("500");
   expect(input.comp).toBeUndefined();
   expect(input.sort).toBe("relevance");
   expect(input.education).toBe("high_school");
   expect(boundedPage("NaN")).toBe(1);
   expect(boundedIds(["A","B"])).toBeUndefined();
   expect(boundedIds("abc,abc,<script>,def")).toBe("abc,def");
   expect(boundedIds(Array.from({length:90},(_,i)=>"id"+i).join(","))?.split(",")).toHaveLength(50);
 });
 it("does not persist arbitrary searches or personalized ID arrays in the shared cache",()=>{
   expect(isCacheableDiscoveryQuery({page:"1"})).toBe(true);
   expect(isCacheableDiscoveryQuery({page:"80"})).toBe(false);
   expect(isCacheableDiscoveryQuery({q:"unique search"})).toBe(false);
   expect(isCacheableDiscoveryQuery({ids:"a,b"})).toBe(false);
 });
 it("only selects public display fields and never returns account secrets or internal data",()=>{
   const row={id:"opp1",slug:"test-hackathon",title:"Test Hackathon",organization:"Example College",category:"hackathons",opportunityType:"HACKATHON",mode:"REMOTE",deadline:new Date("2027-01-25T10:00:00Z"),featured:true,verified:true,skills:"JavaScript",stipend:null,salary:null,registrationFee:"Free",price:null,isPaid:false,currency:"INR",minCompensation:null,maxCompensation:null,compensationType:"NOT_DISCLOSED",feeType:"FREE",hasPrizePool:false,totalPrizePool:null,prizeCurrency:"INR",isExternal:true,description:"Free registration",contactInfo:"SECRET",createdById:"PRIVATE",meetingUrl:"PRIVATE_LINK"};
   const result=toDiscoverCard(row);
   expect(result).toMatchObject({id:"opp1",category:"hackathon",free:true,verified:true});
   expect(result.tags).toContain("Free registration");
   expect(result).not.toHaveProperty("contactInfo");
   expect(result).not.toHaveProperty("createdById");
   expect(result).not.toHaveProperty("description");
   expect(discoverSelect).not.toHaveProperty("meetingUrl");
 });
});
