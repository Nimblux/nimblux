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
    title: "NIMBLUX Student Builder Leaderboard",
    description:
      "Student builder rankings grounded in verifiable certificates and shipped projects.",
    url: "https://www.nimblux.xyz/leaderboard",
  },
};

export default function Page() {
  return <LeaderboardPage />;
}
