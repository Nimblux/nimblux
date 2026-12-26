import Link from "next/link";
import { PUBLIC_CONTACT_EMAIL } from "@/lib/site-origin";
import { serializeJsonLd } from "@/lib/json-ld";
import React from "react";
import type { Metadata } from "next";
import { Mail, MessageSquare, Building2, Send, Clock, ShieldCheck, CheckCircle2 } from "lucide-react";
import ContactFormClient from "./ContactFormClient";
import { generateBreadcrumbSchema } from "@/lib/structured-data";

export const revalidate = 86400;

export const metadata: Metadata = {
  title: "Contact NIMBLUX — Support, Partnerships & Opportunity Submissions",
  description:
    "Get in touch with the NIMBLUX team for student support, hackathon partnerships, campus ambassador inquiries, and official opportunity submissions.",
  alternates: {
    canonical: "https://www.nimblux.in/contact",
  },
};

export default function ContactPage() {
  const breadcrumbSchema = generateBreadcrumbSchema([
    { name: "Home", url: "https://www.nimblux.in" },
    { name: "Contact", url: "https://www.nimblux.in/contact" },
  ]);

  return (
    <div className="relative min-h-screen bg-[#090B0B] text-[#F5F1E8]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(breadcrumbSchema) }}
      />

      <section className="relative z-10 pt-20 pb-16 px-4 sm:px-6 lg:px-8 max-w-5xl mx-auto">
        <div className="text-center max-w-2xl mx-auto mb-14">
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-[6px] bg-white/[0.04] border border-white/[0.08] text-[#A9AAA5] text-[11px] font-mono tracking-wider uppercase mb-5">
            <span className="w-1.5 h-1.5 rounded-full bg-[#D8B77A]" />
            <span>GET IN TOUCH</span>
          </div>

          <h1 className="text-3xl sm:text-5xl font-[700] tracking-tight text-[#F5F1E8]">
            We'd love to hear <span className="text-[#D8B77A]">from you.</span>
          </h1>

          <p className="mt-4 text-sm sm:text-base text-[#A9AAA5] leading-relaxed">
            Have questions about an opportunity, want to partner for a college hackathon, or need support? Reach out directly.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Column: Direct Info */}
          <div className="lg:col-span-5 space-y-5">
            <div className="p-6 rounded-[18px] bg-[#111615] border border-white/[0.08] space-y-4">
              <h3 className="text-base font-semibold text-[#F5F1E8]">Direct Channels</h3>

              <div className="space-y-3.5 text-xs text-[#A9AAA5]">
                <div className="flex items-start space-x-3">
                  <div className="w-8 h-8 rounded-[8px] bg-[#D8B77A]/10 border border-[#D8B77A]/20 flex items-center justify-center text-[#D8B77A] flex-shrink-0">
                    <Mail className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="font-semibold text-[#F5F1E8]">General & Partnerships</div>
                    <a href={`mailto:${PUBLIC_CONTACT_EMAIL}`} className="text-[#D8B77A] hover:underline">
                      {PUBLIC_CONTACT_EMAIL}
                    </a>
                  </div>
                </div>

                <div className="flex items-start space-x-3">
                  <div className="w-8 h-8 rounded-[8px] bg-[#8FA58E]/10 border border-[#8FA58E]/20 flex items-center justify-center text-[#8FA58E] flex-shrink-0">
                    <Clock className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="font-semibold text-[#F5F1E8]">Response Time</div>
                    <div>Within 24 to 48 business hours</div>
                  </div>
                </div>

                <div className="flex items-start space-x-3">
                  <div className="w-8 h-8 rounded-[8px] bg-white/[0.05] border border-white/[0.08] flex items-center justify-center text-[#F5F1E8] flex-shrink-0">
                    <ShieldCheck className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="font-semibold text-[#F5F1E8]">Verification & Reports</div>
                    <div>To report an expired or suspicious listing, please visit our <Link href="/report-opportunity" className="text-[#D8B77A] hover:underline">Report Center</Link>.</div>
                  </div>
                </div>
              </div>
            </div>

            <div className="p-6 rounded-[18px] bg-[#111615] border border-white/[0.08] space-y-3">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-[#D8B77A]">For Organizers & Campus Clubs</h4>
              <p className="text-xs text-[#A9AAA5] leading-relaxed">
                Hosting a national hackathon, college coding contest, or student hiring drive? You can submit your opportunity directly through our free organizer portal.
              </p>
              <Link
                href="/submit-opportunity"
                className="inline-block text-xs font-semibold text-[#D8B77A] hover:underline"
              >
                Submit an Opportunity →
              </Link>
            </div>
          </div>

          {/* Right Column: Contact Form */}
          <div className="lg:col-span-7">
            <ContactFormClient />
          </div>
        </div>
      </section>
    </div>
  );
}
