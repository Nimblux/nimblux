"use client";
import React,{useEffect} from "react";
import {usePathname} from "next/navigation";
import DiscoverNavigation,{DiscoverFooter} from "@/components/discover/DiscoverNavigation";
import OrganizerNavbar from "./OrganizerNavbar";
import {captureReferralCodeFromUrl} from "@/lib/referral-code";

const ORGANIZER_WORKSPACE=["/organizer/opportunities","/organizer/applications","/organizer/registrations","/organizer/participants","/organizer/hackathons","/organizer/events","/organizer/analytics","/organizer/organization","/organizer/certificates"];
export default function PublicShell({children}:{children:React.ReactNode}) {
 const pathname=usePathname()||"/";
 useEffect(()=>{captureReferralCodeFromUrl();},[pathname]);
 const isAdmin=pathname==="/admin"||pathname.startsWith("/admin/");
 const isOrganizer=pathname==="/organizer"||ORGANIZER_WORKSPACE.some(p=>pathname===p||pathname.startsWith(p+"/"));
 return <>
   {!isAdmin&&(isOrganizer?<div className="print:hidden"><OrganizerNavbar/></div>:<DiscoverNavigation/>)}
   <main id="main-content" className="flex-1 min-w-0">{children}</main>
   <DiscoverFooter/>
 </>;
}
