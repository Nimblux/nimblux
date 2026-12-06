# NIMBLUX 2.0 — Independent AI Architecture (`NIMBLUX AI`)

**Strict Independence Policy:** All AI logic, matching engines, resume parsing, storage, prompt sanitization, usage quotas, and UI experiences reside exclusively inside NIMBLUX (`src/lib/ai/*`, `/api/ai/*`, `/ai`) with zero dependency, redirect, token sharing, or data exchange with CareerLense or any external career platform.

---

## 1. Architectural Pillars

1. **Deterministic Explainable Matching Engine (`src/lib/ai/matching.ts`):**
   - **Mandatory Eligibility Gates (Hard Constraints):** Evaluated before scoring. If an opportunity is expired, unapproved, restricts education level (`HIGH_SCHOOL` / `UG` / `PG` / `PHD` / `WORKING_PRO`), restricts graduation year cohort, or requires senior experience mismatched with student profile, `eligible = false`, `score = 0`, and explicit `failedGates[]` explain why.
   - **Category-Specific Weight Profiles:** Distinct weight distributions (`INTERNSHIP`, `JOB`, `HACKATHON`, `SCHOLARSHIP`, `FELLOWSHIP`, `WORKSHOP`, `DEFAULT`) balance skills, domain interests, work mode/location, academic fit, and fee/compensation access.
   - **Fairness Invariants:** Matching ignores protected or bias-prone metadata (names, gender, photos, college prestige tiers). Verified by `56+` labeled test cases in `tests/ai-matching.test.ts` with `0` mandatory gate violations.

2. **Private Resume Vault & Deterministic Analyzer (`src/lib/ai/resume.ts`):**
   - Extracts readable text server-side from `.txt`, `.md`, `.docx` (`word/document.xml` via `jszip`), and `.pdf` uploads up to 4 MB, or pasted text.
   - Enforces `user.resumeStorageConsent` and defaults visibility to `PRIVATE` (`visibility: "PRIVATE" | "APPLICATIONS_ONLY"`).
   - Evaluates section completeness, quantified impact indicators, action verbs, length balance, and target role keyword gaps honestly without fabricating ATS pass guarantees.

3. **Provider Abstraction, Privacy & Quotas (`src/lib/ai/provider.ts`, `src/lib/ai/sanitize.ts`):**
   - `stripPiiFromText` redacts email addresses, phone numbers, and secret token patterns; `sanitizePromptInput` neutralizes injection delimiters before any optional external LLM call.
   - Enforces per-user daily quotas (`50` runs/day) persisted via `AiUsageLog`.
   - `LOCAL_DETERMINISTIC` engine runs cleanly offline with zero external API keys; optional `GEMINI_API_KEY` or `OPENAI_API_KEY` adapters activate only when configured AND `AI_EXTERNAL_LLM` feature flag is enabled.
