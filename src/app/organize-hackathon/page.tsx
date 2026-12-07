import type { Metadata } from "next";
import OrganizeHackathonPage from "./OrganizeHackathonClient";

export const metadata: Metadata = {
  title: "Organize a Hackathon — Host Studio",
  description:
    "Authenticated organizer studio for configuring hackathon tracks, judging criteria, prizes, and timelines on NIMBLUX.",
  robots: { index: false, follow: false },
};

export default function Page() {
  return <OrganizeHackathonPage />;
}
