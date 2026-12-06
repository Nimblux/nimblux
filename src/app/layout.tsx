import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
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
    "Discover verified internships, jobs, hackathons, scholarships, workshops and verifiable credentials — all in one place on NIMBLUX.",
  keywords: [
    "paid internships for students",
    "remote internships in India",
    "online hackathons",
    "coding competitions",
    "AI ML internships",
    "scholarships for engineering students",
    "campus ambassador programs",
    "free courses with certificates",
    "hackathons for beginners",
    "NIMBLUX",
  ],
  authors: [{ name: "NIMBLUX Editorial & Verification Team", url: "https://www.nimblux.xyz" }],
  creator: "NIMBLUX",
  publisher: "NIMBLUX",
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "https://www.nimblux.xyz",
    title: "NIMBLUX — Your Next Big Opportunity Starts Here",
    description:
      "Discover verified internships, jobs, hackathons, scholarships and career opportunities — all in one place.",
    siteName: "NIMBLUX",
    images: [
      {
        url: "/nimblux-logo.png",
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
    images: ["/nimblux-logo.png"],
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
    icon: "/icon.svg",
    shortcut: "/icon.svg",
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
    <html lang="en" suppressHydrationWarning className={`dark scroll-smooth ${inter.variable} ${jetbrainsMono.variable}`}>
      <body className="bg-[var(--nmx-bg)] text-[var(--nmx-text-primary)] min-h-screen flex flex-col antialiased selection:bg-[#D8B77A]/20">
        <ThemeProvider>
          <SessionAndBookmarkProvider>
            <a
              href="#main-content"
              className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2 focus:rounded-lg focus:bg-[#D8B77A] focus:text-[#090B0B] focus:text-xs focus:font-semibold"
            >
              Skip to main content
            </a>
            <Navbar />
            <main id="main-content" className="flex-1 pb-20 lg:pb-0">
              {children}
            </main>
            <Footer />
          </SessionAndBookmarkProvider>
        </ThemeProvider>
        <GoogleAnalytics gaId="G-H4WEYZ57EL" />
      </body>
    </html>
  );
}
