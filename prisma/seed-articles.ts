import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding initial high-value student editorial guides and articles...");

  const articles = [
    {
      slug: "how-to-find-internships-without-experience",
      title: "How to Land a Technical Internship in India Without Prior Experience",
      excerpt:
        "A practical, tested roadmap for 1st, 2nd, and 3rd-year engineering students. Learn how to build deployable production projects, reach out to startup founders ethically, and leverage open-source contributions to land your first paid role.",
      category: "internships",
      tags: "Internships, Career Guide, Fresher, Remote Work, India",
      readingTimeMin: 8,
      authorName: "NIMBLUX Editorial Team",
      authorRole: "Technical Career Research Desk",
      status: "PUBLISHED",
      publishedAt: new Date("2025-01-15T00:00:00.000Z"),
      isFeatured: true,
      metaTitle: "How to Land a Tech Internship Without Experience | NIMBLUX Guide",
      metaDescription:
        "Step-by-step blueprint for college students looking for their first software or tech internship in India. Portfolio projects, cold emailing, and GitHub strategies.",
      content: `## The Cold-Start Problem in Student Careers

Every undergraduate computer science student encounters the same paradox: *companies demand prior internship experience before hiring an intern, but you cannot acquire experience without someone offering you your first chance.*

This guide breaks down how to bypass traditional entry barriers by demonstrating **proof of work** rather than relying on a blank resume.

---

## 1. Stop Building Generic Tutorial Clones

The single biggest mistake college applicants make is listing clones from video tutorials:
- To-do list applications
- Weather forecast apps using public API keys
- Basic Netflix / Amazon UI clones with static dummy JSON

Recruiters and engineering managers glance at hundreds of resumes per week. When they see another standard tutorial clone, they immediately deduce that the candidate merely followed someone else's keystrokes without understanding architecture, state management, or failure modes.

### What to Build Instead: The 'Problem First' Principle
Choose a real, constrained problem that exists in your immediate environment:
1. **Campus Club Automations**: Build a Discord or Telegram bot that aggregates campus event announcements with webhook triggers.
2. **Data Aggregators & Dashboards**: Create an interactive tracker for local public transport, electricity outage predictions, or campus mess menus with real user feedback.
3. **Developer Tools**: Build a lightweight CLI tool in Go or Node.js that formats markdown, compresses image files, or validates API schemas.

---

## 2. Deploy Live with Public Code & Documentation

Code that only runs on \`localhost\` does not exist to a recruiter. Every single project on your resume must satisfy three non-negotiables:
1. **Live Production URL**: Hosted on Vercel, Netlify, Railway, or Render with custom domain or clean subdomain.
2. **Exemplary GitHub README**: Include architecture diagrams, demo GIFs, tech stack justifications, environment configuration instructions, and API documentation.
3. **Test Coverage & CI/CD**: A basic GitHub Action workflow demonstrating that your tests compile and pass on pull requests.

---

## 3. The 3-Tier Outreach Strategy

Instead of spamming the "Easy Apply" button on thousands of generic job aggregators where 5,000 applicants compete for one opening:

### Tier A: Early-Stage Startups (Seed to Series A)
Founders and engineering leads at early-stage startups are constantly looking for hungry builders. Find companies funded in recent rounds on platforms like Y Combinator, Techstars, or Indian startup registries.

### Tier B: Open-Source Contributions
Pick an active library or tool you personally use. Review their GitHub repository's \`good-first-issue\` labels. Submit bug fixes, documentation clarity improvements, and unit tests. Public merged pull requests are verifiable evidence of your ability to navigate large unfamiliar codebases.

### Tier C: Thoughtful Direct Outreach
Draft a concise, personalized cold email or LinkedIn message directly to an Engineering Manager or CTO:
- State what you built and how it relates to their current product challenge.
- Share a short 60-second Loom video or live URL.
- Propose one specific improvement you could implement for their product during a 3-month internship.

---

## Frequently Asked Questions

### Can 1st and 2nd-year students land internships?
Yes. Modern remote-first startups and product companies prioritize proven skill, curiosity, and code quality over academic degree year.

### Should I accept unpaid internships?
NIMBLUX strictly discourages unpaid labor where commercial value is delivered to an employer. Genuine educational apprenticeships must provide structured mentorship and appropriate compensation. Check our [Paid Internships](/paid-internships) directory for verified opportunities.
`,
    },
    {
      slug: "how-to-prepare-for-your-first-hackathon",
      title: "The Engineering Student's Guide to Winning Your First Hackathon",
      excerpt:
        "From brainstorming a defensible problem statement to building a working MVP in 36 hours and pitching to senior industry judges: the battle-tested hackathon framework.",
      category: "hackathons",
      tags: "Hackathons, Web3, AI, Team Building, Pitching",
      readingTimeMin: 7,
      authorName: "NIMBLUX Editorial Team",
      authorRole: "Hackathon Strategy Desk",
      status: "PUBLISHED",
      publishedAt: new Date("2025-01-20T00:00:00.000Z"),
      isFeatured: true,
      metaTitle: "How to Win Your First Hackathon: Complete Guide | NIMBLUX",
      metaDescription:
        "The complete student playbook for hackathon success. Team balance, MVP scoping, time management, and judging pitch strategies.",
      content: `## Why Hackathons Accelerate Your Career

Hackathons are the fastest way to turn theoretical computer science into production reality. Within 24 to 48 hours, you prototype a solution, learn new frameworks under intense deadlines, and present directly to engineering leaders and venture investors.

---

## Phase 1: Team Formation & Role Distribution

A balanced team of four is significantly more effective than four generalist programmers trying to do the same task simultaneously:

| Role | Primary Responsibilities | Ideal Tools |
| :--- | :--- | :--- |
| **Frontend Architect** | Visual polish, user flow, responsive UI | Next.js, Tailwind CSS, Lucide |
| **Backend & Systems** | API design, database schemas, integrations | PostgreSQL, Prisma, Express/FastAPI |
| **AI / Domain Specialist** | ML pipeline, LLM prompts, vector embeddings | LangChain, HuggingFace, Gemini API |
| **Product & Pitch Lead** | Problem validation, demo slide deck, timing | Figma, Pitch, Loom |

---

## Phase 2: Ideation & Scoping the MVP

The most frequent reason hackathon teams fail to finish is **scope creep**. They attempt to build a full multi-tenant SaaS application in 36 hours.

### The 'One Killer Flow' Rule
Judges test your project for roughly 3 to 5 minutes. Do not spend time building login screens, password resets, or user profile settings unless the authentication mechanism itself is the core innovation.

Focus entirely on **one complete, flawless user interaction**:
1. User provides an input or triggers an action.
2. The core system processes the request through your algorithmic pipeline.
3. The interface renders an impressive, immediate visual output.

---

## Phase 3: The 3-Minute Winning Pitch

Judges evaluate dozens of projects back-to-back. Structure your pitch strictly around this formula:

1. **The Hook (30s)**: State the problem with a compelling real-world example or startling statistic.
2. **The Solution (30s)**: High-level overview of what your product does differently.
3. **Live Demonstration (90s)**: Never show slides when you can show working code. Click the button, show the output, and highlight your architecture.
4. **Technical Architecture & Future Roadmap (30s)**: Briefly describe your tech stack and next deployment milestones.

---

## Discover Active Hackathons
Check out verified collegiate and national competitions on the [NIMBLUX Hackathons Directory](/hackathons) or filter for [Online Hackathons](/online-hackathons).
`,
    },
    {
      slug: "how-to-write-an-internship-resume",
      title: "How to Write a Software Engineering Internship Resume in 2026",
      excerpt:
        "ATS-friendly formatting, action-oriented bullet points, quantifiable project impact metrics, and what tech recruiters actually look for in student resumes.",
      category: "career",
      tags: "Resume, Career, Software Engineering, ATS, Interviews",
      readingTimeMin: 6,
      authorName: "NIMBLUX Editorial Team",
      authorRole: "Career Advisory Desk",
      status: "PUBLISHED",
      publishedAt: new Date("2025-01-25T00:00:00.000Z"),
      isFeatured: false,
      metaTitle: "Software Engineering Internship Resume Guide 2026 | NIMBLUX",
      metaDescription:
        "How to craft an ATS-compliant tech internship resume. Action verbs, quantifiable metrics, project descriptions, and common pitfalls to avoid.",
      content: `## The 6-Second Resume Review

Tech recruiters receive hundreds of applications for entry-level roles. Eye-tracking studies confirm that initial human screenings average between 6 and 10 seconds. Your resume must immediately communicate clarity, technical competence, and concrete execution.

---

## Essential Layout Rules

1. **Strict 1-Page Limit**: Undergraduates with fewer than 5 years of industry experience should never exceed a single page.
2. **Standard Section Hierarchy**:
   - Header (Name, Email, Phone, City, GitHub, LinkedIn, Portfolio)
   - Technical Skills (Languages, Frameworks, Developer Tools, Databases)
   - Projects (3 featured technical builds with live links)
   - Education (Degree, College, Graduation Year, CGPA if above 8.0/10)
   - Leadership & Hackathons (Awards, Community Roles)
3. **Clean Typography**: Single-column layout. Avoid multi-column visual templates with progress bars or percentage ratings for programming languages.

---

## The Google XYZ Formula for Bullet Points

Every bullet point describing a project or past internship should follow Laszlo Bock's classic framework:

> *"Accomplished [X], as measured by [Y], by doing [Z]."*

### Weak Examples vs Strong Examples

* **Weak**: "Built a web app using React and Node.js for student notes."
* **Strong**: "Architected a full-stack note-taking platform serving 400+ active students, reducing query latency by 45% through Redis caching and PostgreSQL indexing."

* **Weak**: "Worked on machine learning model for image classification."
* **Strong**: "Trained and deployed a ResNet-50 vision classifier achieving 92.4% validation accuracy on 15,000 medical scans with real-time FastAPI inference."

---

## Technical Skills Categorization

Organize your skills so scanning software and human reviewers can quickly assess your profile:
- **Languages**: TypeScript, Python, C++, Go, SQL
- **Frameworks & Libraries**: Next.js, React, Node.js, Express, Tailwind CSS
- **Databases & Cloud**: PostgreSQL, Redis, MongoDB, Supabase, AWS S3
- **Tools & Workflow**: Git, Docker, Postman, Linux, GitHub Actions
`,
    },
    {
      slug: "how-to-build-a-student-portfolio",
      title: "How to Build a High-Impact Developer Portfolio That Gets You Hired",
      excerpt:
        "Why generic portfolio websites fail to impress hiring managers, and how to build 3 deep production-grade systems that demonstrate real engineering maturity.",
      category: "guides",
      tags: "Portfolio, GitHub, Web Development, Full-Stack, Projects",
      readingTimeMin: 7,
      authorName: "NIMBLUX Editorial Team",
      authorRole: "Technical Mentorship Lead",
      status: "PUBLISHED",
      publishedAt: new Date("2025-02-01T00:00:00.000Z"),
      isFeatured: false,
      metaTitle: "How to Build a Student Developer Portfolio That Hires | NIMBLUX",
      metaDescription:
        "Move past portfolio templates. Build full-stack projects with real users, clean architecture, and technical depth that standout to recruiters.",
      content: `## The Problem with Modern Developer Portfolios

Most student developer portfolios are visually slick but technically hollow. They feature flashy 3D canvas animations and colorful skills sliders, yet when an engineering interviewer inspects the linked GitHub repositories, they find empty commits and incomplete tutorials.

A portfolio is not an art gallery—it is **technical proof of work**.

---

## The Rule of 3 Deep Projects

Instead of listing 10 superficial mini-apps, focus on 3 deeply built systems:

### Project 1: The Production Full-Stack Application
- **Characteristics**: Real relational database, user authentication (OAuth or secure session tokens), role-based permissions, transactional emails, and responsive UI.
- **Example**: A campus marketplace with item reservations, image upload pipelines via Cloudinary/S3, and automated status emails.

### Project 2: The Systems or Infrastructure Tool
- **Characteristics**: Focuses on performance, protocols, concurrency, or command-line utilities.
- **Example**: A custom HTTP server in C++ or Rust, a lightweight Redis clone in Go, or a distributed task queue with worker pools.

### Project 3: The Data or AI Integration System
- **Characteristics**: Integrates an external AI model or data ingestion pipeline to solve an analytical problem.
- **Example**: A semantic document search engine with pgvector embeddings, or a live sentiment tracker for financial filings.

---

## Code Quality Standards for Portfolio Projects

When an engineer inspects your GitHub repository, they look for:
1. **Meaningful Git Commit Messages**: Not "commit 1" or "fixed bug", but "feat: implement idempotent payment verification webhook".
2. **Proper Secrets Management**: Never commit \`.env\` files containing API keys or database connection strings. Use environment variables.
3. **Structured Repository Architecture**: Clean separation between controllers, business logic services, database models, and types.
`,
    },
    {
      slug: "top-tech-scholarships-indian-students",
      title: "Top Technology & Engineering Scholarships for Indian Students in 2025",
      excerpt:
        "Comprehensive guide to major corporate and foundation scholarships for undergraduate engineering students in India, including eligibility criteria and deadlines.",
      category: "scholarships",
      tags: "Scholarships, Engineering, Higher Education, Funding, India",
      readingTimeMin: 6,
      authorName: "NIMBLUX Editorial Team",
      authorRole: "Scholarship Research Desk",
      status: "PUBLISHED",
      publishedAt: new Date("2025-02-05T00:00:00.000Z"),
      isFeatured: false,
      metaTitle: "Tech & Engineering Scholarships for Indian Students 2025 | NIMBLUX",
      metaDescription:
        "Discover corporate and merit-based tech scholarships in India: Google Generation, Reliance Foundation, Adobe India, and more.",
      content: `## Financing Your Engineering Education

Higher education in engineering and technology carries significant tuition and living costs. Fortunately, global technology corporations and philanthropic foundations offer substantial merit- and need-based financial awards for Indian collegiate students.

---

## 1. Google Generation Scholarship (APAC)
- **Target Audience**: Women undergraduate students in Computer Science, Computer Engineering, or related technical fields.
- **Award**: $2,500 USD tuition grant, plus access to Google developer mentorship programs.
- **Key Criteria**: Strong academic record, demonstrated passion for computer science, and leadership in advancing diversity in technology.

## 2. Reliance Foundation Undergraduate Scholarship
- **Target Audience**: 1st-year undergraduate students enrolled in full-time degree programs across India.
- **Award**: Up to ₹2,00,000 across degree duration.
- **Key Criteria**: Aptitude test score, academic performance, and household income eligibility.

## 3. Adobe India Women-in-Technology Scholarship
- **Target Audience**: Female engineering students completing 3rd or 4th year B.Tech/M.Tech degrees.
- **Award**: Full tuition assistance, opportunity for an internship at Adobe India, and executive mentorship.

## 4. Nutanix Heart Women in Technology Scholarship
- **Target Audience**: Female students globally, including India, pursuing computer engineering.
- **Award**: Merit-based tuition aid toward academic fees.

---

## How to Prepare a Standout Scholarship Application

1. **Statement of Purpose (SOP)**: Focus on why you chose technology and how your projects create social or educational impact.
2. **Community Leadership**: Highlight peer mentoring, open-source workshop conduction, or campus club initiatives.
3. **Early Application Preparation**: Gather verified transcripts, bonafide certificates, and recommendation letters well ahead of the deadline.

Discover open scholarship calls on our dedicated [Engineering Scholarships](/engineering-scholarships) hub.
`,
    },
    {
      slug: "open-source-programs-for-students-gsoc-alternatives",
      title: "Open-Source Programs for Students: Beyond GSoC (LFX, MLH & More)",
      excerpt:
        "Looking for paid open-source fellowships? Discover high-impact alternatives to Google Summer of Code, including Linux Foundation Mentorship, Major League Hacking, and Outreachy.",
      category: "guides",
      tags: "Open Source, GSoC, LFX, MLH Fellowship, Outreachy",
      readingTimeMin: 7,
      authorName: "NIMBLUX Editorial Team",
      authorRole: "Open Source Research Desk",
      status: "PUBLISHED",
      publishedAt: new Date("2025-02-10T00:00:00.000Z"),
      isFeatured: true,
      metaTitle: "Open Source Fellowships Beyond GSoC: LFX, MLH, Outreachy | NIMBLUX",
      metaDescription:
        "Explore student open-source fellowship opportunities beyond GSoC: Linux Foundation LFX, MLH Fellowship, Outreachy, and Hacktoberfest.",
      content: `## The Expanding Open-Source Fellowship Ecosystem

Google Summer of Code (GSoC) is world-renowned, but it is far from the only avenue for students to contribute to critical open-source software while receiving competitive stipends and global mentorship.

---

## 1. LFX Mentorship (Linux Foundation)
The Linux Foundation operates mentorship terms throughout the year (Spring, Summer, Fall) across key infrastructure technologies like Kubernetes, Hyperledger, Linux Kernel, and Envoy.
- **Term Duration**: 12 weeks full-time or 24 weeks part-time.
- **Stipend**: Tiered geographically (competitive stipend for Indian fellows).
- **Eligibility**: Open to aspiring developers worldwide.

## 2. MLH Fellowship (Major League Hacking)
A 12-week remote internship alternative supported by GitHub, Meta, and other tech leaders.
- **Tracks**: Software Engineering, Open Source, and Production Engineering / SRE.
- **Benefits**: Real-world open-source contributions, daily standups, and direct mentorship from senior engineers.

## 3. Outreachy
Outreachy provides 3-month paid internships to support diversity in open-source software.
- **Stipend**: $7,000 USD stipend plus $500 travel/conference grant.
- **Cadence**: Twice per year (May–August and December–March).

---

## How to Get Started in Open Source

1. **Familiarize with Git Fundamentals**: Rebase, interactive squash, fork workflows, and resolving merge conflicts cleanly.
2. **Review Contribution Guidelines**: Always read \`CONTRIBUTING.md\` and \`CODE_OF_CONDUCT.md\` in the target repository before filing issues or pull requests.
3. **Engage with Maintainers on Public Channels**: Join the organization's Discord, Slack, or mailing lists to discuss potential implementations before submitting massive unrequested changes.

Browse open cohorts and deadlines on our [Open-Source Programs](/open-source-programs) page.
`,
    },
  ];

  for (const article of articles) {
    const upserted = await prisma.blogPost.upsert({
      where: { slug: article.slug },
      update: article,
      create: article,
    });
    console.log(`✓ Seeded article: ${upserted.title} (${upserted.slug})`);
  }

  console.log("Seeding complete! 6 high-value editorial guides are now published.");
}

main()
  .catch((e) => {
    console.error("Error seeding articles:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
