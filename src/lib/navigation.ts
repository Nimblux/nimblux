export interface NavItemDefinition {
  label: string;
  href: string;
  description?: string;
}

export const PUBLIC_PRIMARY_NAV: NavItemDefinition[] = [
  { label: "Home", href: "/" },
  { label: "Opportunities", href: "/opportunities" },
  { label: "NIMBLUX AI", href: "/ai" },
  { label: "Hackathons", href: "/hackathons" },
  { label: "Events", href: "/events" },
  { label: "Learn", href: "/learn" },
];

export const PUBLIC_CATEGORY_NAV: NavItemDefinition[] = [
  { label: "All Opportunities", href: "/opportunities", description: "Browse entire verified directory" },
  { label: "Internships", href: "/internships", description: "Paid, remote & summer internships" },
  { label: "Jobs", href: "/jobs", description: "Fresher & early-career tech roles" },
  { label: "Scholarships", href: "/scholarships", description: "Grants, tuition & merit aid" },
  { label: "Competitions", href: "/competitions", description: "Coding & case challenges" },
  { label: "Workshops", href: "/workshops", description: "Hands-on technical masterclasses" },
  { label: "Courses", href: "/courses", description: "Certified learning programs" },
  { label: "Fellowships", href: "/fellowships", description: "Cohort & open-source fellowships" },
  { label: "Campus Ambassador Programs", href: "/student-ambassador-programs", description: "Student lead & campus roles" },
];

export const PUBLIC_ECOSYSTEM_NAV: NavItemDefinition[] = [
  { label: "NIMBLUX Daily", href: "/daily", description: "Today's fresh curated opportunities" },
  { label: "Leaderboard", href: "/leaderboard", description: "Verified points & top builders" },
  { label: "Student Showcase", href: "/showcase", description: "Student projects & hackathon builds" },
  { label: "Campus Ambassadors", href: "/ambassador", description: "Lead NIMBLUX at your campus" },
  { label: "Certificates", href: "/certificates", description: "Credentials & instant verification" },
  { label: "Gallery", href: "/gallery", description: "Events & highlights" },
  { label: "Resources & Blog", href: "/blog", description: "Guides, prep & playbooks" },
  { label: "Partner With Us", href: "/partners", description: "Campus & hiring partnerships" },
  { label: "About Us", href: "/about", description: "Our mission & verification policy" },
];

export function isNavHrefActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  if (href === "/ai") {
    return pathname === "/ai" || pathname.startsWith("/ai/");
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}
