"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  Plus,
  Upload,
  Trash2,
  Eye,
  EyeOff,
  Star,
  Download,
  Archive,
  ArrowUp,
  ArrowDown,
  ExternalLink,
  Check,
  Images,
  Edit3,
} from "lucide-react";
import { GALLERY_CATEGORIES } from "@/lib/gallery/validation";
import { formatDate } from "@/lib/utils";

interface AdminPhoto {
  id: string;
  albumId: string;
  imageUrl: string;
  thumbnailUrl: string;
  caption?: string | null;
  altText: string;
  displayOrder: number;
}

interface AdminAlbum {
  id: string;
  title: string;
  slug: string;
  description?: string | null;
  category: string;
  eventDate?: string | null;
  location?: string | null;
  coverImage?: string | null;
  isPublished: boolean;
  isFeatured: boolean;
  isArchived: boolean;
  allowDownloads: boolean;
  photos: AdminPhoto[];
}

export default function AdminGalleryManager() {
  const [albums, setAlbums] = useState<AdminAlbum[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedAlbumId, setSelectedAlbumId] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string>("");
  const [errorMsg, setErrorMsg] = useState<string>("");

  // Create Album Form
  const [showCreate, setShowCreate] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newCategory, setNewCategory] = useState("EVENT");
  const [newDate, setNewDate] = useState("");
  const [newLocation, setNewLocation] = useState("");
  const [newPublished, setNewPublished] = useState(true);
  const [newDownloads, setNewDownloads] = useState(false);

  // Multi-upload state
  const [uploading, setUploading] = useState(false);
  const [uploadCaption, setUploadCaption] = useState("");
  const [editingPhotoId, setEditingPhotoId] = useState<string | null>(null);
  const [editCaption, setEditCaption] = useState("");
  const [editAlt, setEditAlt] = useState("");

  const loadAlbums = React.useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/gallery/admin/albums");
      const data = await res.json();
      if (res.ok) {
        setAlbums(data.albums || []);
        setSelectedAlbumId((current) =>
          data.albums?.some((album: { id: string }) => album.id === current)
            ? current
            : data.albums?.[0]?.id ?? null
        );
      } else {
        setErrorMsg(data.error || "Failed to load gallery albums.");
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAlbums();
  }, [loadAlbums]);

  const selectedAlbum = albums.find((a) => a.id === selectedAlbumId) || null;

  const notify = (msg: string) => {
    setStatusMsg(msg);
    setErrorMsg("");
    setTimeout(() => setStatusMsg(""), 3000);
  };

  const handleCreateAlbum = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    const res = await fetch("/api/gallery/admin/albums", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: newTitle,
        description: newDesc,
        category: newCategory,
        eventDate: newDate || null,
        location: newLocation || null,
        isPublished: newPublished,
        allowDownloads: newDownloads,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErrorMsg(data.error || "Failed to create album");
      return;
    }
    setAlbums((prev) => [data.album, ...prev]);
    setSelectedAlbumId(data.album.id);
    setNewTitle("");
    setNewDesc("");
    setNewLocation("");
    setShowCreate(false);
    notify("Album created!");
  };

  const handlePatchAlbum = async (albumId: string, patch: Partial<AdminAlbum>) => {
    const res = await fetch(`/api/gallery/admin/albums/${albumId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    const data = await res.json();
    if (!res.ok) {
      setErrorMsg(data.error || "Update failed");
      return;
    }
    setAlbums((prev) => prev.map((a) => (a.id === albumId ? data.album : a)));
    notify("Album updated");
  };

  const handleDeleteAlbum = async (albumId: string) => {
    if (!confirm("Delete this album and all its photographs permanently?")) return;
    const res = await fetch(`/api/gallery/admin/albums/${albumId}`, { method: "DELETE" });
    if (res.ok) {
      setAlbums((prev) => prev.filter((a) => a.id !== albumId));
      if (selectedAlbumId === albumId) setSelectedAlbumId(null);
      notify("Album deleted");
    }
  };

  const handleMultiUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!selectedAlbum || !e.target.files?.length) return;
    setUploading(true);
    setErrorMsg("");
    try {
      const formData = new FormData();
      formData.append("albumId", selectedAlbum.id);
      if (uploadCaption.trim()) formData.append("caption", uploadCaption.trim());
      Array.from(e.target.files).forEach((f) => formData.append("files", f));

      const res = await fetch("/api/gallery/admin/photos/upload", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok && !data.photos?.length) {
        setErrorMsg(data.error || "Upload failed");
      } else {
        await loadAlbums();
        setUploadCaption("");
        notify(`Uploaded ${data.photos?.length || 0} photo(s)`);
      }
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const handleSavePhotoMeta = async (photoId: string) => {
    const res = await fetch(`/api/gallery/admin/photos/${photoId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ caption: editCaption, altText: editAlt }),
    });
    if (res.ok) {
      setEditingPhotoId(null);
      await loadAlbums();
      notify("Photo details updated");
    }
  };

  const handleMovePhotoAlbum = async (photoId: string, targetAlbumId: string) => {
    const res = await fetch(`/api/gallery/admin/photos/${photoId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ albumId: targetAlbumId }),
    });
    if (res.ok) {
      await loadAlbums();
      notify("Photo moved to selected album");
    }
  };

  const handleDeletePhoto = async (photoId: string) => {
    const res = await fetch(`/api/gallery/admin/photos/${photoId}`, { method: "DELETE" });
    if (res.ok) {
      await loadAlbums();
      notify("Photo deleted");
    }
  };

  const handleReorder = async (index: number, direction: -1 | 1) => {
    if (!selectedAlbum) return;
    const photos = [...selectedAlbum.photos];
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= photos.length) return;
    const [moved] = photos.splice(index, 1);
    photos.splice(targetIdx, 0, moved);

    await fetch("/api/gallery/admin/photos/reorder", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        albumId: selectedAlbum.id,
        orderedPhotoIds: photos.map((p) => p.id),
      }),
    });
    await loadAlbums();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#F5F1E8]">Event Gallery Management</h1>
          <p className="text-xs text-[#A9AAA5] mt-1">
            Admin-only portal to create albums, upload photographs (Cloudinary), set covers, and control downloads.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowCreate(!showCreate)}
          className="inline-flex items-center space-x-2 px-4 py-2 rounded-xl bg-[#D8B77A] text-[#090B0B] text-xs font-semibold hover:bg-[#E7D5B2]"
        >
          <Plus className="w-4 h-4" />
          <span>New Event Album</span>
        </button>
      </div>

      {statusMsg && (
        <div className="p-3 rounded-xl bg-[#8FA58E]/15 border border-[#8FA58E]/30 text-xs text-[#F5F1E8]">
          {statusMsg}
        </div>
      )}
      {errorMsg && (
        <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300">
          {errorMsg}
        </div>
      )}

      {showCreate && (
        <form
          onSubmit={handleCreateAlbum}
          className="rounded-2xl bg-[#111615] border border-white/[0.1] p-6 space-y-4"
        >
          <h2 className="text-sm font-bold text-[#F5F1E8]">Create New Gallery Album</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <input
              type="text"
              required
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Album title (e.g. ORVIX 2026, Innovathon)"
              className="px-3.5 py-2 rounded-xl bg-[#090B0B] border border-white/[0.08] text-xs text-[#F5F1E8]"
            />
            <select
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value)}
              className="px-3.5 py-2 rounded-xl bg-[#090B0B] border border-white/[0.08] text-xs text-[#F5F1E8]"
            >
              {GALLERY_CATEGORIES.filter((c) => c.value !== "ALL").map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
            <input
              type="date"
              value={newDate}
              onChange={(e) => setNewDate(e.target.value)}
              className="px-3.5 py-2 rounded-xl bg-[#090B0B] border border-white/[0.08] text-xs text-[#F5F1E8]"
            />
            <input
              type="text"
              value={newLocation}
              onChange={(e) => setNewLocation(e.target.value)}
              placeholder="Event location (e.g. Bengaluru / Online)"
              className="px-3.5 py-2 rounded-xl bg-[#090B0B] border border-white/[0.08] text-xs text-[#F5F1E8]"
            />
          </div>
          <textarea
            value={newDesc}
            onChange={(e) => setNewDesc(e.target.value)}
            placeholder="Album description..."
            rows={2}
            className="w-full px-3.5 py-2 rounded-xl bg-[#090B0B] border border-white/[0.08] text-xs text-[#F5F1E8]"
          />
          <div className="flex flex-wrap items-center gap-6 text-xs text-[#A9AAA5]">
            <label className="flex items-center space-x-2">
              <input
                type="checkbox"
                checked={newPublished}
                onChange={(e) => setNewPublished(e.target.checked)}
              />
              <span>Publish immediately</span>
            </label>
            <label className="flex items-center space-x-2">
              <input
                type="checkbox"
                checked={newDownloads}
                onChange={(e) => setNewDownloads(e.target.checked)}
              />
              <span>Allow public photo downloads</span>
            </label>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="px-4 py-2 rounded-lg bg-[#151A18] text-xs text-[#A9AAA5]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-lg bg-[#D8B77A] text-[#090B0B] text-xs font-semibold"
            >
              Create Album
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="py-16 text-center text-xs text-[#A9AAA5]">Loading albums...</div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Albums List */}
          <div className="lg:col-span-4 space-y-2.5">
            {albums.length === 0 ? (
              <div className="p-6 rounded-2xl bg-[#111615] border border-white/[0.08] text-xs text-[#A9AAA5] text-center">
                No albums created yet. Click &ldquo;New Event Album&rdquo; to begin.
              </div>
            ) : (
              albums.map((album) => (
                <button
                  key={album.id}
                  type="button"
                  onClick={() => setSelectedAlbumId(album.id)}
                  className={`w-full text-left p-4 rounded-xl border transition-all ${
                    selectedAlbumId === album.id
                      ? "bg-[#151A18] border-[#D8B77A]/50"
                      : "bg-[#111615] border-white/[0.08] hover:border-white/[0.16]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-sm text-[#F5F1E8] truncate">
                      {album.title}
                    </span>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-white/[0.06] text-[#A9AAA5]">
                      {album.photos.length}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 mt-2 text-[10.5px] font-mono">
                    <span className={album.isPublished ? "text-[#8FA58E]" : "text-amber-400"}>
                      {album.isPublished ? "Published" : "Draft"}
                    </span>
                    {album.isFeatured && <span className="text-[#D8B77A]">• Featured</span>}
                    {album.isArchived && <span className="text-rose-400">• Archived</span>}
                  </div>
                </button>
              ))
            )}
          </div>

          {/* Selected Album Workspace */}
          <div className="lg:col-span-8">
            {selectedAlbum ? (
              <div className="rounded-2xl bg-[#111615] border border-white/[0.08] p-6 space-y-6">
                <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-white/[0.08]">
                  <div>
                    <h2 className="text-lg font-bold text-[#F5F1E8]">{selectedAlbum.title}</h2>
                    <div className="text-xs text-[#A9AAA5] mt-1 font-mono">
                      /{selectedAlbum.slug} • {selectedAlbum.location || "No location"} •{" "}
                      {selectedAlbum.eventDate ? formatDate(selectedAlbum.eventDate) : "No date"}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/gallery/${selectedAlbum.slug}`}
                      target="_blank"
                      className="inline-flex items-center space-x-1 px-3 py-1.5 rounded-lg bg-[#090B0B] border border-white/[0.08] text-xs text-[#F5F1E8]"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Preview</span>
                    </Link>
                    <button
                      type="button"
                      onClick={() =>
                        handlePatchAlbum(selectedAlbum.id, { isPublished: !selectedAlbum.isPublished })
                      }
                      className="inline-flex items-center space-x-1 px-3 py-1.5 rounded-lg bg-[#090B0B] border border-white/[0.08] text-xs"
                    >
                      {selectedAlbum.isPublished ? (
                        <Eye className="w-3.5 h-3.5 text-[#8FA58E]" />
                      ) : (
                        <EyeOff className="w-3.5 h-3.5 text-amber-400" />
                      )}
                      <span>{selectedAlbum.isPublished ? "Published" : "Unpublished"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handlePatchAlbum(selectedAlbum.id, { isFeatured: !selectedAlbum.isFeatured })
                      }
                      className={`inline-flex items-center space-x-1 px-3 py-1.5 rounded-lg border text-xs ${
                        selectedAlbum.isFeatured
                          ? "bg-[#D8B77A]/15 border-[#D8B77A]/40 text-[#D8B77A]"
                          : "bg-[#090B0B] border-white/[0.08] text-[#A9AAA5]"
                      }`}
                    >
                      <Star className="w-3.5 h-3.5" />
                      <span>Featured</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handlePatchAlbum(selectedAlbum.id, {
                          allowDownloads: !selectedAlbum.allowDownloads,
                        })
                      }
                      className={`inline-flex items-center space-x-1 px-3 py-1.5 rounded-lg border text-xs ${
                        selectedAlbum.allowDownloads
                          ? "bg-[#8FA58E]/15 border-[#8FA58E]/40 text-[#8FA58E]"
                          : "bg-[#090B0B] border-white/[0.08] text-[#A9AAA5]"
                      }`}
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>{selectedAlbum.allowDownloads ? "Downloads On" : "Downloads Off"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handlePatchAlbum(selectedAlbum.id, { isArchived: !selectedAlbum.isArchived })
                      }
                      className="inline-flex items-center space-x-1 px-3 py-1.5 rounded-lg bg-[#090B0B] border border-white/[0.08] text-xs text-[#A9AAA5]"
                    >
                      <Archive className="w-3.5 h-3.5" />
                      <span>{selectedAlbum.isArchived ? "Unarchive" : "Archive"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteAlbum(selectedAlbum.id)}
                      className="p-1.5 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-400"
                      title="Delete album"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Multi-Photo Upload Box */}
                <div className="p-4 rounded-xl bg-[#090B0B] border border-dashed border-white/[0.15] space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center space-x-2 text-xs text-[#F5F1E8]">
                      <Upload className="w-4 h-4 text-[#D8B77A]" />
                      <span className="font-semibold">
                        Upload Event Photographs (Multiple supported • EXIF stripped)
                      </span>
                    </div>
                    <label className="cursor-pointer inline-flex items-center space-x-1.5 px-4 py-2 rounded-lg bg-[#D8B77A] text-[#090B0B] text-xs font-semibold hover:bg-[#E7D5B2]">
                      <span>{uploading ? "Uploading..." : "Select Photos"}</span>
                      <input
                        type="file"
                        multiple
                        accept="image/jpeg,image/png,image/webp,image/avif"
                        onChange={handleMultiUpload}
                        disabled={uploading}
                        className="hidden"
                      />
                    </label>
                  </div>
                  <input
                    type="text"
                    value={uploadCaption}
                    onChange={(e) => setUploadCaption(e.target.value)}
                    placeholder="Optional default caption for this batch..."
                    className="w-full px-3 py-1.5 rounded-lg bg-[#111615] border border-white/[0.08] text-xs text-[#F5F1E8]"
                  />
                </div>

                {/* Photos Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {selectedAlbum.photos.map((photo, idx) => (
                    <div
                      key={photo.id}
                      className="rounded-xl overflow-hidden bg-[#090B0B] border border-white/[0.08] flex flex-col"
                    >
                      <div className="aspect-[16/10] relative bg-[#151A18]">
                        <img
                          src={photo.thumbnailUrl}
                          alt={photo.altText}
                          className="w-full h-full object-cover"
                        />
                        {selectedAlbum.coverImage === photo.thumbnailUrl ||
                        selectedAlbum.coverImage === photo.imageUrl ? (
                          <span className="absolute top-2 left-2 px-2 py-0.5 rounded bg-[#D8B77A] text-[#090B0B] text-[10px] font-bold">
                            Cover
                          </span>
                        ) : null}
                      </div>

                      <div className="p-3 space-y-2 text-xs">
                        {editingPhotoId === photo.id ? (
                          <div className="space-y-2">
                            <input
                              type="text"
                              value={editCaption}
                              onChange={(e) => setEditCaption(e.target.value)}
                              placeholder="Caption"
                              className="w-full px-2.5 py-1.5 rounded bg-[#111615] border border-white/[0.1] text-xs text-[#F5F1E8]"
                            />
                            <input
                              type="text"
                              value={editAlt}
                              onChange={(e) => setEditAlt(e.target.value)}
                              placeholder="Alt text (accessibility)"
                              className="w-full px-2.5 py-1.5 rounded bg-[#111615] border border-white/[0.1] text-xs text-[#F5F1E8]"
                            />
                            <div className="flex gap-2">
                              <button
                                type="button"
                                onClick={() => handleSavePhotoMeta(photo.id)}
                                className="px-3 py-1 rounded bg-[#D8B77A] text-[#090B0B] font-semibold"
                              >
                                Save
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingPhotoId(null)}
                                className="px-3 py-1 rounded bg-[#151A18] text-[#A9AAA5]"
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        ) : (
                          <>
                            <div className="text-[#F5F1E8] line-clamp-1">
                              {photo.caption || <span className="text-[#7E807B] italic">No caption</span>}
                            </div>
                            <div className="flex flex-wrap items-center justify-between gap-1.5 pt-1">
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => handleReorder(idx, -1)}
                                  disabled={idx === 0}
                                  className="p-1 rounded bg-[#111615] text-[#A9AAA5] disabled:opacity-30"
                                  title="Move earlier"
                                >
                                  <ArrowUp className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleReorder(idx, 1)}
                                  disabled={idx === selectedAlbum.photos.length - 1}
                                  className="p-1 rounded bg-[#111615] text-[#A9AAA5] disabled:opacity-30"
                                  title="Move later"
                                >
                                  <ArrowDown className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingPhotoId(photo.id);
                                    setEditCaption(photo.caption || "");
                                    setEditAlt(photo.altText);
                                  }}
                                  className="p-1 rounded bg-[#111615] text-[#A9AAA5] hover:text-[#F5F1E8]"
                                  title="Edit caption & alt"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handlePatchAlbum(selectedAlbum.id, {
                                      coverImage: photo.thumbnailUrl || photo.imageUrl,
                                    })
                                  }
                                  className="px-2 py-0.5 rounded bg-[#111615] text-[10.5px] text-[#D8B77A]"
                                >
                                  Set Cover
                                </button>
                              </div>

                              <div className="flex items-center gap-1">
                                {albums.length > 1 && (
                                  <select
                                    value={photo.albumId}
                                    onChange={(e) => handleMovePhotoAlbum(photo.id, e.target.value)}
                                    className="px-1.5 py-0.5 rounded bg-[#111615] border border-white/[0.08] text-[10.5px] text-[#A9AAA5]"
                                    aria-label="Move to album"
                                  >
                                    {albums.map((a) => (
                                      <option key={a.id} value={a.id}>
                                        {a.title}
                                      </option>
                                    ))}
                                  </select>
                                )}
                                <button
                                  type="button"
                                  onClick={() => handleDeletePhoto(photo.id)}
                                  className="p-1 rounded bg-rose-500/10 text-rose-400"
                                  title="Delete photo"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="rounded-2xl bg-[#111615] border border-white/[0.08] p-12 text-center text-xs text-[#A9AAA5]">
                <Images className="w-8 h-8 mx-auto mb-2 text-[#7E807B]" />
                Select or create an event album to manage photographs.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
