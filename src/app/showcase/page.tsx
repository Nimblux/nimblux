import type { Metadata } from "next";
import ShowcasePage from "./ShowcaseClient";

export const metadata: Metadata = {
  title: "Student Innovation Showcase — Real Builder Projects & Hackathon MVPs",
  description:
    "Browse real student software projects, hackathon prototypes, open-source tools, and live engineering demos on NIMBLUX.",
  alternates: {
    canonical: "https://www.nimblux.xyz/showcase",
  },
  robots: { index: true, follow: true },
  openGraph: {
    title: "NIMBLUX Student Innovation Showcase",
    description:
      "Discover student-built software projects, GitHub repositories, and live hackathon demos.",
    url: "https://www.nimblux.xyz/showcase",
  },
};

export default function Page() {
  return <ShowcasePage />;
}
