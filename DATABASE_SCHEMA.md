# NIMBLUX 2.0 — Database Schema Documentation

**Engine:** PostgreSQL (`prisma/schema.prisma`, Prisma Client v5.22.0)  
**Canonical Migration File:** `prisma/migrations/20261206120000_nimblux_2_0_extensions/migration.sql`  
**Preservation Status:** Purely additive backward-compatible extension preserving all existing users (`236`), opportunities (`159`), certificates (`626` `IssuedCertificate` + legacy/hackathon certificates), events, hackathons, gallery albums/photos, and audit logs.

---

## 1. Core Existing Tables (Preserved & Extended)

- `User`: Student, Organizer, and Admin accounts.
  - **2.0 Extensions:** `currentCourse`, `preferredCategories`, `preferredLocations`, `careerGoals`, `projectLinks`, `aiConsent`, `resumeStorageConsent`, `referralCode` (unique), `referredByCode`, `pointsBalance`.
- `Opportunity`: Unified listing model for Internships, Jobs, Hackathons, Scholarships, Fellowships, Workshops, Events, Competitions, and Courses.
  - **2.0 Extensions:** `compensationType` (`PAID` | `UNPAID` | `NOT_DISCLOSED`), `feeType` (`FREE` | `PAID` | `NOT_DISCLOSED`), `subcategory`, `preferredSkills`, `academicYear`, `graduationYear`, `deadlineTimezone`, `openingDate`, `decisionDate`, `teamParticipation`, `teamMin`, `teamMax`, `selectionProcess`, `applicationInstructions`, `officialSourceUrl`, `roundFeesJson`, `customFormSchema`, `organizationId`.
- `OpportunityApplication`: Native applications and optional student-reported external tracking.
  - **2.0 Extensions:** `statusSource` (`NATIVE` | `EXTERNAL_SELF_REPORTED`), `externalAppliedAt`, `decisionExpectedAt`, `formAnswers`, plus relational `statusHistory`.
- Preserved models untouched in data semantics: `Bookmark`, `Notification`, `Report`, `Event`, `Category`, `Hackathon`, `HackathonTrack`, `HackathonPrize`, `HackathonRegistration`, `HackathonTeam`, `HackathonTeamMember`, `HackathonSubmission`, `HackathonJudgingCriterion`, `HackathonJudge`, `HackathonScore`, `HackathonAnnouncement`, `HackathonSponsor`, `HackathonWinner`, `HackathonCertificate`, `OpportunityRegistration`, `OpportunityAnnouncement`, `Certificate`, `EmailVerification`, `VerificationAttempt`, `NewsletterSubscriber`, `BlogPost`, `PasswordResetToken`, `AdminAuditLog`, `SavedSearch`, `OpportunityView`, `DeadlineReminder`, `AnalyticsEvent`, `GalleryAlbum`, `GalleryPhoto`, `CertificateTemplate`, `IssuedCertificate`, `CertificateAuditLog`, `CertificateBatch`, `CertificateAsset`, `CertificateCorrectionRequest`.

---

## 2. Net-New NIMBLUX 2.0 Tables

| Table | Purpose | Key Indexes / Uniques |
|---|---|---|
| `FeatureFlag` | Runtime phased rollout controls + optional env gating | `key` (`@unique`) |
| `Organization` / `OrganizationMember` | Multi-member organization workspaces & RBAC (`OWNER`, `ADMIN`, `REVIEWER`, `COORDINATOR`, `ANALYST`) | `slug` (`@unique`), `(organizationId, userId)` |
| `CustomFormTemplate` | Reusable organizer custom screening templates | `ownerId` |
| `ApplicationStatusHistory` | Immutable timeline events for native & external status transitions | `(applicationId, createdAt)` |
| `StudentResume` / `ResumeAnalysis` | Private resume storage, extracted text & role-based analyses | `(userId, isPrimary)`, `(userId, createdAt)` |
| `AiConversation` / `AiUsageLog` / `CareerRoadmap` | Independent NIMBLUX AI persistence, daily quota tracking, and career plans | `(userId, updatedAt)`, `(userId, createdAt)` |
| `EmailJob` | Tracked transactional SMTP jobs with `idempotencyKey` and user opt-out handling | `idempotencyKey` (`@unique`), `(status, createdAt)` |
| `PointTransaction` / `ReferralAttribution` | Validated student point ledger & non-self-referral attribution | `referredUserId` (`@unique`), `(userId, createdAt)` |
| `AmbassadorApplication` / `StudentProject` / `PartnerInquiry` | Campus ambassador intake, public project showcase, partner inquiries | `userId` / `slug` (`@unique`), `(status, featured)` |
| `PaymentOrder` / `Subscription` | Billing & subscription data model behind `PAYMENTS_ENABLED` flag | `providerOrderId` (`@unique`), `(userId, status)` |
