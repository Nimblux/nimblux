/**
 * P1 Primary-Source Listing Reconciliation Script (Idempotent, Dry-Run Safe)
 *
 * Usage:
 *   node scripts/reconcile-p1-listings.mjs --dry-run   # Print planned updates without writing DB
 *   node scripts/reconcile-p1-listings.mjs --apply     # Apply verified updates to connected DB
 *
 * Never prints DATABASE_URL or user PII. Only updates explicitly listed public opportunity fields.
 */
import { PrismaClient } from "@prisma/client";

const applyMode = process.argv.includes("--apply");
const prisma = new PrismaClient();

const PATCHES = [
  {
    slug: "nimblux-junior-research-fellow-ai-enabled-digital-twin-iit-indore",
    note: "IIT Indore official PDF confirms ₹37,000/month + 20% HRA",
    data: {
      stipend: "₹37,000 / month + 20% HRA",
      minCompensation: 37000,
      maxCompensation: 44400,
      compensationType: "PAID",
      feeType: "FREE",
      isPaid: false,
      sourceName: "IIT Indore Official Career Notice (PDF)",
      officialSourceUrl: "https://www.iiti.ac.in/uploads/career/2026/Nov/4d9be72f8d73e2843f30171bbdb2695a.pdf",
      eligibility: "1st Division B.E./B.Tech or M.E./M.Tech/M.S. in CS/ECE/related; max age 32",
      lastVerifiedAt: new Date("2026-12-06T12:00:00.000Z"),
    },
  },
  {
    slug: "nimblux-junior-research-fellow-machine-learning-for-battery-microscopy",
    note: "IIT Indore official PDF confirms ₹37,000/month + HRA",
    data: {
      stipend: "₹37,000 / month + HRA",
      minCompensation: 37000,
      compensationType: "PAID",
      feeType: "FREE",
      isPaid: false,
      sourceName: "IIT Indore Official Career Notice (PDF)",
      officialSourceUrl: "https://www.iiti.ac.in/uploads/career/2026/Nov/377552aa6446d8ecf0afaf8e211fb08a.pdf",
      eligibility: "M.Sc. Chemistry/Chemical Sciences or 4-year degree with GATE/NET; max age 32",
      lastVerifiedAt: new Date("2026-12-06T12:00:00.000Z"),
    },
  },
  {
    slug: "nimblux-junior-research-fellow-satellite-data-and-forest-biomass",
    note: "IIT Indore official PDF confirms ₹37,000/month + 20% HRA",
    data: {
      stipend: "₹37,000 / month + 20% HRA",
      minCompensation: 37000,
      maxCompensation: 44400,
      compensationType: "PAID",
      feeType: "FREE",
      isPaid: false,
      sourceName: "IIT Indore Official Career Notice (PDF)",
      officialSourceUrl: "https://www.iiti.ac.in/uploads/career/2026/Dec/d4a12163f70dab4bfece04a3ed9739fa.pdf",
      eligibility: "PG in Remote Sensing / Signal Processing / Space / Env. Engg. (or Physics + GATE); max age 35",
      lastVerifiedAt: new Date("2026-12-06T12:00:00.000Z"),
    },
  },
  {
    slug: "nimblux-application-developer-cloud-fullstack",
    note: "IBM Careers salary is 'Not Discloser' and registration is free; normalize to NOT_DISCLOSED",
    data: {
      salary: "Not disclosed",
      compensationType: "NOT_DISCLOSED",
      feeType: "FREE",
      isPaid: false,
      sourceName: "IBM Careers Official Portal",
      officialSourceUrl: "https://careers.ibm.com/en_US/careers/JobDetail?jobId=130739",
      eligibility: "Bachelor's/Master's degree; 5–10 years full-stack & cloud development experience",
      lastVerifiedAt: new Date("2026-12-06T12:00:00.000Z"),
    },
  },
  {
    slug: "data-scientist-gen-ai",
    note: "Recro listing via WhatJobs aggregator has 'Not-Disclosed' salary and Hybrid/Onsite mode; flag unverified for primary source check",
    data: {
      salary: "Not disclosed",
      compensationType: "NOT_DISCLOSED",
      feeType: "FREE",
      isPaid: false,
      mode: "HYBRID",
      verified: false,
      sourceName: "WhatJobs Aggregator Mirror (Unverified — verify Recro official careers)",
      eligibility: "4–10 years applied AI/ML experience in PyTorch/TensorFlow & generative models",
      lastVerifiedAt: new Date("2026-12-06T12:00:00.000Z"),
    },
  },
  {
    slug: "course",
    note: "Paid résumé course lacks syllabus/curriculum, clear currency label, and verified host details; unfeature & mark unverified",
    data: {
      feeType: "PAID",
      isPaid: true,
      price: "₹199",
      currency: "INR",
      verified: false,
      featured: false,
      lastVerifiedAt: new Date("2026-12-06T12:00:00.000Z"),
    },
  },
  {
    slug: "nimblux-hdfc-bank-parivartan-ecss-scholarship-for-undergraduate-students-202627",
    note: "HDFC Parivartan specifies ₹30k general UG / ₹50k professional UG; set PAID compensationType",
    data: {
      compensationType: "PAID",
      minCompensation: 30000,
      maxCompensation: 50000,
      feeType: "FREE",
      isPaid: false,
      sourceName: "HDFC Bank Parivartan ECSS Official Portal",
      officialSourceUrl: "https://www.parivartanecss.com/",
      lastVerifiedAt: new Date("2026-12-06T12:00:00.000Z"),
    },
  },
  {
    slug: "reliance-foundation-undergraduate-scholarships",
    note: "Scholarship grant up to ₹2,00,000 over degree; entry fee is free (fix legacy isPaid=true)",
    data: {
      stipend: "Up to ₹2,00,000 total grant",
      minCompensation: 200000,
      compensationType: "PAID",
      feeType: "FREE",
      isPaid: false,
      sourceName: "Reliance Foundation Scholarships Portal",
      officialSourceUrl: "https://scholarshipportal.reliancefoundation.org/RegisterScholar#ug",
      eligibility: "1st-year UG students (2026–27), household income below ₹15 lakh",
      lastVerifiedAt: new Date("2026-12-06T12:00:00.000Z"),
    },
  },
  {
    slug: "microsoft-copilot-ambassador",
    note: "Add explicit rolling eligibility summary and source name",
    data: {
      feeType: "FREE",
      isPaid: false,
      sourceName: "Microsoft Copilot Official Campus Program",
      officialSourceUrl: "https://www.microsoft.com/en-us/microsoft-copilot/for-individuals/copilot-student-ambassador?form=MY02P9",
      eligibility: "Full-time students at affiliated 4-year universities (all majors); rolling review",
      lastVerifiedAt: new Date("2026-12-06T12:00:00.000Z"),
    },
  },
  {
    slug: "nimblux-dst-inspire-scholarship-for-higher-education-2025-class-xii-cohort",
    note: "Official cutoff is Dec 7, 2026 11:59 PM IST and provides ₹5,000/month + mentorship grant",
    data: {
      deadline: new Date("2026-12-07T18:29:59.000Z"),
      stipend: "₹5,000 / month + mentorship grant",
      minCompensation: 5000,
      compensationType: "PAID",
      feeType: "FREE",
      eligibility: "Class XII 2025 basic/natural sciences cohort (not 2026 cohort)",
      sourceName: "DST INSPIRE Official Government Portal",
      officialSourceUrl: "https://online-inspire.gov.in/Account/OpenDocument?documentId=5130603#page=2",
      lastVerifiedAt: new Date("2026-12-06T12:00:00.000Z"),
    },
  },
  {
    slug: "nimblux-commonwealth-shared-scholarships-202728",
    note: "Official cutoff is Dec 8, 2026 4:00 PM GMT / 9:30 PM IST",
    data: {
      deadline: new Date("2026-12-08T16:00:00.000Z"),
      feeType: "FREE",
      eligibility: "Indian citizens applying for eligible UK taught Master's; separate admission required",
      sourceName: "Commonwealth Scholarship Commission (UK Govt)",
      officialSourceUrl: "https://cscuk.fcdo.gov.uk/scholarships/commonwealth-shared-scholarships-applications/",
      lastVerifiedAt: new Date("2026-12-06T12:00:00.000Z"),
    },
  },
  {
    slug: "nimblux-uidai-delhi-technical-internship",
    note: "Circular hosted on third-party PDF mirror (tnjobzone.com); flag unverified pending direct uidai.gov.in check",
    data: {
      verified: false,
      sourceName: "Third-party circular mirror (tnjobzone — confirm on career.uidai.gov.in)",
      officialSourceUrl: "https://www.tnjobzone.com/wp-content/uploads/2026/11/Internship_at_UIDAI_RO_Delhi_2026.pdf#page=2",
      lastVerifiedAt: new Date("2026-12-06T12:00:00.000Z"),
    },
  },
  {
    slug: "nimblux-bangpypers-dataart-python-and-ai-meetup",
    note: "Notice states RSVP closes Dec 12, 2026 9:30 AM IST; event runs 10:30 AM–2:30 PM IST",
    data: {
      deadline: new Date("2026-12-12T04:00:00.000Z"),
      startDate: new Date("2026-12-12T05:00:00.000Z"),
      endDate: new Date("2026-12-12T09:00:00.000Z"),
      eligibility: "Open to Python & AI students and developers (RSVP mandatory)",
      sourceName: "BangPypers Meetup Official Event Page",
      officialSourceUrl: "https://www.meetup.com/bangpypers/events/312819341/",
      lastVerifiedAt: new Date("2026-12-06T12:00:00.000Z"),
    },
  },
  {
    slug: "nimblux-aaif-chennai-meetup-ai-agents-made-simple",
    note: "Event runs Dec 12, 2026 10 AM–1 PM IST; organizer does not state a fee (clear legacy Free default)",
    data: {
      startDate: new Date("2026-12-12T04:30:00.000Z"),
      endDate: new Date("2026-12-12T07:30:00.000Z"),
      registrationFee: null,
      feeType: "NOT_DISCLOSED",
      isPaid: false,
      eligibility: "Students and builders interested in AI agents (host approval required)",
      sourceName: "Luma Official Event Page (AAIF Chennai)",
      officialSourceUrl: "https://luma.com/5o0q8dvk",
      lastVerifiedAt: new Date("2026-12-07T12:00:00.000Z"),
    },
  },
  {
    slug: "nimblux-junior-research-fellow-sustainable-ai-and-deep-learning-iit-mandi",
    note: "IIT Mandi official ANRF JRF PDF confirms ₹37,000/month + applicable HRA (no fee stated on notice)",
    data: {
      stipend: "₹37,000 / month + applicable HRA",
      minCompensation: 37000,
      maxCompensation: null,
      compensationType: "PAID",
      feeType: "NOT_DISCLOSED",
      registrationFee: null,
      isPaid: false,
      sourceName: "IIT Mandi Official Recruitment Notice (PDF)",
      officialSourceUrl: "https://iitmandi.ac.in/recruitment/Advertisement_Parimala_ANRF_2026.pdf",
      eligibility: "Indian nationals with relevant B.E./B.Tech & GATE qualification; M.Tech preferred",
      lastVerifiedAt: new Date("2026-12-07T12:00:00.000Z"),
    },
  },
  {
    slug: "nimblux-it-technical-engineer-tata-memorial-hospital-site-contractor-walk-in",
    note: "Tata Memorial / A-1 Facility official walk-in circular confirms ₹30,000–₹40,000/month (no fee stated on notice)",
    data: {
      salary: "₹30,000–₹40,000 / month",
      minCompensation: 30000,
      maxCompensation: 40000,
      compensationType: "PAID",
      feeType: "NOT_DISCLOSED",
      registrationFee: null,
      isPaid: false,
      sourceName: "Tata Memorial Centre / A-1 Facility Walk-In Notice (PDF)",
      officialSourceUrl: "https://tmc.gov.in/postmaster/DownloadFile?FileId=2707",
      eligibility: "Diploma/Engineering graduate (>=50%) + 1 yr exp, or Graduate + 6-month Hardware/Networking cert + 2 yrs exp; max age 40",
      lastVerifiedAt: new Date("2026-12-07T12:00:00.000Z"),
    },
  },
  {
    slug: "nimblux-the-1212-meetup-pydelhi-ilug-d-rust-delhi-and-elixir-delhi",
    note: "No separate RSVP cutoff published; event runs Dec 12, 10 AM–3 PM IST",
    data: {
      startDate: new Date("2026-12-12T04:30:00.000Z"),
      endDate: new Date("2026-12-12T09:30:00.000Z"),
      eligibility: "Open to all students and developers, including beginners",
      sourceName: "Commudle Official Community Event Page",
      officialSourceUrl: "https://www.commudle.com/communities/pydelhi/events/the-12-12-meetup-pydelhi-x-ilug-d-x-rust-delhi-x-elixir-delhi",
      lastVerifiedAt: new Date("2026-12-06T12:00:00.000Z"),
    },
  },
  {
    slug: "nimblux-bengaluru-wordpress-december-meetup-ai-business-and-e-commerce",
    note: "No separate RSVP cutoff published; event runs Dec 12, 3 PM–5:30 PM IST",
    data: {
      startDate: new Date("2026-12-12T09:30:00.000Z"),
      endDate: new Date("2026-12-12T12:00:00.000Z"),
      eligibility: "Open RSVP (limited seating on Meetup)",
      sourceName: "Meetup Official Event Page",
      officialSourceUrl: "https://www.meetup.com/bengaluruwordpress/events/317606744/",
      lastVerifiedAt: new Date("2026-12-06T12:00:00.000Z"),
    },
  },
  {
    slug: "nimblux-hyderabad-postgresql-user-group-meetup",
    note: "No separate RSVP cutoff published; event runs Dec 18, 2:30 PM–6:30 PM IST",
    data: {
      startDate: new Date("2026-12-18T09:00:00.000Z"),
      endDate: new Date("2026-12-18T13:00:00.000Z"),
      eligibility: "PostgreSQL enthusiasts & developers (host approval required)",
      sourceName: "Luma Official Event Page",
      officialSourceUrl: "https://luma.com/11mrxsh8",
      lastVerifiedAt: new Date("2026-12-06T12:00:00.000Z"),
    },
  },
  {
    slug: "nimblux-datahub-india-bengaluru-meetup",
    note: "No separate RSVP cutoff published; event begins Dec 18, 1:30 PM IST",
    data: {
      startDate: new Date("2026-12-18T08:00:00.000Z"),
      endDate: new Date("2026-12-18T12:30:00.000Z"),
      eligibility: "Data/AI builders (host approval required; venue shared post-approval)",
      sourceName: "Luma Official Event Page",
      officialSourceUrl: "https://luma.com/datahub-hxgx",
      lastVerifiedAt: new Date("2026-12-06T12:00:00.000Z"),
    },
  },
  {
    slug: "nimblux-software-architects-bangalore-december-meetup",
    note: "No separate RSVP cutoff published; event runs Dec 19, 10 AM–4 PM IST",
    data: {
      startDate: new Date("2026-12-19T04:30:00.000Z"),
      endDate: new Date("2026-12-19T10:30:00.000Z"),
      eligibility: "Developers and architecture learners via Meetup RSVP",
      sourceName: "Meetup Official Event Page",
      officialSourceUrl: "https://www.meetup.com/softwarearchitectsbangalore/events/317478246/",
      lastVerifiedAt: new Date("2026-12-06T12:00:00.000Z"),
    },
  },
  {
    slug: "nimblux-enterprise-ai-meetup-december-edition-aicamp",
    note: "No separate RSVP cutoff published; event runs Dec 19, 10 AM–1 PM IST",
    data: {
      startDate: new Date("2026-12-19T04:30:00.000Z"),
      endDate: new Date("2026-12-19T07:30:00.000Z"),
      eligibility: "Developers and students interested in Enterprise AI (RSVP mandatory)",
      sourceName: "AICamp Official Event Page",
      officialSourceUrl: "https://www.aicamp.ai/event/eventdetails/W2026121821",
      lastVerifiedAt: new Date("2026-12-06T12:00:00.000Z"),
    },
  },
  {
    slug: "nimblux-computer-science-summer-internship-2027-chennai-mathematical-institute",
    note: "Explicitly preserve 'amount not stated' fellowship without fabricating rupees",
    data: {
      eligibility: "UG/PG students with strong programming (typically post-2nd year); food excluded",
      sourceName: "CMI Official Internships Portal",
      officialSourceUrl: "https://www.cmi.ac.in/admissions/internships.php",
      lastVerifiedAt: new Date("2026-12-06T12:00:00.000Z"),
    },
  },
  {
    slug: "nimblux-ai-quiz-from-prompts-to-predictions",
    note: "Sync eligibility & source metadata on native quiz listing without altering Jan 1 cutoff / Jan 3 slot",
    data: {
      eligibility: "Beginner-friendly — open to all students & learners; no coding or prior AI experience required",
      sourceName: "NIMBLUX Native Assessment",
      lastVerifiedAt: new Date("2026-12-06T12:00:00.000Z"),
    },
  },
];

async function main() {
  console.log(`Mode: ${applyMode ? "APPLY (WRITING DB)" : "DRY-RUN (READ-ONLY)"}`);
  let matched = 0;
  let updated = 0;

  for (const patch of PATCHES) {
    const existing = await prisma.opportunity.findUnique({
      where: { slug: patch.slug },
      select: {
        id: true,
        slug: true,
        stipend: true,
        salary: true,
        price: true,
        compensationType: true,
        feeType: true,
        isPaid: true,
        verified: true,
        featured: true,
        deadline: true,
      },
    });

    if (!existing) {
      console.warn(`[MISSING] ${patch.slug}`);
      continue;
    }

    matched++;
    console.log(`[${applyMode ? "UPDATE" : "PLAN"}] ${patch.slug} — ${patch.note}`);
    if (applyMode) {
      await prisma.opportunity.update({
        where: { id: existing.id },
        data: patch.data,
      });
      updated++;
    }
  }

  console.log(`Summary: matched=${matched}/${PATCHES.length}, updated=${updated}`);
}

main()
  .catch((err) => {
    console.error(err?.message || "Reconciliation failed");
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
