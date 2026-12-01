import React from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import AlbumDetailClient from "@/features/gallery/AlbumDetailClient";
import { generateGalleryAlbumSchema } from "@/lib/structured-data";

export const revalidate = 120;

interface PageProps {
  params: { slug: string };
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const album = await prisma.galleryAlbum.findFirst({
    where: {
      OR: [{ slug: params.slug }, { id: params.slug }],
      isPublished: true,
      isArchived: false,
    },
  });

  if (!album) {
    return { title: "Album Not Found", robots: { index: false, follow: false } };
  }

  const canonicalUrl = `https://www.nimblux.xyz/gallery/${album.slug}`;
  return {
    title: `${album.title} — Event Photo Gallery`,
    description: album.description?.slice(0, 160) || `Event photographs from ${album.title} on NIMBLUX.`,
    alternates: { canonical: canonicalUrl },
    openGraph: {
      title: `${album.title} | NIMBLUX Gallery`,
      description: album.description?.slice(0, 160) || `Event photographs from ${album.title}.`,
      url: canonicalUrl,
      images: album.coverImage ? [album.coverImage] : ["/nimblux-logo.png"],
    },
  };
}

export default async function GalleryAlbumPage({ params }: PageProps) {
  const album = await prisma.galleryAlbum.findFirst({
    where: {
      OR: [{ slug: params.slug }, { id: params.slug }],
      isPublished: true,
      isArchived: false,
    },
    include: {
      hackathon: { select: { title: true, slug: true } },
      photos: { orderBy: [{ displayOrder: "asc" }, { createdAt: "asc" }] },
    },
  });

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
          dangerouslySetInnerHTML={{ __html: JSON.stringify(s) }}
        />
      ))}
      <AlbumDetailClient album={JSON.parse(JSON.stringify(album))} />
    </>
  );
}
