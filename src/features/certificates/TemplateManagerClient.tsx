"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import {
  Plus,
  Copy,
  Edit3,
  CheckCircle2,
  XCircle,
  ArrowLeft,
  Archive,
} from "lucide-react";
import {
  BUILT_IN_TEMPLATES,
  CERTIFICATE_CATEGORIES,
  CertificateLayoutConfig,
  PagePresetKey,
} from "@/lib/certificates/constants";
import CertificatePreviewCanvas from "@/components/certificates/CertificatePreviewCanvas";

const CertificateEditor = dynamic(
  () => import("@/components/certificates/CertificateEditor"),
  {
    ssr: false,
    loading: () => (
      <div className="p-12 text-center text-xs font-mono text-[#A9AAA5]">
        Loading Canva-style Certificate Studio...
      </div>
    ),
  }
);

interface TemplateRow {
  id: string;
  name: string;
  description?: string | null;
  category: string;
  isBuiltIn: boolean;
  backgroundAsset?: string | null;
  layoutConfiguration: string;
  width: number;
  height: number;
  orientation: "LANDSCAPE" | "PORTRAIT";
  pagePreset?: PagePresetKey;
  visibility: "PUBLIC" | "APPROVED_ORGANIZERS" | "PRIVATE";
  approvalStatus: string;
  version: number;
  createdBy: string;
  creator?: { name: string; organizationName?: string | null };
  _count?: { issuedCertificates: number };
}

const PREVIEW_SAMPLE = {
  recipient_name: "Priya Verma",
  event_name: "NIMBLUX Hackfest 2026",
  certificate_title: "Certificate of Excellence",
  body_statement:
    "This certificate is awarded to Priya Verma in recognition of Top Finalist in Cloud & AI in NIMBLUX Hackfest 2026.",
  achievement: "Top Finalist in Cloud & AI",
  team_name: "Team Nova",
  rank: "Rank #1",
  college_name: "NIT Trichy",
  metadata_line: "Rank #1   •   Team Nova   •   Institution: NIT Trichy",
  organization_name: "NIMBLUX",
  organizer_name: "NIMBLUX",
  issuer_header: "NIMBLUX  •  OFFICIAL VERIFIED CREDENTIAL",
  event_date: "Dec 1, 2026",
  issue_date: "Dec 2, 2026",
  credential_id: "NMX-2026-SAMPLE123456",
  verification_url: "https://www.nimblux.xyz/certificates/verify/NMX-2026-SAMPLE123456",
  signatory_name: "Program Director",
  signatory_designation: "NIMBLUX",
  custom_message: "",
};

