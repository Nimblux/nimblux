import React from "react";
import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import GalleryClient from "@/features/gallery/GalleryClient";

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
  const pageSize = 12;
  const wherePublished = { isPublished: true, isArchived: false };

  const [albums, totalCount, recentPhotos] = await Promise.all([
    prisma.galleryAlbum.findMany({
      where: wherePublished,
      orderBy: [{ isFeatured: "desc" }, { eventDate: "desc" }, { createdAt: "desc" }],
      take: pageSize,
      include: {
        _count: { select: { photos: true } },
        photos: {
          orderBy: { displayOrder: "asc" },
          take: 1,
          select: { thumbnailUrl: true },
        },
      },
    }),
    prisma.galleryAlbum.count({ where: wherePublished }),
    prisma.galleryPhoto.findMany({
      where: { album: wherePublished },
      orderBy: { createdAt: "desc" },
      take: 12,
      include: {
        album: { select: { title: true, slug: true } },
      },
    }),
  ]);

  const formattedAlbums = albums.map((a) => ({
    id: a.id,
    title: a.title,
    slug: a.slug,
    description: a.description,
    category: a.category,
    eventDate: a.eventDate ? a.eventDate.toISOString() : null,
    location: a.location,
    coverImage: a.coverImage || a.photos[0]?.thumbnailUrl || null,
    isFeatured: a.isFeatured,
    photoCount: a._count.photos,
  }));

  return (
    <GalleryClient
      initialAlbums={formattedAlbums}
      initialRecentPhotos={recentPhotos as any}
      initialTotalPages={Math.max(1, Math.ceil(totalCount / pageSize))}
      initialTotalCount={totalCount}
    />
  );
}
