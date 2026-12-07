import type { Metadata } from "next";
import PartnersPage from "./PartnersClient";

export const metadata: Metadata = {
  title: "Partner With NIMBLUX — Student Hiring, Hackathons & Campus Ecosystem",
  description:
    "Collaborate with NIMBLUX to publish verified student internships, host hackathons, and issue auditable digital credentials.",
  alternates: {
    canonical: "https://www.nimblux.xyz/partners",
  },
  robots: { index: true, follow: true },
  openGraph: {
    title: "Partner With NIMBLUX",
    description:
      "Collaborate with NIMBLUX to reach verified student developers across India.",
    url: "https://www.nimblux.xyz/partners",
  },
};

export default function Page() {
  return <PartnersPage />;
}
