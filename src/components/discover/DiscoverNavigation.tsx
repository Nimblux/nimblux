"use client";
import React,{useEffect,useRef,useState} from "react";
import Link from "next/link";
import {usePathname,useRouter} from "next/navigation";
import {Bookmark,ChevronDown,Menu,User as UserIcon} from "lucide-react";
import {useClientSession} from "@/components/common/SessionAndBookmarkProvider";
import {PUBLIC_CATEGORY_NAV,PUBLIC_ECOSYSTEM_NAV} from "@/lib/navigation";

const PRIMARY=[{label:"Discover",href:"/"},{label:"Internships",href:"/internships"},{label:"Hackathons",href:"/hackathons"},{label:"Scholarships",href:"/scholarships"}];
const MORE = [
  { title: "Opportunities", links: [
    ...PUBLIC_CATEGORY_NAV.filter(item => !PRIMARY.some(p => p.href === item.href)),
    {label:"Events",href:"/events"}, {label:"Conferences",href:"/conferences"},
    {label:"Webinars",href:"/webinars"}, {label:"Volunteering",href:"/volunteering"},
  ]},
  { title: "Community & learning", links: [
    {label:"NIMBLUX AI",href:"/ai"}, {label:"Learn",href:"/learn"},
    ...PUBLIC_ECOSYSTEM_NAV, {label:"Newsletter",href:"/newsletter"},
  ]},
];
const ACCOUNT=[{label:"My dashboard",href:"/dashboard"},{label:"Applications",href:"/dashboard/applications"},{label:"Registrations",href:"/dashboard/registrations"},{label:"My certificates",href:"/dashboard/certificates"},{label:"Notifications",href:"/dashboard/notifications"},{label:"Calendar",href:"/dashboard/calendar"},{label:"Profile",href:"/dashboard/profile"},{label:"Referrals",href:"/referrals"},{label:"Settings",href:"/dashboard/settings"}];

