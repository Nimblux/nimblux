import type { Metadata } from "next";
import AmbassadorPage from "./AmbassadorClient";

export const metadata: Metadata = {
  title: "NIMBLUX Campus Ambassador Program — Lead Student Tech Communities",
  description:
    "Apply to represent NIMBLUX on campus, host technical workshops and coding sprints, and earn verified leadership credentials.",
  alternates: {
    canonical: "https://www.nimblux.xyz/ambassador",
  },
  robots: { index: true, follow: true },
  openGraph: {
    type: "website",
    locale: "en_IN",
    siteName: "NIMBLUX",
    images: [{ url: "/og-image.png", width: 1200, height: 630, alt: "NIMBLUX" }],
    title: "NIMBLUX Campus Ambassador Program",
    description:
      "Lead verified technical workshops, hackathons, and career discovery circles on your college campus.",
    url: "https://www.nimblux.xyz/ambassador",
  },
  twitter: {
    card: "summary_large_image",
    title: "NIMBLUX Campus Ambassador Program",
    description: "Lead verified technical workshops, hackathons, and career discovery circles on your college campus.",
    images: ["/og-image.png"],
  },
};

export default function Page() {
  return <AmbassadorPage />;
}
