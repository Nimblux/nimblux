import type { Metadata } from "next";
import SubmitOpportunityPage from "./SubmitOpportunityClient";
import OrganizerFlowChooser from "@/components/organizer/OrganizerFlowChooser";

export const metadata: Metadata = {
  title: "Submit an Opportunity — Organizer Studio",
  description:
    "Authenticated organizer studio for submitting internships, jobs, scholarships, or workshops to NIMBLUX.",
  robots: { index: false, follow: false },
};

export default function Page() {
  return (
    <>
      <OrganizerFlowChooser active="listing" />
      <SubmitOpportunityPage />
    </>
  );
}
