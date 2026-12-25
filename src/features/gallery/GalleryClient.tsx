"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { Images, Search, Calendar, MapPin, Sparkles, Camera } from "lucide-react";
import { GALLERY_CATEGORIES } from "@/lib/gallery/validation";
import { formatDate } from "@/lib/utils";
import { trackEvent } from "@/lib/analytics";

interface AlbumSummary {
  id: string;
  title: string;
  slug: string;
  description?: string | null;
  category: string;
  eventDate?: string | Date | null;
  location?: string | null;
  coverImage?: string | null;
  isFeatured: boolean;
  photoCount: number;
}

interface RecentPhoto {
  id: string;
  thumbnailUrl: string;
  imageUrl: string;
  altText: string;
  caption?: string | null;
  album: { title: string; slug: string };
}

export default function GalleryClient({
  initialAlbums,
  initialRecentPhotos,
  initialTotalPages = 1,
  initialTotalCount,
}: {
  initialAlbums: AlbumSummary[];
  initialRecentPhotos: RecentPhoto[];
  initialTotalPages?: number;
  initialTotalCount?: number;
}) {
  const [albums, setAlbums] = useState<AlbumSummary[]>(initialAlbums);
  const [recentPhotos] = useState<RecentPhoto[]>(initialRecentPhotos);
  const [category, setCategory] = useState("ALL");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(initialTotalPages);
  const [totalCount, setTotalCount] = useState(initialTotalCount ?? initialAlbums.length);
  const [loading, setLoading] = useState(false);

  const fetchAlbums = async (cat: string, q: string, targetPage: number) => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (cat && cat !== "ALL") params.set("category", cat);
      if (q.trim()) params.set("q", q.trim());
      params.set("page", String(targetPage));
      const res = await fetch(`/api/gallery/albums?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setAlbums(data.albums || []);
        setTotalPages(data.totalPages || 1);
        setTotalCount(data.totalCount ?? (data.albums?.length || 0));
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    trackEvent("gallery_view", { page: "gallery_index" });
  }, []);

  const handleCategoryChange = (cat: string) => {
    setCategory(cat);
    setPage(1);
    fetchAlbums(cat, query, 1);
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    fetchAlbums(category, query, 1);
  };

  const featuredAlbums = albums.filter((a) => a.isFeatured);

  return (
    <div className="min-h-screen py-12 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-12">
      {/* Header */}
      <div className="nmx-section-intro flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-white/[0.08]">
        <div className="space-y-3 max-w-2xl">
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-[6px] bg-[#D8B77A]/10 border border-[#D8B77A]/25 text-[#D8B77A] text-[11px] font-mono uppercase tracking-wider font-semibold">
            <Camera className="w-3.5 h-3.5" />
            <span>NIMBLUX EVENT GALLERY</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold text-[#F5F1E8] tracking-tight">
            Captured moments from NIMBLUX events
          </h1>
          <p className="text-sm text-[#A9AAA5] leading-relaxed">
            Explore official event photo albums from hackathons, builder summits, ORVIX, Innovathon, and community workshops.
          </p>
        </div>

        <form onSubmit={handleSearchSubmit} className="flex items-center gap-2 w-full md:w-80">
          <div className="flex-1 flex items-center space-x-2 px-3 py-2 rounded-[10px] bg-[#111615] border border-white/[0.08] focus-within:border-[#D8B77A]/50">
            <Search className="w-4 h-4 text-[#D8B77A] flex-shrink-0" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search albums, events..."
              className="w-full bg-transparent text-xs text-[#F5F1E8] placeholder-[#7E807B] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="px-4 py-2 rounded-[10px] bg-[#D8B77A] text-[#090B0B] text-xs font-semibold hover:bg-[#E7D5B2]"
          >
            Find
          </button>
        </form>
      </div>

      {/* Category Filter Pills */}
      <div className="flex items-center flex-wrap gap-2">
        {GALLERY_CATEGORIES.map((cat) => (
          <button
            key={cat.value}
            type="button"
            onClick={() => handleCategoryChange(cat.value)}
            className={`px-3.5 py-1.5 rounded-[9px] text-xs font-medium border transition-colors ${
              category === cat.value
                ? "bg-[#D8B77A] text-[#090B0B] border-[#D8B77A] font-semibold"
                : "bg-[#111615] text-[#A9AAA5] border-white/[0.08] hover:text-[#F5F1E8]"
            }`}
          >
            {cat.label}
          </button>
        ))}
      </div>

      {/* Featured Albums */}
      {featuredAlbums.length > 0 && category === "ALL" && !query && (
        <section className="space-y-5">
          <div className="flex items-center space-x-2 text-xs font-mono uppercase tracking-wider text-[#D8B77A]">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Featured Event Albums</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {featuredAlbums.slice(0, 2).map((album) => (
              <Link
                key={album.id}
                href={`/gallery/${album.slug}`}
                className="group relative rounded-[18px] overflow-hidden border border-white/[0.1] bg-[#111615] hover:border-[#D8B77A]/50 transition-all"
              >
                <div className="aspect-[16/9] bg-[#0E1110] relative overflow-hidden">
                  {album.coverImage ? (
                    <img
                      src={album.coverImage}
                      alt={album.title}
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-[#7E807B]">
                      <Images className="w-10 h-10" />
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-[#090B0B] via-[#090B0B]/20 to-transparent" />
                  <div className="absolute bottom-4 left-5 right-5 space-y-1">
                    <span className="inline-block px-2 py-0.5 rounded bg-[#D8B77A] text-[#090B0B] text-[10px] font-mono font-bold uppercase">
                      Featured • {album.photoCount} Photos
                    </span>
                    <h2 className="text-xl font-bold text-[#F5F1E8]">{album.title}</h2>
                    <div className="flex items-center flex-wrap gap-3 text-xs text-[#A9AAA5]">
                      {album.eventDate && (
                        <span className="inline-flex items-center space-x-1">
                          <Calendar className="w-3 h-3 text-[#D8B77A]" />
                          <span>{formatDate(album.eventDate)}</span>
                        </span>
                      )}
                      {album.location && (
                        <span className="inline-flex items-center space-x-1">
                          <MapPin className="w-3 h-3 text-[#8FA58E]" />
                          <span>{album.location}</span>
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* All Albums Grid */}
      <section className="space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-[#F5F1E8]">Event Albums</h2>
          <span className="text-xs font-mono text-[#7E807B]">
            {loading ? "Loading..." : `${totalCount} albums`}
          </span>
        </div>

        {albums.length === 0 ? (
          <div className="rounded-[18px] bg-[#111615] border border-white/[0.08] p-12 text-center space-y-3">
            <Images className="w-10 h-10 text-[#7E807B] mx-auto" />
            <h3 className="text-base font-semibold text-[#F5F1E8]">
              No published photo albums match your view yet
            </h3>
            <p className="text-xs text-[#A9AAA5] max-w-md mx-auto">
              Official photographs for NIMBLUX events such as ORVIX and Innovathon appear here once published by platform administrators.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {albums.map((album) => (
              <Link
                key={album.id}
                href={`/gallery/${album.slug}`}
                className="nmx-gallery-card group rounded-[16px] overflow-hidden bg-[#111615] border border-white/[0.08] hover:border-[#D8B77A]/40 transition-all flex flex-col"
              >
                <div className="aspect-[16/10] bg-[#0E1110] relative overflow-hidden">
                  {album.coverImage ? (
                    <img
                      src={album.coverImage}
                      alt={album.title}
                      loading="lazy"
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-[#7E807B]">
                      <Images className="w-8 h-8" />
                    </div>
                  )}
                  <span className="absolute top-3 right-3 px-2.5 py-0.5 rounded bg-[#090B0B]/85 text-[10.5px] font-mono text-[#F5F1E8] border border-white/[0.1]">
                    {album.photoCount} photos
                  </span>
                </div>
                <div className="p-5 flex-1 flex flex-col justify-between space-y-3">
                  <div className="space-y-1.5">
                    <span className="text-[10.5px] font-mono text-[#D8B77A] uppercase tracking-wider">
                      {album.category}
                    </span>
                    <h3 className="font-semibold text-base text-[#F5F1E8] group-hover:text-[#D8B77A] transition-colors">
                      {album.title}
                    </h3>
                    {album.description && (
                      <p className="text-xs text-[#A9AAA5] line-clamp-2">{album.description}</p>
                    )}
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-[#7E807B] font-mono pt-2 border-t border-white/[0.06]">
                    <span>{album.eventDate ? formatDate(album.eventDate) : "Event Archive"}</span>
                    <span className="truncate max-w-[140px]">{album.location || "NIMBLUX"}</span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}

        {totalPages > 1 && (
          <div className="flex items-center justify-center gap-2 pt-4">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => {
                const next = page - 1;
                setPage(next);
                fetchAlbums(category, query, next);
              }}
              className="px-3.5 py-1.5 rounded-lg bg-[#111615] border border-white/[0.08] text-xs disabled:opacity-40"
            >
              Previous
            </button>
            <span className="text-xs font-mono text-[#A9AAA5]">
              Page {page} of {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => {
                const next = page + 1;
                setPage(next);
                fetchAlbums(category, query, next);
              }}
              className="px-3.5 py-1.5 rounded-lg bg-[#111615] border border-white/[0.08] text-xs disabled:opacity-40"
            >
              Next
            </button>
          </div>
        )}
      </section>

      {/* Recent Event Photographs Strip */}
      {recentPhotos.length > 0 && (
        <section className="space-y-5 pt-8 border-t border-white/[0.06]">
          <h2 className="text-xl font-bold text-[#F5F1E8]">Recent Event Photographs</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
            {recentPhotos.map((photo) => (
              <Link
                key={photo.id}
                href={`/gallery/${photo.album.slug}`}
                className="nmx-gallery-card group relative aspect-square rounded-xl overflow-hidden bg-[#111615] border border-white/[0.08]"
              >
                <img
                  src={photo.thumbnailUrl}
                  alt={photo.altText}
                  loading="lazy"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
                <div className="absolute inset-x-0 bottom-0 p-2 bg-gradient-to-t from-black/80 to-transparent opacity-0 group-hover:opacity-100 transition-opacity">
                  <div className="nmx-photo-overlay text-[10px] text-[#F5F1E8] truncate">{photo.album.title}</div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
