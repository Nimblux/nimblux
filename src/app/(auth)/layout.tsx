import type { Metadata } from "next";

// Auth pages must never be indexed (login was showing in Google results).
// They stay crawlable in robots.ts so Google can read this noindex and drop them.
export const metadata: Metadata = {
  robots: { index: false, follow: true },
};

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
