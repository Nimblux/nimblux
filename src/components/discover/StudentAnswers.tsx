import React from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import { serializeJsonLd } from "@/lib/json-ld";

const answers = [
  {
    question: "What can I find on NIMBLUX?",
    answer: "NIMBLUX helps students in India find internships, jobs, hackathons, scholarships and campus programs. Search by role, skill or company, then check the eligibility rules and application deadline.",
    href: "/opportunities", label: "Explore opportunities",
  },
  {
    question: "How do I find paid remote internships?",
    answer: "Open Internships, select Remote as the work mode and Paid Stipend / Salary under compensation. Check the amount and payment terms on the employer’s listing before you apply.",
    href: "/internships?mode=remote&comp=paid&deadline=open", label: "See paid remote internships",
  },
  {
    question: "Can first-year students enter hackathons?",
    answer: "Yes, if the event allows your year of study. Check the organizer’s eligibility rules, team size, registration fee and whether later rounds require travel.",
    href: "/free-hackathons-for-first-and-second-year-students-india", label: "Find student hackathons",
  },
  {
    question: "How do I verify a NIMBLUX certificate?",
    answer: "Scan the QR code on your certificate or enter its credential ID on the verification page. Compare the returned details with your certificate.",
    href: "/certificates/verify", label: "Verify a certificate",
  },
];

export default function StudentAnswers() {
  const schema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    "@id": "https://www.nimblux.in/#student-questions",
    mainEntity: answers.map(({ question, answer }) => ({
      "@type": "Question", name: question,
      acceptedAnswer: { "@type": "Answer", text: answer },
    })),
  };
  return (
    <section className="nmx-reference" id="student-questions" aria-labelledby="student-heading">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(schema) }} />
      <div className="wrap student-answers">
        <div>
          <h2 id="student-heading">Common questions</h2>
          <p>Need help with a specific listing?</p>
          <Link href="/contact" prefetch={false}>Contact NIMBLUX</Link>
        </div>
        <div>
          {answers.map(({ question, answer, href, label }) => (
            <details key={href}>
              <summary>{question}<Plus aria-hidden="true" className="ic" /></summary>
              <p>{answer}</p>
              <Link href={href} prefetch={false}>{label}</Link>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