export default function TemplateManagerClient({
  isAdmin,
  backHref,
}: {
  isAdmin: boolean;
  backHref: string;
}) {
  const [templates, setTemplates] = useState<TemplateRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingTemplate, setEditingTemplate] = useState<any | null>(null);
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const loadTemplates = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/certificates/templates");
      const data = await res.json();
      if (res.ok) setTemplates(data.templates || []);
      else setError(data.error || "Failed to load templates");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTemplates();
  }, []);

  const notify = (msg: string) => {
    setMessage(msg);
    setError("");
    setTimeout(() => setMessage(""), 3000);
  };

  const handleSaveEditor = async (payload: any) => {
    const isUpdate = Boolean(payload.id);
    const url = isUpdate
      ? `/api/certificates/templates/${payload.id}`
      : "/api/certificates/templates";
    const res = await fetch(url, {
      method: isUpdate ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Failed to save template");
      return;
    }
    setEditingTemplate(null);
    await loadTemplates();
    notify(isUpdate ? "Template updated!" : "Template created!");
  };

  const handleDuplicate = async (id: string) => {
    const res = await fetch(`/api/certificates/templates/${id}`, { method: "POST" });
    if (res.ok) {
      await loadTemplates();
      notify("Template duplicated into your workspace");
    }
  };

  const handleApproveReject = async (id: string, approvalStatus: "APPROVED" | "REJECTED") => {
    const res = await fetch(`/api/certificates/templates/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        approvalStatus,
        ...(approvalStatus === "APPROVED" ? { visibility: "APPROVED_ORGANIZERS" } : {}),
      }),
    });
    if (res.ok) {
      await loadTemplates();
      notify(`Template ${approvalStatus.toLowerCase()}`);
    }
  };

  const handleArchive = async (id: string) => {
    const res = await fetch(`/api/certificates/templates/${id}`, { method: "DELETE" });
    if (res.ok) {
      await loadTemplates();
      notify("Template archived");
    }
  };

  if (editingTemplate !== null) {
    return (
      <div className="space-y-4">
        <CertificateEditor
          initialTemplate={editingTemplate === "NEW" ? undefined : editingTemplate}
          isAdmin={isAdmin}
          onSave={handleSaveEditor}
          onCancel={() => setEditingTemplate(null)}
        />
      </div>
    );
  }

  const filteredTemplates = templates.filter((t) => {
    if (categoryFilter !== "ALL" && t.category !== categoryFilter) return false;
    if (statusFilter !== "ALL" && t.approvalStatus !== statusFilter) return false;
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link
            href={backHref}
            className="inline-flex items-center space-x-1.5 text-xs font-mono text-[#A9AAA5] hover:text-[#F5F1E8] mb-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Certificates</span>
          </Link>
          <h1 className="text-2xl font-bold text-[#F5F1E8]">Certificate Template Library & Editor</h1>
          <p className="text-xs text-[#A9AAA5] mt-1">
            Customize 12+ print-ready designs or upload your own PNG, JPG, PDF, or sanitized SVG certificate layout.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setEditingTemplate("NEW")}
          className="inline-flex items-center space-x-2 px-4 py-2 rounded-xl bg-[#D8B77A] text-[#090B0B] text-xs font-semibold hover:bg-[#E7D5B2]"
        >
          <Plus className="w-4 h-4" />
          <span>Create Custom Template</span>
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="px-3 py-1.5 rounded-xl bg-[#111615] border border-white/[0.08] text-xs text-[#F5F1E8]"
        >
          <option value="ALL">All Categories ({templates.length})</option>
          {CERTIFICATE_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-1.5 rounded-xl bg-[#111615] border border-white/[0.08] text-xs text-[#F5F1E8]"
        >
          <option value="ALL">All Statuses</option>
          <option value="APPROVED">Approved</option>
          <option value="PENDING">Pending Approval</option>
          <option value="DRAFT">Draft</option>
        </select>
      </div>

      {message && (
        <div className="p-3 rounded-xl bg-[#8FA58E]/15 border border-[#8FA58E]/30 text-xs text-[#F5F1E8]">
          {message}
        </div>
      )}
      {error && (
        <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300">
          {error}
        </div>
      )}

      {loading ? (
        <div className="py-16 text-center text-xs text-[#A9AAA5]">Loading template library...</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredTemplates.map((tpl) => {
            let parsedLayout: CertificateLayoutConfig = BUILT_IN_TEMPLATES[0].layout;
            try {
              parsedLayout = JSON.parse(tpl.layoutConfiguration);
            } catch {}

            return (
              <div
                key={tpl.id}
                className="rounded-2xl bg-[#111615] border border-white/[0.08] overflow-hidden flex flex-col justify-between"
              >
                <div className="p-3 bg-[#090B0B]">
                  <CertificatePreviewCanvas
                    layout={parsedLayout}
                    width={tpl.width}
                    height={tpl.height}
                    backgroundAsset={tpl.backgroundAsset}
                    values={PREVIEW_SAMPLE}
                  />
                </div>

                <div className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5">
                        <h3 className="font-semibold text-sm text-[#F5F1E8]">{tpl.name}</h3>
                        {tpl.isBuiltIn && (
                          <span className="px-1.5 py-0.5 rounded bg-[#D8B77A]/15 text-[#D8B77A] text-[10px] font-mono">
                            Official
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-[#7E807B] mt-0.5">
                        {tpl.category} • v{tpl.version}
                      </p>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-mono ${
                        tpl.approvalStatus === "APPROVED"
                          ? "bg-[#8FA58E]/15 text-[#8FA58E]"
                          : tpl.approvalStatus === "PENDING"
                          ? "bg-amber-500/15 text-amber-300"
                          : "bg-white/[0.06] text-[#A9AAA5]"
                      }`}
                    >
                      {tpl.approvalStatus}
                    </span>
                  </div>

                  {tpl.description && (
                    <p className="text-xs text-[#A9AAA5] line-clamp-2">{tpl.description}</p>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/[0.06] text-xs">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleDuplicate(tpl.id)}
                        className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-lg bg-[#090B0B] border border-white/[0.08] text-[#F5F1E8] hover:border-[#D8B77A]/40"
                      >
                        <Copy className="w-3 h-3 text-[#D8B77A]" />
                        <span>Duplicate</span>
                      </button>
                      {(isAdmin || !tpl.isBuiltIn) && (
                        <button
                          type="button"
                          onClick={() =>
                            setEditingTemplate({
                              id: tpl.id,
                              name: tpl.name,
                              description: tpl.description,
                              category: tpl.category,
                              orientation: tpl.orientation,
                              pagePreset: tpl.pagePreset,
                              width: tpl.width,
                              height: tpl.height,
                              backgroundAsset: tpl.backgroundAsset,
                              layoutConfiguration: parsedLayout,
                              visibility: tpl.visibility,
                            })
                          }
                          className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-lg bg-[#090B0B] border border-white/[0.08] text-[#F5F1E8]"
                        >
                          <Edit3 className="w-3 h-3" />
                          <span>Edit</span>
                        </button>
                      )}
                    </div>

                    <div className="flex items-center gap-1">
                      {isAdmin && tpl.approvalStatus === "PENDING" && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleApproveReject(tpl.id, "APPROVED")}
                            className="p-1.5 rounded-lg bg-[#8FA58E]/15 text-[#8FA58E]"
                            title="Approve template"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleApproveReject(tpl.id, "REJECTED")}
                            className="p-1.5 rounded-lg bg-rose-500/15 text-rose-400"
                            title="Reject template"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                      {!tpl.isBuiltIn && (
                        <button
                          type="button"
                          onClick={() => handleArchive(tpl.id)}
                          className="p-1.5 rounded-lg bg-[#090B0B] text-[#7E807B] hover:text-rose-400"
                          title="Archive template"
                        >
                          <Archive className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
