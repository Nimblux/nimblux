"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  BookOpen,
  Plus,
  Edit,
  Trash2,
  ExternalLink,
  Search,
  CheckCircle2,
  Clock,
  Sparkles,
  Eye,
  Save,
  X,
  AlertCircle,
} from "lucide-react";
import { formatDate } from "@/lib/utils";

export default function AdminBlogPage() {
  const [posts, setPosts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  // Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [editingPost, setEditingPost] = useState<any | null>(null);
  const [formData, setFormData] = useState({
    title: "",
    slug: "",
    category: "internships",
    tags: "",
    excerpt: "",
    content: "",
    coverImage: "",
    authorName: "NIMBLUX Editorial Team",
    authorRole: "Senior Technical Career Researcher",
    status: "DRAFT",
    metaTitle: "",
    metaDescription: "",
    isFeatured: false,
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchPosts = async () => {
    try {
      const res = await fetch("/api/admin/blog");
      const data = await res.json();
      if (data.posts) {
        setPosts(data.posts);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPosts();
  }, []);

  const handleOpenCreate = () => {
    setEditingPost(null);
    setFormData({
      title: "",
      slug: "",
      category: "internships",
      tags: "",
      excerpt: "",
      content: "",
      coverImage: "",
      authorName: "NIMBLUX Editorial Team",
      authorRole: "Senior Technical Career Researcher",
      status: "DRAFT",
      metaTitle: "",
      metaDescription: "",
      isFeatured: false,
    });
    setError(null);
    setModalOpen(true);
  };

  const handleOpenEdit = (post: any) => {
    setEditingPost(post);
    setFormData({
      title: post.title,
      slug: post.slug,
      category: post.category,
      tags: post.tags || "",
      excerpt: post.excerpt,
      content: post.content,
      coverImage: post.coverImage || "",
      authorName: post.authorName,
      authorRole: post.authorRole || "",
      status: post.status,
      metaTitle: post.metaTitle || "",
      metaDescription: post.metaDescription || "",
      isFeatured: Boolean(post.isFeatured),
    });
    setError(null);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);

    try {
      const url = editingPost ? `/api/admin/blog/${editingPost.id}` : "/api/admin/blog";
      const method = editingPost ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to save article.");
      }

      setModalOpen(false);
      fetchPosts();
    } catch (err: any) {
      setError(err.message || "Failed to save article.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to permanently delete this article?")) return;

    try {
      const res = await fetch(`/api/admin/blog/${id}`, { method: "DELETE" });
      if (res.ok) {
        setPosts((prev) => prev.filter((p) => p.id !== id));
      } else {
        alert("Failed to delete article.");
      }
    } catch {
      alert("Error deleting article.");
    }
  };

  const filtered = posts.filter((p) => {
    if (statusFilter !== "ALL" && p.status !== statusFilter) return false;
    if (searchQuery.trim()) {
      const term = searchQuery.toLowerCase();
      return (
        p.title.toLowerCase().includes(term) ||
        p.category.toLowerCase().includes(term) ||
        (p.tags && p.tags.toLowerCase().includes(term))
      );
    }
    return true;
  });

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-white/[0.08]">
        <div>
          <div className="flex items-center space-x-2 text-[#D8B77A] text-xs font-mono uppercase tracking-wider mb-1 font-semibold">
            <BookOpen className="w-3.5 h-3.5" />
            <span>EDITORIAL CONTENT CMS</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-[700] text-[#F5F1E8]">
            Blog & Guides Publishing Management
          </h1>
          <p className="text-xs text-[#A9AAA5] mt-1">
            Author, edit, schedule, and optimize student career articles and technical blueprints.
          </p>
        </div>

        <button
          onClick={handleOpenCreate}
          className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-[9px] text-xs font-semibold text-[#090B0B] bg-[#D8B77A] hover:bg-[#E7D5B2] transition-colors shadow-sm"
        >
          <Plus className="w-4 h-4" />
          <span>Write New Article</span>
        </button>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center space-x-2">
          {["ALL", "PUBLISHED", "DRAFT", "ARCHIVED"].map((s) => (
            <button
              key={s}
              onClick={() => setStatusFilter(s)}
              className={`px-3 py-1.5 rounded-[7px] text-xs font-mono transition-colors ${
                statusFilter === s
                  ? "bg-[#D8B77A] text-[#090B0B] font-semibold"
                  : "bg-[#111615] text-[#A9AAA5] border border-white/[0.08] hover:text-[#F5F1E8]"
              }`}
            >
              {s}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-3.5 h-3.5 absolute left-3 top-3 text-[#7E807B]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search articles by title or tag..."
            className="w-full pl-9 pr-4 py-2 rounded-[8px] bg-[#111615] border border-white/[0.08] text-xs text-[#F5F1E8] placeholder-[#7E807B] focus:outline-none focus:border-[#D8B77A]/50"
          />
        </div>
      </div>

      {/* Articles Table */}
      {loading ? (
        <div className="text-center py-20 text-xs text-[#A9AAA5] font-mono">
          Loading editorial repository...
        </div>
      ) : filtered.length === 0 ? (
        <div className="p-12 rounded-[18px] bg-[#111615] border border-white/[0.08] text-center space-y-3">
          <BookOpen className="w-8 h-8 text-[#D8B77A] mx-auto" />
          <h3 className="text-base font-semibold text-[#F5F1E8]">No Articles Found</h3>
          <p className="text-xs text-[#A9AAA5]">
            Click "Write New Article" above to create your first published guide.
          </p>
        </div>
      ) : (
        <div className="rounded-[18px] bg-[#111615] border border-white/[0.08] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#0E1110] border-b border-white/[0.08] text-[#7E807B] font-mono uppercase tracking-wider text-[10.5px]">
                <tr>
                  <th className="py-3 px-4">Title & Slug</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Author</th>
                  <th className="py-3 px-4">Published</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06] text-[#D6D5CD]">
                {filtered.map((post) => (
                  <tr key={post.id} className="hover:bg-[#151A18] transition-colors">
                    <td className="py-3.5 px-4 font-medium text-[#F5F1E8] max-w-sm">
                      <div className="truncate font-semibold">{post.title}</div>
                      <div className="text-[11px] font-mono text-[#7E807B] truncate">
                        /blog/{post.slug}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="px-2 py-0.5 rounded-[5px] bg-white/[0.05] border border-white/[0.08] font-mono text-[10px] text-[#D8B77A] uppercase">
                        {post.category}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`px-2 py-0.5 rounded-[5px] font-mono text-[10px] ${
                          post.status === "PUBLISHED"
                            ? "bg-[#8FA58E]/15 text-[#8FA58E] border border-[#8FA58E]/30"
                            : "bg-white/[0.05] text-[#A9AAA5] border border-white/[0.08]"
                        }`}
                      >
                        {post.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-[#A9AAA5]">{post.authorName}</td>
                    <td className="py-3.5 px-4 font-mono text-[#7E807B]">
                      {post.publishedAt ? formatDate(post.publishedAt) : "Not published"}
                    </td>
                    <td className="py-3.5 px-4 text-right space-x-2">
                      <Link
                        href={`/blog/${post.slug}`}
                        target="_blank"
                        className="p-1.5 rounded-[6px] bg-[#0E1110] border border-white/[0.08] text-[#A9AAA5] hover:text-[#F5F1E8] inline-block"
                        title="Preview Article"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </Link>
                      <button
                        onClick={() => handleOpenEdit(post)}
                        className="p-1.5 rounded-[6px] bg-[#0E1110] border border-white/[0.08] text-[#D8B77A] hover:text-[#E7D5B2] inline-block"
                        title="Edit Article"
                      >
                        <Edit className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleDelete(post.id)}
                        className="p-1.5 rounded-[6px] bg-[#0E1110] border border-white/[0.08] text-rose-400 hover:text-rose-300 inline-block"
                        title="Delete Article"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Write/Edit Article Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-[#090B0B]/85 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-[#111615] border border-white/[0.1] rounded-[22px] max-w-3xl w-full max-h-[90vh] overflow-y-auto shadow-2xl p-6 sm:p-8 space-y-6">
            <div className="flex items-center justify-between pb-4 border-b border-white/[0.08]">
              <h2 className="text-lg font-bold text-[#F5F1E8]">
                {editingPost ? "Edit Article" : "Create New Article"}
              </h2>
              <button
                onClick={() => setModalOpen(false)}
                className="p-1 rounded-[6px] text-[#A9AAA5] hover:text-[#F5F1E8]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {error && (
              <div className="flex items-center space-x-2 p-3 rounded-[9px] bg-rose-500/10 border border-rose-500/20 text-rose-300 text-xs">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSave} className="space-y-4 text-xs">
              <div>
                <label className="block text-[#A9AAA5] mb-1 font-medium">Article Title *</label>
                <input
                  type="text"
                  required
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  placeholder="e.g. How to Land a Remote Python Internship Without Experience"
                  className="w-full px-3.5 py-2.5 rounded-[8px] bg-[#0E1110] border border-white/[0.08] text-[#F5F1E8] focus:outline-none focus:border-[#D8B77A]/50"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[#A9AAA5] mb-1 font-medium">URL Slug (leave empty to auto-generate)</label>
                  <input
                    type="text"
                    value={formData.slug}
                    onChange={(e) => setFormData({ ...formData, slug: e.target.value })}
                    placeholder="how-to-land-remote-python-internship"
                    className="w-full px-3.5 py-2.5 rounded-[8px] bg-[#0E1110] border border-white/[0.08] text-[#F5F1E8] focus:outline-none focus:border-[#D8B77A]/50"
                  />
                </div>

                <div>
                  <label className="block text-[#A9AAA5] mb-1 font-medium">Category *</label>
                  <select
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-[8px] bg-[#0E1110] border border-white/[0.08] text-[#F5F1E8] focus:outline-none focus:border-[#D8B77A]/50"
                  >
                    <option value="internships">Internships</option>
                    <option value="hackathons">Hackathons</option>
                    <option value="career">Career & Resume</option>
                    <option value="scholarships">Scholarships</option>
                    <option value="courses">Courses & Certifications</option>
                    <option value="guides">General Guides</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[#A9AAA5] mb-1 font-medium">Tags (comma-separated)</label>
                <input
                  type="text"
                  value={formData.tags}
                  onChange={(e) => setFormData({ ...formData, tags: e.target.value })}
                  placeholder="python, internships, freshers, remote, resume"
                  className="w-full px-3.5 py-2.5 rounded-[8px] bg-[#0E1110] border border-white/[0.08] text-[#F5F1E8] focus:outline-none focus:border-[#D8B77A]/50"
                />
              </div>

              <div>
                <label className="block text-[#A9AAA5] mb-1 font-medium">Excerpt / Meta Summary (1-2 sentences) *</label>
                <textarea
                  required
                  rows={2}
                  value={formData.excerpt}
                  onChange={(e) => setFormData({ ...formData, excerpt: e.target.value })}
                  placeholder="A brief compelling overview for Google snippets and social preview cards..."
                  className="w-full px-3.5 py-2.5 rounded-[8px] bg-[#0E1110] border border-white/[0.08] text-[#F5F1E8] focus:outline-none focus:border-[#D8B77A]/50 resize-none"
                />
              </div>

              <div>
                <label className="block text-[#A9AAA5] mb-1 font-medium">Cover Image URL (optional)</label>
                <input
                  type="text"
                  value={formData.coverImage}
                  onChange={(e) => setFormData({ ...formData, coverImage: e.target.value })}
                  placeholder="https://... or /hero-workspace.jpg"
                  className="w-full px-3.5 py-2.5 rounded-[8px] bg-[#0E1110] border border-white/[0.08] text-[#F5F1E8] focus:outline-none focus:border-[#D8B77A]/50"
                />
              </div>

              <div>
                <label className="block text-[#A9AAA5] mb-1 font-medium">Full Article Content (Markdown formatted) *</label>
                <textarea
                  required
                  rows={12}
                  value={formData.content}
                  onChange={(e) => setFormData({ ...formData, content: e.target.value })}
                  placeholder="Write full structured article here with headings, bullet points, and code blocks..."
                  className="w-full px-3.5 py-2.5 rounded-[8px] bg-[#0E1110] border border-white/[0.08] text-[#F5F1E8] focus:outline-none focus:border-[#D8B77A]/50 font-mono text-xs"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[#A9AAA5] mb-1 font-medium">Author Name</label>
                  <input
                    type="text"
                    value={formData.authorName}
                    onChange={(e) => setFormData({ ...formData, authorName: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-[8px] bg-[#0E1110] border border-white/[0.08] text-[#F5F1E8] focus:outline-none focus:border-[#D8B77A]/50"
                  />
                </div>

                <div>
                  <label className="block text-[#A9AAA5] mb-1 font-medium">Publishing Status *</label>
                  <select
                    value={formData.status}
                    onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-[8px] bg-[#0E1110] border border-white/[0.08] text-[#F5F1E8] focus:outline-none focus:border-[#D8B77A]/50"
                  >
                    <option value="DRAFT">DRAFT (Hidden)</option>
                    <option value="PUBLISHED">PUBLISHED (Live)</option>
                    <option value="ARCHIVED">ARCHIVED</option>
                  </select>
                </div>
              </div>

              <div className="pt-4 border-t border-white/[0.08] flex items-center justify-end space-x-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-[8px] bg-[#151A18] text-[#A9AAA5] hover:text-[#F5F1E8] border border-white/[0.08]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-6 py-2 rounded-[8px] font-semibold text-[#090B0B] bg-[#D8B77A] hover:bg-[#E7D5B2] transition-colors disabled:opacity-50"
                >
                  {saving ? "Saving..." : "Save Article"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