function Logo(){return <Link className="brand" href="/" aria-label="NIMBLUX home" prefetch={false}><img src="/discover/nimblux.png" alt="NIMBLUX" width={336} height={113}/></Link>}
export default function DiscoverNavigation(){
 const pathname=usePathname()||"/",router=useRouter();
 const {user,sessionLoaded,refreshSession}=useClientSession();
 const [open,setOpen]=useState(false);
 const [logout,setLogout]=useState(false);
 const [error,setError]=useState("");
 const header=useRef<HTMLDivElement>(null);
 const trigger=useRef<HTMLButtonElement>(null);
 const mobileTrigger=useRef<HTMLButtonElement>(null);
 const isGuest=sessionLoaded&&!user;
 const accountLabel=isGuest ? "Sign in" : "My dashboard";
 useEffect(()=>{setOpen(false);},[pathname]);
 useEffect(()=>{
   if(!open)return;
   function outside(e:PointerEvent){if(header.current&&!header.current.contains(e.target as Node))setOpen(false);}
   function key(e:KeyboardEvent){if(e.key==="Escape"){setOpen(false);
     const button=mobileTrigger.current?.offsetWidth ? mobileTrigger.current : trigger.current;
     button?.focus();}}
   document.addEventListener("pointerdown",outside);document.addEventListener("keydown",key);
   return ()=>{document.removeEventListener("pointerdown",outside);document.removeEventListener("keydown",key);};
 },[open]);
 const switchMenu=()=>setOpen(x=>!x);
 async function signOut(){
   if(logout)return;setLogout(true);setError("");
   try{
     const res=await fetch("/api/auth/logout",{method:"POST"});if(!res.ok)throw Error();
     await refreshSession();setOpen(false);router.push("/");router.refresh();
   }catch{setError("Sign out failed; please retry.");}finally{setLogout(false);}
 }
 return <div className="nmx-reference nmx-header print:hidden" ref={header}>
  <header><div className="wrap header-inner">
   <Logo/>
   <nav className="nav" aria-label="Main navigation">{PRIMARY.map(p=><Link key={p.href} prefetch={false} href={p.href} className={pathname===p.href?"current":undefined} aria-current={pathname===p.href?"page":undefined}>{p.label}</Link>)}<button ref={trigger} type="button" aria-controls="extras" aria-expanded={open} onClick={switchMenu}>More <ChevronDown className="ic"/></button></nav>
   <div className="actions"><Link prefetch={false} href="/saved" className="saved" aria-label="Saved opportunities"><Bookmark className="ic"/><span>Saved</span></Link>
   <Link prefetch={false} href={isGuest ? "/login" : "/dashboard"} aria-label={accountLabel}
     className={isGuest ? "dashboard primary guest" : "dashboard primary"}>
     <UserIcon className="ic" aria-hidden="true"/><span>{accountLabel}</span>
   </Link>
   <button ref={mobileTrigger} id="hamburger" type="button" aria-label="Menu" aria-expanded={open} aria-controls="extras" onClick={switchMenu}><Menu className="ic"/></button>
   </div>
   <nav id="extras" className="nmx-menu" aria-label="More links" hidden={!open} onClick={e=>{if((e.target as HTMLElement).closest("a"))setOpen(false);}}>
    <div className="mobile-only">{PRIMARY.map(p=><Link key={p.href} href={p.href} prefetch={false}>{p.label}</Link>)}</div>
    {MORE.map(group => <div key={group.title}>
      <strong>{group.title}</strong>
      {group.links.map(p => <Link key={p.href} href={p.href} prefetch={false}>{p.label}</Link>)}
    </div>)}
    <div>
     <strong>Organize</strong>
     <Link href="/submit-opportunity" prefetch={false}>Post an opportunity</Link>
     <Link href="/organize-hackathon" prefetch={false}>Host an event</Link>
     <strong>Account</strong>
     {sessionLoaded&&user?<>{ACCOUNT.map(p=><Link key={p.href} href={p.href} prefetch={false}>{p.label}</Link>)}<Link prefetch={false} href={user.isOrganizer?"/organizer":"/organizer/onboarding"}>Organizer studio</Link>{user.role==="ADMIN"&&<Link href="/admin" prefetch={false}>Admin</Link>}<button type="button" className="menu-signout" disabled={logout} onClick={()=>void signOut()}>Sign out</button>{error&&<p role="alert">{error}</p>}</>:<><Link href="/login" prefetch={false}>Sign in</Link><Link href="/register" prefetch={false}>Create account</Link><Link href="/organizer/onboarding" prefetch={false}>Become an organizer</Link></>}</div>
   </nav>
  </div></header>
 </div>
}

const footerGroups=[
 {title:"For students",links:[["All opportunities","/opportunities"],["Fresher jobs","/jobs"],["NIMBLUX AI","/ai"],["Verify a certificate","/certificates/verify"],["My applications","/dashboard/applications"]]},
 {title:"Community",links:[["NIMBLUX Daily","/daily"],["Career guides","/blog"],["Student showcase","/showcase"],["Event gallery","/gallery"],["Weekly digest","/newsletter"]]},
 {title:"For organisers",links:[["Post an opportunity","/submit-opportunity"],["Organise a hackathon","/organize-hackathon"],["Partner with us","/partners"],["Organizer studio","/organizer"]]},
 {title:"NIMBLUX",links:[["About us","/about"],["Contact","/contact"],["Privacy policy","/privacy"],["Terms","/terms"],["Verification policy","/verification-policy"]]},
];
export function DiscoverFooter(){
 return <div className="nmx-reference print:hidden"><footer><div className="wrap"><Logo/>{footerGroups.map(g=><div key={g.title}><h3>{g.title}</h3>{g.links.map(([label,href])=><Link key={href} href={href} prefetch={false}>{label}</Link>)}</div>)}</div></footer></div>
}
