import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import PublicShell from "@/components/layout/PublicShell";
import { GoogleAnalytics } from "@next/third-parties/google";
import { ThemeProvider } from "@/components/theme/ThemeProvider";
import { SessionAndBookmarkProvider } from "@/components/common/SessionAndBookmarkProvider";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

export const viewport: Viewport = {
  themeColor: "#090B0B",
  colorScheme: "dark",
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  metadataBase: new URL("https://www.nimblux.xyz"),
  title: {
    default: "NIMBLUX — Verified Internships, Hackathons, Scholarships & Student Opportunities",
    template: "%s | NIMBLUX",
  },
  description:
    "Find verified internships, hackathons, jobs and scholarships for students in India — eligibility, fees and deadlines clear before you apply.",
  authors: [{ name: "NIMBLUX Editorial & Verification Team", url: "https://www.nimblux.xyz" }],
  creator: "NIMBLUX",
  publisher: "NIMBLUX",
  openGraph: {
    type: "website",
    locale: "en_IN",
    url: "https://www.nimblux.xyz",
    title: "NIMBLUX — Your Next Big Opportunity Starts Here",
    description:
      "Discover verified internships, jobs, hackathons, scholarships and career opportunities — all in one place.",
    siteName: "NIMBLUX",
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        alt: "NIMBLUX — Technology • Innovation • Community",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "NIMBLUX — Your Next Big Opportunity Starts Here",
    description:
      "Discover verified internships, jobs, hackathons, scholarships and career opportunities — all in one place.",
    images: ["/og-image.png"],
    creator: "@joinimblux",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/icon.png", type: "image/png", sizes: "512x512" },
    ],
    shortcut: "/favicon.ico",
    apple: "/icon.png",
  },
  verification: {
    google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION || undefined,
    other: process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION
      ? { "msvalidate.01": process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION }
      : undefined,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en-IN" suppressHydrationWarning className={`dark scroll-smooth ${inter.variable} ${jetbrainsMono.variable}`}>
      <body className="bg-[var(--nmx-bg)] text-[var(--nmx-text-primary)] min-h-screen flex flex-col antialiased selection:bg-[#D8B77A]/20">
        <ThemeProvider>
          <SessionAndBookmarkProvider>
            <a
              href="#main-content"
              className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2 focus:rounded-lg focus:bg-[#D8B77A] focus:text-[#090B0B] focus:text-xs focus:font-semibold"
            >
              Skip to main content
            </a>
            <PublicShell>{children}</PublicShell>
          </SessionAndBookmarkProvider>
        </ThemeProvider>
        <GoogleAnalytics gaId="G-H4WEYZ57EL" />
      </body>
    </html>
  );
}
