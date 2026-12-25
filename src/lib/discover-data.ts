import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { loadPublicWithResilience } from "@/lib/db-health";
import { deriveFinancialDisplay } from "@/lib/compensation";

export const discoverSelect = {
  id: true, slug: true, title: true, organization: true, category: true,
  opportunityType: true, mode: true, deadline: true, featured: true, verified: true,
  skills: true, stipend: true, salary: true, registrationFee: true, price: true,
  isPaid: true, currency: true, minCompensation: true, maxCompensation: true,
  compensationType: true, feeType: true, hasPrizePool: true, totalPrizePool: true,
  prizeCurrency: true, isExternal: true, description: true,
} satisfies Prisma.OpportunitySelect;

export type DiscoverCategory = "hackathon" | "internship" | "scholarship" | "competition" | "campus" | "jobs" | "other";
export interface DiscoverCard {
  id: string; slug: string; title: string; organization: string; category: DiscoverCategory;
  categoryLabel: string; deadline: string; mode: string; featured: boolean; verified: boolean;
  free: boolean; tags: string[]; keywords: string;
}

export function discoverCategory(category: string): { type: DiscoverCategory; label: string } {
  const map: Record<string, { type: DiscoverCategory; label: string }> = {
    hackathons: {type:"hackathon", label:"Hackathon"},
    internships: {type:"internship", label:"Internship"},
    scholarships: {type:"scholarship", label:"Scholarship"},
    competitions: {type:"competition", label:"Competition"},
    "campus-opportunities": {type:"campus", label:"Campus program"},
    "student-ambassador-programs": {type:"campus", label:"Campus program"},
    jobs: {type:"jobs", label:"Job"},
    events: {type:"other", label:"Event"},
    courses: {type:"other", label:"Course"},
    workshops: {type:"other", label:"Workshop"},
    fellowships: {type:"other", label:"Fellowship"},
    conferences: {type:"other", label:"Conference"},
  };
  return map[category] || {type:"other", label:"Opportunity"};
}

/** Only explicit public display fields cross the server/client boundary. */
export function toDiscoverCard(row: Prisma.OpportunityGetPayload<{select:typeof discoverSelect}>): DiscoverCard {
  const {type, label}=discoverCategory(row.category);
  const financial=deriveFinancialDisplay(row);
  const tags: string[]=[];
  if (type === "internship" || type === "jobs") tags.push(financial.compensationLabel);
  else tags.push(financial.feeLabel);
  if ((type === "internship" || type === "jobs") && financial.feeType !== "NOT_DISCLOSED") tags.push(financial.feeLabel);
  if (row.mode === "REMOTE") tags.push("Remote");
  else if (row.mode === "HYBRID") tags.push("Hybrid");
  else if (row.mode === "ONSITE") tags.push("On-site");
  if (financial.prizeLabel) tags.push(financial.prizeLabel);
  return {
    id:row.id, slug:row.slug, title:row.title, organization:row.organization, category:type,
    categoryLabel:label, deadline:new Date(row.deadline).toISOString(), mode:row.mode,
    featured:row.featured, verified:row.verified, free:financial.feeType==="FREE",
    tags:tags.slice(0,4), keywords:(row.skills || "").slice(0,250),
  };
}

export async function getDiscoverPublicData() {
  return loadPublicWithResilience({
    cacheKey:"public:discover:v1", route:"/", revalidateSeconds:1800,
    tags:["public-home","opportunities"], allowBuildFallback:true,
    fetcher:async()=>{
      const rows=await prisma.opportunity.findMany({
        where:{status:"APPROVED",deadline:{gte:new Date()}},
        orderBy:[{featured:"desc"},{createdAt:"desc"},{id:"asc"}], take:48, select:discoverSelect,
      });
      return rows.map(toDiscoverCard);
    },
  });
}
