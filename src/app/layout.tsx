import type { Metadata, Viewport } from "next";
import "./globals.css";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import { GoogleAnalytics } from "@next/third-parties/google";

export const viewport: Viewport = {
  themeColor: "#090B0B",
  colorScheme: "dark",
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  metadataBase: new URL("https://www.nimblux.xyz"),
  title: {
    default: "NIMBLUX — Discover Internships, Hackathons & Student Opportunities",
    template: "%s | NIMBLUX",
  },
  description:
    "Discover verified internships, coding competitions, scholarships, student programs and technology events. Find opportunities, meet communities and build your future with NIMBLUX.",
  keywords: [
    "internships",
    "remote internships",
    "paid internships for students",
    "hackathons India",
    "online hackathons",
    "coding competitions",
    "student jobs",
    "scholarships for engineering students",
    "campus ambassador programs",
    "free courses with certificates",
    "NIMBLUX",
  ],
  authors: [{ name: "NIMBLUX Editorial & Verification Team", url: "https://www.nimblux.xyz" }],
  creator: "NIMBLUX",
  publisher: "NIMBLUX",
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "https://www.nimblux.xyz",
    title: "NIMBLUX — Discover Internships, Hackathons & Student Opportunities",
    description:
      "Discover verified internships, coding competitions, scholarships, student programs and technology events. Find opportunities, meet communities and build your future with NIMBLUX.",
    siteName: "NIMBLUX",
    images: [
      {
        url: "/nimblux-logo.png",
        width: 1200,
        height: 630,
        alt: "NIMBLUX — Discover Internships, Hackathons & Student Opportunities",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "NIMBLUX — Discover Internships, Hackathons & Student Opportunities",
    description:
      "Discover verified internships, coding competitions, scholarships, student programs and technology events. Find opportunities, meet communities and build your future with NIMBLUX.",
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
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark scroll-smooth">
      <body className="bg-background text-foreground min-h-screen flex flex-col antialiased selection:bg-bronze-500/20 selection:text-ivory-50">
        <Navbar />
        <main className="flex-1">{children}</main>
        <Footer />
        <GoogleAnalytics gaId="G-H4WEYZ57EL" />
      </body>
    </html>
  );
}
