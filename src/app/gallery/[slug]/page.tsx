import { serializeJsonLd } from "@/lib/json-ld";
import React from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import AlbumDetailClient from "@/features/gallery/AlbumDetailClient";
import DiscoveryStatusBanner from "@/components/common/DiscoveryStatusBanner";
import { getPublicGalleryAlbumBySlug } from "@/lib/public-discovery";
import { generateGalleryAlbumSchema } from "@/lib/structured-data";

export const revalidate = 120;

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params: paramsPromise }: PageProps): Promise<Metadata> {
  const params = await paramsPromise;
  const res = await getPublicGalleryAlbumBySlug(params.slug);
  const album = res.data;

  if (!album) {
    if (res.status === "unavailable") {
      return { title: "Album Temporarily Unavailable" };
    }
    return { title: "Album Not Found", robots: { index: false, follow: false } };
  }

  const canonicalUrl = `https://www.nimblux.in/gallery/${album.slug}`;
  return {
    title: `${album.title} — Event Photo Gallery`,
    description: album.description?.slice(0, 160) || `Event photographs from ${album.title} on NIMBLUX.`,
    alternates: { canonical: canonicalUrl },
    openGraph: {
      type: "website",
      locale: "en_IN",
      siteName: "NIMBLUX",
      title: `${album.title} | NIMBLUX Gallery`,
      description: album.description?.slice(0, 160) || `Event photographs from ${album.title}.`,
      url: canonicalUrl,
      images: album.coverImage ? [album.coverImage] : ["/og-image.png"],
    },
    twitter: {
      card: "summary_large_image",
      title: `${album.title} | NIMBLUX Gallery`,
      description: album.description?.slice(0, 160) || `Event photographs from ${album.title}.`,
      images: ["/og-image.png"],
    },
  };
}

export default async function GalleryAlbumPage({ params: paramsPromise }: PageProps) {
  const params = await paramsPromise;
  const res = await getPublicGalleryAlbumBySlug(params.slug);

  if (res.status === "unavailable" && !res.data) {
    return (
      <div className="min-h-screen py-16 px-4 sm:px-6 lg:px-8 max-w-4xl mx-auto">
        <DiscoveryStatusBanner
          status="unavailable"
          retryHref={`/gallery/${encodeURIComponent(params.slug)}`}
          sectionName="gallery album"
        />
      </div>
    );
  }

  const album = res.data;
  if (!album) {
    notFound();
  }

  const schemas = generateGalleryAlbumSchema(album);

  return (
    <>
      {schemas.map((s, idx) => (
        <script
          key={idx}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(s) }}
        />
      ))}
      {res.status === "stale_fallback" && (
        <div className="pt-6 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
          <DiscoveryStatusBanner
            status="stale_fallback"
            fetchedAt={res.fetchedAt}
            retryHref={`/gallery/${encodeURIComponent(params.slug)}`}
            sectionName="gallery album"
          />
        </div>
      )}
      <AlbumDetailClient album={album} />
    </>
  );
}
