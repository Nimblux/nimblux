import React from "react";
import { ChevronDown } from "lucide-react";

const FAQS = [
  {
    q: "How does NIMBLUX verify opportunities and internships?",
    a: "Moderators review official source portals, domain authenticity, compensation transparency, and deadlines before publishing. Missing stipends or salaries are labeled Compensation not disclosed—never falsely displayed as Free or Unpaid.",
  },
  {
    q: "Are certificates issued on NIMBLUX verifiable?",
    a: "Yes. Every issued credential carries a unique NIMBLUX Credential ID, embedded QR code, and cryptographic integrity record verifiable publicly at /certificates/verify.",
  },
  {
    q: "How does NIMBLUX AI handle my resume and privacy?",
    a: "NIMBLUX AI operates strictly inside NIMBLUX with zero third-party platform sharing. Your uploaded resumes remain private by default, personal contact identifiers are stripped before model analysis, and match scores explain mandatory eligibility criteria transparently.",
  },
  {
    q: "Does NIMBLUX charge students to apply for internships or jobs?",
    a: "No. Legitimate internships and full-time jobs never charge an application fee. When events or conferences carry paid registration tiers, Registration Fee is shown separately from Compensation.",
  },
  {
    q: "How can student clubs, startups, or companies host on NIMBLUX?",
    a: "Organizations can submit openings at /submit-opportunity, run end-to-end hackathons at /organize-hackathon, or apply for deeper campus/hiring collaborations at /partners.",
  },
];

export default function HomeFaqSection() {
  return (
    <section className="py-12 px-4 sm:px-6 lg:px-8 max-w-5xl mx-auto relative z-10 border-t border-white/[0.06]">
      <div className="text-center mb-8 space-y-2">
        <div className="text-[11px] font-mono uppercase tracking-wider text-[#D8B77A]">
          FREQUENTLY ASKED QUESTIONS
        </div>
        <h2 className="text-2xl sm:text-3xl font-bold text-[#F5F1E8] tracking-tight">
          Built on transparency &amp; trust
        </h2>
      </div>

      <div className="space-y-3">
        {FAQS.map((item) => (
          <details
            key={item.q}
            className="group rounded-[14px] bg-[#111615] border border-white/[0.08] px-5 py-4"
          >
            <summary className="flex items-center justify-between cursor-pointer list-none text-sm font-semibold text-[#F5F1E8]">
              <span>{item.q}</span>
              <ChevronDown className="w-4 h-4 text-[#D8B77A] transition-transform group-open:rotate-180 flex-shrink-0 ml-3" />
            </summary>
            <p className="mt-3 text-xs sm:text-[13px] text-[#A9AAA5] leading-relaxed">
              {item.a}
            </p>
          </details>
        ))}
      </div>
    </section>
  );
}
