import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import HackathonCard, { type HackathonCardData } from "@/components/cards/HackathonCard";

const css=readFileSync(new URL("../src/app/globals.css",import.meta.url),"utf8");
const hackathons=readFileSync(new URL("../src/app/hackathons/HackathonsClient.tsx",import.meta.url),"utf8");
const event: HackathonCardData = {
 id:"test", title:"Student Build Challenge",slug:"student-build-challenge",
 shortDescription:"A student coding challenge", organizerName:"Demo College",mode:"ONLINE",location:"Online",
 startDate:"2030-01-10",endDate:"2030-01-12",regEndDate:"2030-01-09",submissionDeadline:"2030-01-12",
 hasPrizePool:true,totalPrizePool:"10000",prizeCurrency:"INR",status:"PUBLISHED",verified:true,
};
describe("Clean public directory layout",()=>{
 it("uses category accents with readable card bodies rather than dark gradient panels",()=>{
   expect(hackathons).not.toContain("bg-forest-radial");
   expect(hackathons).toContain("nmx-hackathon-hero");
   expect(css).toContain(".nmx-directory-card,html.light .nmx-native-hackathon-card {background:#fff!important");
   expect(css).toContain("--nmx-hero-tint:#edf0ff");
   expect(css).toContain(".nmx-card-identity {background:var(--nmx-card-tint)");
 });
 it("renders native events without inventing cover images and preserves registration details",()=>{
   const html=renderToStaticMarkup(React.createElement(HackathonCard,{hackathon:event}));
   expect(html).toContain("Student Build Challenge");
   expect(html).toContain("Demo College");
   expect(html).toContain("Prize pool:");
   expect(html).toContain("10,000");
   expect(html).toContain("/hackathon/student-build-challenge");
   expect(html).not.toContain("nmx-hackathon-cover");
   expect(html).not.toContain("bg-gradient");
   const registered=renderToStaticMarkup(React.createElement(HackathonCard,{hackathon:{...event,isUserRegistered:true,coverImage:"/cover.png"}}));
   expect(registered).toContain("Registered");
   expect(registered).toContain("/cover.png");
 });
});
