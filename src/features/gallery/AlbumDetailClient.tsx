"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Calendar,
  MapPin,
  Share2,
  Download,
  X,
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  Play,
  Pause,
  Check,
  Images,
} from "lucide-react";
import { formatDate } from "@/lib/utils";
import { trackEvent } from "@/lib/analytics";

interface GalleryPhotoItem {
  id: string;
  imageUrl: string;
  thumbnailUrl: string;
  caption?: string | null;
  altText: string;
  width?: number | null;
  height?: number | null;
}

interface AlbumDetail {
  id: string;
  title: string;
  slug: string;
  description?: string | null;
  category: string;
  eventDate?: string | Date | null;
  location?: string | null;
  allowDownloads: boolean;
  photos: GalleryPhotoItem[];
  hackathon?: { title: string; slug: string } | null;
}

export default function AlbumDetailClient({ album }: { album: AlbumDetail }) {
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const [zoom, setZoom] = useState(1);
  const [slideshow, setSlideshow] = useState(false);
  const [copied, setCopied] = useState(false);
  const [visibleCount, setVisibleCount] = useState(36);
  const [touchStartX, setTouchStartX] = useState<number | null>(null);

  const photos = album.photos || [];
  const visiblePhotos = photos.slice(0, visibleCount);

  useEffect(() => {
    trackEvent("gallery_view", { album_id: album.id, title: album.title });
  }, [album.id, album.title]);

  const closeLightbox = useCallback(() => {
    setLightboxIdx(null);
    setZoom(1);
    setSlideshow(false);
  }, []);

  const showPrev = useCallback(() => {
    setLightboxIdx((prev) => {
      if (prev === null || photos.length === 0) return prev;
      return (prev - 1 + photos.length) % photos.length;
    });
    setZoom(1);
  }, [photos.length]);

  const showNext = useCallback(() => {
    setLightboxIdx((prev) => {
      if (prev === null || photos.length === 0) return prev;
      return (prev + 1) % photos.length;
    });
    setZoom(1);
  }, [photos.length]);

  useEffect(() => {
    if (lightboxIdx === null) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeLightbox();
      else if (e.key === "ArrowLeft") showPrev();
      else if (e.key === "ArrowRight") showNext();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [lightboxIdx, closeLightbox, showPrev, showNext]);

  useEffect(() => {
    if (!slideshow || lightboxIdx === null) return;
    const timer = setInterval(showNext, 3500);
    return () => clearInterval(timer);
  }, [slideshow, lightboxIdx, showNext]);

  const handleShare = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ title: album.title, url });
      } else {
        await navigator.clipboard.writeText(url);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }
    } catch {}
  };

  const activePhoto = lightboxIdx !== null ? photos[lightboxIdx] : null;

  return (
    <div className="min-h-screen py-10 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-8">
      {/* Breadcrumb & Actions */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Link
          href="/gallery"
          className="inline-flex items-center space-x-2 text-xs font-mono text-[#A9AAA5] hover:text-[#F5F1E8]"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Event Gallery</span>
        </Link>

        <div className="flex items-center space-x-2">
          {album.hackathon && (
            <Link
              href={`/hackathon/${album.hackathon.slug}`}
              className="px-3 py-1.5 rounded-lg bg-[#151A18] border border-white/[0.08] text-xs text-[#D8B77A] hover:border-[#D8B77A]/40"
            >
              View Event Page →
            </Link>
          )}
          <button
            type="button"
            onClick={handleShare}
            className="inline-flex items-center space-x-1.5 px-3.5 py-1.5 rounded-lg bg-[#111615] border border-white/[0.08] text-xs text-[#F5F1E8] hover:border-[#D8B77A]/40"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-[#8FA58E]" /> : <Share2 className="w-3.5 h-3.5 text-[#D8B77A]" />}
            <span>{copied ? "Link Copied" : "Share Album"}</span>
          </button>
        </div>
      </div>

      {/* Album Header */}
      <div className="rounded-[20px] bg-[#111615] border border-white/[0.08] p-6 sm:p-8 space-y-3">
        <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
          <span className="px-2.5 py-0.5 rounded bg-[#D8B77A]/15 text-[#D8B77A] border border-[#D8B77A]/25 uppercase font-semibold">
            {album.category}
          </span>
          <span className="text-[#7E807B]">{photos.length} Photographs</span>
        </div>
        <h1 className="text-2xl sm:text-4xl font-bold text-[#F5F1E8] tracking-tight">
          {album.title}
        </h1>
        {album.description && (
          <p className="text-sm text-[#A9AAA5] max-w-3xl leading-relaxed">{album.description}</p>
        )}
        <div className="flex flex-wrap items-center gap-4 pt-2 text-xs text-[#A9AAA5] font-mono">
          {album.eventDate && (
            <span className="inline-flex items-center space-x-1.5">
              <Calendar className="w-3.5 h-3.5 text-[#D8B77A]" />
              <span>{formatDate(album.eventDate)}</span>
            </span>
          )}
          {album.location && (
            <span className="inline-flex items-center space-x-1.5">
              <MapPin className="w-3.5 h-3.5 text-[#8FA58E]" />
              <span>{album.location}</span>
            </span>
          )}
        </div>
      </div>

      {/* Responsive Masonry / Grid */}
      {photos.length === 0 ? (
        <div className="rounded-[18px] bg-[#111615] border border-white/[0.08] p-12 text-center space-y-2">
          <Images className="w-10 h-10 text-[#7E807B] mx-auto" />
          <p className="text-sm text-[#A9AAA5]">No photographs have been added to this album yet.</p>
        </div>
      ) : (
        <div className="columns-1 sm:columns-2 lg:columns-3 gap-4 space-y-4">
          {visiblePhotos.map((photo, index) => (
            <div
              key={photo.id}
              className="break-inside-avoid group relative rounded-[14px] overflow-hidden bg-[#111615] border border-white/[0.08] hover:border-[#D8B77A]/40 transition-all"
            >
              <button
                type="button"
                onClick={() => setLightboxIdx(index)}
                className="w-full block text-left focus:outline-none"
              >
                <img
                  src={photo.thumbnailUrl || photo.imageUrl}
                  alt={photo.altText}
                  loading="lazy"
                  onError={(e) => {
                    e.currentTarget.src = "/nimblux-logo-dark.png";
                  }}
                  className="w-full h-auto object-cover group-hover:scale-[1.02] transition-transform duration-300"
                />
              </button>
              {(photo.caption || album.allowDownloads) && (
                <div className="p-3 flex items-center justify-between gap-2 bg-[#111615]">
                  <p className="text-xs text-[#A9AAA5] line-clamp-2">
                    {photo.caption || photo.altText}
                  </p>
                  {album.allowDownloads && (
                    <a
                      href={photo.imageUrl}
                      download
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-1.5 rounded-lg bg-[#090B0B] border border-white/[0.08] text-[#D8B77A] hover:bg-[#151A18] flex-shrink-0"
                      title="Download photograph"
                      aria-label="Download photograph"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {visibleCount < photos.length && (
        <div className="flex justify-center pt-2">
          <button
            type="button"
            onClick={() => setVisibleCount((c) => c + 36)}
            className="px-5 py-2.5 rounded-xl bg-[#111615] border border-white/[0.1] text-xs font-semibold text-[#D8B77A] hover:border-[#D8B77A]/50"
          >
            Load More Photographs ({photos.length - visibleCount} remaining)
          </button>
        </div>
      )}

      {/* Fullscreen Lightbox */}
      {activePhoto && lightboxIdx !== null && (
        <div
          className="fixed inset-0 z-50 bg-black/95 flex flex-col justify-between p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Photo Lightbox"
          onTouchStart={(e) => setTouchStartX(e.touches[0]?.clientX ?? null)}
          onTouchEnd={(e) => {
            if (touchStartX === null) return;
            const endX = e.changedTouches[0]?.clientX ?? touchStartX;
            const delta = endX - touchStartX;
            if (Math.abs(delta) > 45) {
              if (delta > 0) showPrev();
              else showNext();
            }
            setTouchStartX(null);
          }}
        >
          {/* Top Controls */}
          <div className="flex items-center justify-between text-xs text-[#F5F1E8] z-10">
            <span className="font-mono text-[#A9AAA5]">
              {lightboxIdx + 1} / {photos.length}
            </span>
            <div className="flex items-center space-x-2">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(1, Number((z - 0.25).toFixed(2))))}
                className="p-2 rounded-lg bg-white/10 hover:bg-white/20"
                aria-label="Zoom out"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(2.5, Number((z + 0.25).toFixed(2))))}
                className="p-2 rounded-lg bg-white/10 hover:bg-white/20"
                aria-label="Zoom in"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setSlideshow((s) => !s)}
                className="inline-flex items-center space-x-1 px-3 py-2 rounded-lg bg-white/10 hover:bg-white/20"
              >
                {slideshow ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                <span className="hidden sm:inline">{slideshow ? "Pause" : "Slideshow"}</span>
              </button>
              {album.allowDownloads && (
                <a
                  href={activePhoto.imageUrl}
                  download
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-2 rounded-lg bg-white/10 hover:bg-white/20"
                  aria-label="Download"
                >
                  <Download className="w-4 h-4" />
                </a>
              )}
              <button
                type="button"
                onClick={closeLightbox}
                className="p-2 rounded-lg bg-white/10 hover:bg-white/20"
                aria-label="Close lightbox"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Center Image */}
          <div className="relative flex-1 flex items-center justify-center overflow-hidden my-3">
            <button
              type="button"
              onClick={showPrev}
              className="absolute left-2 sm:left-4 z-10 p-2.5 rounded-full bg-black/70 border border-white/15 text-white hover:bg-black"
              aria-label="Previous photo"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>

            <img
              src={activePhoto.imageUrl}
              alt={activePhoto.altText}
              style={{ transform: `scale(${zoom})` }}
              className="max-h-[78vh] max-w-full object-contain transition-transform duration-200 select-none"
            />

            <button
              type="button"
              onClick={showNext}
              className="absolute right-2 sm:right-4 z-10 p-2.5 rounded-full bg-black/70 border border-white/15 text-white hover:bg-black"
              aria-label="Next photo"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>

          {/* Caption */}
          <div className="text-center text-xs sm:text-sm text-[#F5F1E8] max-w-2xl mx-auto">
            {activePhoto.caption || activePhoto.altText}
          </div>
        </div>
      )}
    </div>
  );
}
