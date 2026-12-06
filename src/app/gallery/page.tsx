import React from "react";
import type { Metadata } from "next";
import GalleryClient from "@/features/gallery/GalleryClient";
import DiscoveryStatusBanner from "@/components/common/DiscoveryStatusBanner";
import { getGalleryIndexPublicData } from "@/lib/public-discovery";

export const revalidate = 120;

export const metadata: Metadata = {
  title: "Event Gallery — Hackathons, ORVIX, Innovathon & Community Moments",
  description:
    "Explore verified event photo albums from NIMBLUX hackathons, ORVIX, Innovathon, technical workshops, and student builder gatherings.",
  alternates: {
    canonical: "https://www.nimblux.xyz/gallery",
  },
};

export default async function GalleryPage() {
  const res = await getGalleryIndexPublicData();

  if (res.status === "unavailable" || !res.data) {
    return (
      <div className="min-h-screen py-16 px-4 sm:px-6 lg:px-8 max-w-4xl mx-auto">
        <DiscoveryStatusBanner
          status="unavailable"
          retryHref="/gallery"
          sectionName="gallery albums"
        />
      </div>
    );
  }

  return (
    <>
      {res.status === "stale_fallback" && (
        <div className="pt-6 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
          <DiscoveryStatusBanner
            status="stale_fallback"
            fetchedAt={res.fetchedAt}
            retryHref="/gallery"
            sectionName="gallery albums"
          />
        </div>
      )}
      <GalleryClient
        initialAlbums={res.data.albums}
        initialRecentPhotos={res.data.recentPhotos as any}
        initialTotalPages={res.data.totalPages}
        initialTotalCount={res.data.totalCount}
      />
    </>
  );
}
