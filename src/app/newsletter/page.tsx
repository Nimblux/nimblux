import type { Metadata } from "next";
import NewsletterSignupSection from "@/components/home/NewsletterSignupSection";
export const metadata: Metadata = {
  title: "Weekly Opportunity Digest",
  description: "Get verified student opportunities by email, with clear deadlines and eligibility.",
  alternates: { canonical: "https://www.nimblux.xyz/newsletter" },
};
export default function NewsletterPage() {
  return <div className="min-h-[55vh]"><NewsletterSignupSection /></div>;
}
