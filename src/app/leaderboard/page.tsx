import type { Metadata } from "next";
import LeaderboardPage from "./LeaderboardClient";

export const metadata: Metadata = {
  title: "Student Builder Leaderboard — Verified Credentials & Hackathon Scores",
  description:
    "Explore top student engineers ranked by verifiable NIMBLUX credentials, showcase projects, and hackathon participation.",
  alternates: {
    canonical: "https://www.nimblux.xyz/leaderboard",
  },
  robots: { index: true, follow: true },
  openGraph: {
    type: "website",
    locale: "en_IN",
    siteName: "NIMBLUX",
    images: [{ url: "/og-image.png", width: 1200, height: 630, alt: "NIMBLUX" }],
    title: "NIMBLUX Student Builder Leaderboard",
    description:
      "Student builder rankings grounded in verifiable certificates and shipped projects.",
    url: "https://www.nimblux.xyz/leaderboard",
  },
  twitter: {
    card: "summary_large_image",
    title: "NIMBLUX Student Builder Leaderboard",
    description: "Student builder rankings grounded in verifiable certificates and shipped projects.",
    images: ["/og-image.png"],
  },
};

export default function Page() {
  return <LeaderboardPage />;
}
