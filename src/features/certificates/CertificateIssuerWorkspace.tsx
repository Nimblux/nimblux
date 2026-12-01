"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import Papa from "papaparse";
import { readSheet } from "read-excel-file/browser";
import {
  Send,
  Upload,
  Download,
  RefreshCw,
  Ban,
  Mail,
  FileArchive,
  Eye,
  LayoutTemplate,
  Search,
  History,
  AlertTriangle,
  Plus,
  Trash2,
  FileSpreadsheet,
  XCircle,
  PenTool,
  ShieldCheck,
  Users,
  CheckCircle2,
} from "lucide-react";
import {
  BUILT_IN_TEMPLATES,
  applySignaturesToLayout,
  buildCategoryBodyStatement,
  CERTIFICATE_CATEGORIES,
  CertificateLayoutConfig,
  formatIssuerHeader,
  formatTeamAndCollegeMetadata,
  SignatureBlockInput,
} from "@/lib/certificates/constants";
import { formatDate } from "@/lib/utils";
import SignatureStudioModal, {
  SavedSignatureAsset,
} from "@/components/certificates/SignatureStudioModal";

const CertificatePreviewCanvas = dynamic(
  () => import("@/components/certificates/CertificatePreviewCanvas"),
  {
    ssr: false,
    loading: () => (
      <div className="aspect-[1123/794] rounded-xl bg-[#090B0B] flex items-center justify-center text-xs font-mono text-[#7E807B]">
        Rendering certificate preview...
      </div>
    ),
  }
);

interface CertificateIssuerWorkspaceProps {
  isAdmin: boolean;
  defaultTab?: "single" | "bulk" | "issued" | "corrections" | "signatures";
  basePath: "/admin/certificates" | "/organizer/certificates";
}

const SIGNATURE_ROLE_PRESETS = [
  { label: "Founder & CEO", designation: "Founder & CEO", organization: "NIMBLUX" },
  { label: "Head of Department", designation: "Head of Department", organization: "" },
  { label: "Principal", designation: "Principal", organization: "" },
  { label: "Head of Organising Committee", designation: "Head of Organising Committee", organization: "" },
  { label: "Event Coordinator", designation: "Event Coordinator", organization: "" },
  { label: "Authorized Signatory", designation: "Authorized Signatory", organization: "" },
];

interface ParsedBulkRow {
  recipientName: string;
  recipientEmail: string;
  achievement?: string;
  rank?: string;
  teamName?: string;
  collegeName?: string;
  participantRole?: string;
  _validEmail: boolean;
  _duplicateEmail: boolean;
}

export default function CertificateIssuerWorkspace({
  isAdmin,
  defaultTab = "issued",
  basePath,
}: CertificateIssuerWorkspaceProps) {
  const [tab, setTab] = useState<"single" | "bulk" | "issued" | "corrections" | "signatures">(defaultTab);
  const [templates, setTemplates] = useState<any[]>([]);
  const [assets, setAssets] = useState<any[]>([]);
  const [certificates, setCertificates] = useState<any[]>([]);
  const [batches, setBatches] = useState<any[]>([]);
  const [corrections, setCorrections] = useState<any[]>([]);
  const [hackathons, setHackathons] = useState<any[]>([]);
  const [selectedCertIds, setSelectedCertIds] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  // Signature Studio & Permissions Modals
  const [showSigModal, setShowSigModal] = useState(false);
  const [replacingSigAsset, setReplacingSigAsset] = useState<SavedSignatureAsset | null>(null);
  const [assignToSlotIdx, setAssignToSlotIdx] = useState<number | null>(null);
  const [permModalAsset, setPermModalAsset] = useState<any | null>(null);
  const [organizersList, setOrganizersList] = useState<any[]>([]);
  const [selectedOrganizerIds, setSelectedOrganizerIds] = useState<string[]>([]);
  const [savingPerms, setSavingPerms] = useState(false);

  // Shared issuance fields
  const [templateId, setTemplateId] = useState(BUILT_IN_TEMPLATES[0].id);
  const [category, setCategory] = useState<string>(CERTIFICATE_CATEGORIES[0]);
  const [organizationName, setOrganizationName] = useState("NIMBLUX");
  const [organizationLogo, setOrganizationLogo] = useState("");
  const [certificateTitle, setCertificateTitle] = useState("Certificate of Participation");
  const [eventName, setEventName] = useState("");
  const [hackathonId, setHackathonId] = useState("");
  const [eventDate, setEventDate] = useState("");
  const [customMessage, setCustomMessage] = useState("");
  const [publicVisibility, setPublicVisibility] = useState(true);
  const [sendEmail, setSendEmail] = useState(true);

  // Signatures (1 to 6 blocks)
  const [signatures, setSignatures] = useState<SignatureBlockInput[]>([
    { name: "", designation: "Program Organizer", organization: "", imageUrl: "", assetId: null, showLine: true, fontSize: 14, spacing: 6 },
  ]);

  // Single issue fields
  const [recipientName, setRecipientName] = useState("");
  const [recipientEmail, setRecipientEmail] = useState("");
  const [achievement, setAchievement] = useState("");
  const [rank, setRank] = useState("");
  const [teamName, setTeamName] = useState("");
  const [collegeName, setCollegeName] = useState("");
  const [participantRole, setParticipantRole] = useState("");

  // Bulk fields
  const [sourceMode, setSourceMode] = useState("MANUAL");
  const [bulkRows, setBulkRows] = useState<ParsedBulkRow[]>([]);
  const [batchProgress, setBatchProgress] = useState<{
    active: boolean;
    processed: number;
    total: number;
    batchId: string;
  } | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [auditModalCert, setAuditModalCert] = useState<any | null>(null);

  const loadAll = useCallback(async () => {
    const params = new URLSearchParams();
    if (searchQuery.trim()) params.set("q", searchQuery.trim());
    if (statusFilter !== "ALL") params.set("status", statusFilter);

    const [tplRes, issuedRes, corrRes, hackRes, assetRes] = await Promise.all([
      fetch("/api/certificates/templates"),
      fetch(`/api/certificates/issued?${params.toString()}`),
      fetch("/api/certificates/corrections"),
      fetch(`/api/hackathons?status=${isAdmin ? "ALL" : "MINE"}`),
      fetch("/api/certificates/assets"),
    ]);

    if (tplRes.ok) {
      const d = await tplRes.json();
      setTemplates(d.templates || []);
    }
    if (issuedRes.ok) {
      const d = await issuedRes.json();
      setCertificates(d.certificates || []);
      setBatches(d.batches || []);
    }
    if (corrRes.ok) {
      const d = await corrRes.json();
      setCorrections(d.requests || []);
    }
    if (hackRes.ok) {
      const d = await hackRes.json();
      setHackathons(d.hackathons || []);
    }
    if (assetRes.ok) {
      const d = await assetRes.json();
      setAssets(d.assets || []);
    }
  }, [isAdmin, searchQuery, statusFilter]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const notify = (msg: string) => {
    setStatusMsg(msg);
    setErrorMsg("");
    setTimeout(() => setStatusMsg(""), 5000);
  };

  const primarySig = signatures[0] || { name: "", designation: "Program Organizer", imageUrl: "" };
  const nameDuplicateWarning =
    recipientName.trim() &&
    primarySig.name.trim() &&
    recipientName.trim().toLowerCase() === primarySig.name.trim().toLowerCase();

  const selectedTemplateObj = templates.find((t) => t.id === templateId);
  let activeLayout: CertificateLayoutConfig =
    BUILT_IN_TEMPLATES.find((t) => t.id === templateId)?.layout || BUILT_IN_TEMPLATES[0].layout;
  if (selectedTemplateObj?.layoutConfiguration) {
    try {
      activeLayout = JSON.parse(selectedTemplateObj.layoutConfiguration);
    } catch {}
  }

  // Merge multi-signature blocks (1 to 6) into live preview identically to PDF generation
  const previewLayout: CertificateLayoutConfig = applySignaturesToLayout(
    activeLayout,
    signatures.filter((s) => s.name?.trim()),
    selectedTemplateObj?.width || 1123,
    selectedTemplateObj?.height || 794
  );

  const handleToggleSignatureActive = async (asset: any) => {
    const res = await fetch(`/api/certificates/assets/${asset.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !asset.isActive }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErrorMsg(data.error || "Failed to update signature status");
      return;
    }
    notify(
      data.asset?.isActive
        ? `Re-activated signature "${asset.name}".`
        : `Revoked future usage of signature "${asset.name}". Previously issued certificates remain unchanged.`
    );
    await loadAll();
  };

  const handleDeleteSignature = async (asset: any) => {
    if (
      !confirm(
        `Delete signature "${asset.name}" from the library? Previously issued certificates keep their immutable snapshots.`
      )
    ) {
      return;
    }
    const res = await fetch(`/api/certificates/assets/${asset.id}`, {
      method: "DELETE",
    });
    if (res.ok) {
      notify(`Deleted signature "${asset.name}".`);
      await loadAll();
    } else {
      const data = await res.json().catch(() => ({}));
      setErrorMsg(data.error || "Failed to delete signature");
    }
  };

  const openPermissionsModal = async (asset: any) => {
    setPermModalAsset(asset);
    const existingIds = String(asset.allowedOrganizerIds || "")
      .split(",")
      .map((s: string) => s.trim())
      .filter(Boolean);
    setSelectedOrganizerIds(existingIds);
    if (organizersList.length === 0) {
      const res = await fetch("/api/certificates/organizers");
      if (res.ok) {
        const d = await res.json();
        setOrganizersList(d.organizers || []);
      }
    }
  };

  const saveOrganizerPermissions = async (visibilityMode: string) => {
    if (!permModalAsset) return;
    setSavingPerms(true);
    try {
      const res = await fetch(`/api/certificates/assets/${permModalAsset.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          visibility: visibilityMode,
          allowedOrganizerIds: selectedOrganizerIds.join(","),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Failed to update signature permissions");
        return;
      }
      notify(`Updated authorization permissions for "${permModalAsset.name}".`);
      setPermModalAsset(null);
      await loadAll();
    } finally {
      setSavingPerms(false);
    }
  };

  if (organizationLogo) {
    const logoEl = previewLayout.elements.find((e) => e.id === "brand-logo");
    if (logoEl) logoEl.src = organizationLogo;
  }

  const normalizeImportedRows = (rawObjects: any[]) => {
    const seenEmails = new Set<string>();
    const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const mapped: ParsedBulkRow[] = rawObjects
      .map((row) => {
        const name = String(
          row.recipientName || row.name || row.Name || row["Recipient Name"] || ""
        ).trim();
        const email = String(
          row.recipientEmail || row.email || row.Email || row["Recipient Email"] || ""
        )
          .trim()
          .toLowerCase();
        const isDup = Boolean(email && seenEmails.has(email));
        if (email) seenEmails.add(email);
        return {
          recipientName: name,
          recipientEmail: email,
          achievement: String(row.achievement || row.Achievement || "").trim(),
          rank: String(row.rank || row.Rank || "").trim(),
          teamName: String(row.teamName || row.team || row.Team || "").trim(),
          collegeName: String(row.collegeName || row.college || row.College || "").trim(),
          participantRole: String(row.participantRole || row.role || row.Role || "").trim(),
          _validEmail: emailRe.test(email) && name.length >= 2,
          _duplicateEmail: isDup,
        };
      })
      .filter((r) => r.recipientName || r.recipientEmail);
    setBulkRows(mapped);
    notify(`Parsed ${mapped.length} rows (${mapped.filter((r) => r._validEmail && !r._duplicateEmail).length} valid unique recipients).`);
  };

  const handleSpreadsheetUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      if (file.name.toLowerCase().endsWith(".xlsx")) {
        const rows = await readSheet(file);
        if (rows.length < 2) {
          setErrorMsg("XLSX file needs a header row and at least one recipient row.");
          return;
        }
        const headers = rows[0].map((h) => String(h ?? "").trim());
        const objects = rows.slice(1).map((cells) => {
          const obj: Record<string, any> = {};
          headers.forEach((h, i) => {
            obj[h] = cells[i] ?? "";
          });
          return obj;
        });
        normalizeImportedRows(objects);
      } else {
        Papa.parse(file, {
          header: true,
          skipEmptyLines: true,
          complete: (results) => normalizeImportedRows(results.data as any[]),
        });
      }
    } catch (err: any) {
      setErrorMsg(err?.message || "Failed to parse spreadsheet file.");
    } finally {
      e.target.value = "";
    }
  };

  const handleSingleIssue = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg("");
    try {
      const res = await fetch("/api/certificates/issue", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          templateId,
          recipientName,
          recipientEmail,
          category,
          hackathonId: hackathonId || null,
          organizationName,
          organizationLogo: organizationLogo || null,
          certificateTitle,
          eventName,
          achievement: achievement || null,
          rank: rank || null,
          teamName: teamName || null,
          collegeName: collegeName || null,
          participantRole: participantRole || null,
          eventDate: eventDate || null,
          signatoryName: primarySig.name || null,
          signatoryDesignation: primarySig.designation || null,
          signatorySignatureUrl: primarySig.imageUrl || null,
          signatures: signatures.filter((s) => s.name?.trim()),
          customMessage: customMessage || null,
          publicVisibility,
          sendEmail,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Failed to issue certificate");
        return;
      }
      notify(`Issued credential ${data.certificate.credentialId} to ${recipientEmail}`);
      setRecipientName("");
      setRecipientEmail("");
      await loadAll();
    } finally {
      setSubmitting(false);
    }
  };

  const handleBulkIssue = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg("");
    try {
      const validRecipients =
        sourceMode === "MANUAL"
          ? bulkRows.filter((r) => r._validEmail && !r._duplicateEmail)
          : [];

      const res = await fetch("/api/certificates/bulk-issue", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          templateId,
          category,
          hackathonId: hackathonId || null,
          organizationName,
          organizationLogo: organizationLogo || null,
          certificateTitle,
          eventName,
          eventDate: eventDate || null,
          signatoryName: primarySig.name || null,
          signatoryDesignation: primarySig.designation || null,
          signatorySignatureUrl: primarySig.imageUrl || null,
          signatures: signatures.filter((s) => s.name?.trim()),
          customMessage: customMessage || null,
          publicVisibility,
          sendEmail,
          sourceMode,
          recipients: validRecipients,
          chunked: true,
        }),
      });
      let data = await res.json();
      if (!res.ok && !data.batch) {
        setErrorMsg(data.error || "Bulk issuance failed");
        return;
      }

      let currentBatch = data.batch;
      setBatchProgress({
        active: Boolean(data.hasMoreChunks),
        processed: (currentBatch?.successfulCount || 0) + (currentBatch?.failedCount || 0),
        total: currentBatch?.totalRecipients || validRecipients.length,
        batchId: currentBatch?.id,
      });

      let nextOffset = data.nextOffset;
      let hasMore = Boolean(data.hasMoreChunks);

      while (hasMore && nextOffset !== null) {
        const chunkRes = await fetch(`/api/certificates/batches/${currentBatch.id}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "process_chunk", offset: nextOffset, limit: 15 }),
        });
        const chunkData = await chunkRes.json();
        currentBatch = chunkData.batch || currentBatch;
        hasMore = Boolean(chunkData.hasMoreChunks);
        nextOffset = chunkData.nextOffset;
        setBatchProgress({
          active: hasMore,
          processed: (currentBatch?.successfulCount || 0) + (currentBatch?.failedCount || 0),
          total: currentBatch?.totalRecipients || validRecipients.length,
          batchId: currentBatch?.id,
        });
        if (currentBatch?.processingStatus === "CANCELLED") break;
      }

      setBatchProgress(null);
      notify(
        `Batch complete: ${currentBatch?.successfulCount || 0} issued, ${currentBatch?.failedCount || 0} failed.`
      );
      await loadAll();
    } finally {
      setSubmitting(false);
    }
  };

  const handleBatchAction = async (batchId: string, action: "cancel" | "retry_failed") => {
    const res = await fetch(`/api/certificates/batches/${batchId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    const d = await res.json();
    if (res.ok) {
      notify(action === "cancel" ? "Batch cancelled." : `Retried failed records (${d.retriedSuccess || 0} succeeded).`);
      await loadAll();
    } else {
      setErrorMsg(d.error || "Batch action failed.");
    }
  };

  const handleZipDownload = async () => {
    if (selectedCertIds.length === 0) return;
    const res = await fetch("/api/certificates/bulk-zip", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ certificateIds: selectedCertIds }),
    });
    if (!res.ok) {
      setErrorMsg("Failed to build ZIP archive");
      return;
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `nimblux-certificates-${Date.now()}.zip`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleRevoke = async (certId: string) => {
    const reason = prompt("Enter reason for revoking this certificate:");
    if (!reason?.trim()) return;
    const res = await fetch(`/api/certificates/manage/${certId}/revoke`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason }),
    });
    if (res.ok) {
      notify("Certificate revoked and audit log recorded.");
      await loadAll();
    }
  };

  const handleReissue = async (cert: any) => {
    const correctedName = prompt("Corrected Recipient Name:", cert.recipientName);
    if (!correctedName?.trim()) return;
    const reason = prompt("Reason for versioned reissuance:", "Name / detail correction");
    const res = await fetch(`/api/certificates/manage/${cert.id}/reissue`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        recipientName: correctedName.trim(),
        reason: reason || "Correction",
      }),
    });
    const data = await res.json();
    if (res.ok) {
      notify(`Reissued as ${data.certificate.credentialId}. Previous record marked SUPERSEDED.`);
      await loadAll();
    } else {
      setErrorMsg(data.error || "Reissue failed");
    }
  };

  const handleRetryEmail = async (certId: string) => {
    const res = await fetch(`/api/certificates/manage/${certId}/retry-email`, {
      method: "POST",
    });
    const data = await res.json();
    if (data.success) notify("Email delivered!");
    else setErrorMsg(data.error || "Email retry failed");
    await loadAll();
  };

  const sampleRow = tab === "bulk" && bulkRows[0] ? bulkRows[0] : null;
  const effRecipient = sampleRow ? sampleRow.recipientName : recipientName || "Recipient Name";
  const effAchievement = sampleRow ? sampleRow.achievement : achievement;
  const effRank = sampleRow ? sampleRow.rank : rank;
  const effTeam = sampleRow ? sampleRow.teamName : teamName;
  const effCollege = sampleRow ? sampleRow.collegeName : collegeName;
  const effRole = sampleRow ? sampleRow.participantRole : participantRole;

  const previewValues = {
    recipient_name: effRecipient,
    event_name: eventName || "Event / Hackathon Name",
    certificate_title: certificateTitle || category,
    body_statement: buildCategoryBodyStatement({
      category,
      recipientName: effRecipient,
      eventName: eventName || "Event / Hackathon Name",
      achievement: effAchievement,
      rank: effRank,
      customMessage,
    }),
    achievement: effAchievement || "outstanding participation and contribution",
    team_name: effTeam ? (/^team\s+/i.test(effTeam) ? effTeam : `Team ${effTeam}`) : "",
    rank: effRank || "",
    college_name: effCollege || "",
    participant_role: effRole || "",
    metadata_line: formatTeamAndCollegeMetadata({
      rank: effRank,
      teamName: effTeam,
      collegeName: effCollege,
      participantRole: effRole,
    }),
    organization_name: organizationName || "NIMBLUX",
    organization_logo: organizationLogo || "",
    organizer_name: organizationName || "NIMBLUX",
    issuer_header: formatIssuerHeader(organizationName || "NIMBLUX"),
    event_date: eventDate || "Dec 2026",
    issue_date: new Date().toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    }),
    credential_id: "NMX-2026-PREVIEW00001",
    verification_url: "https://www.nimblux.xyz/certificates/verify/NMX-2026-PREVIEW00001",
    signatory_name: primarySig.name || organizationName || "NIMBLUX",
    signatory_designation: primarySig.designation || "Authorized Signatory",
    signature_1_image: primarySig.imageUrl || "",
    custom_message: customMessage || "",
  };

  const validCount = certificates.filter((c) => c.verificationStatus === "VALID").length;
  const revokedCount = certificates.filter((c) => c.verificationStatus === "REVOKED").length;
  const supersededCount = certificates.filter((c) => c.verificationStatus === "SUPERSEDED").length;
  const failedEmailCount = certificates.filter((c) => c.emailStatus === "FAILED").length;
  const signatureAssets = assets.filter((a) => a.type === "SIGNATURE");
  const logoAssets = assets.filter((a) => a.type !== "SIGNATURE" && a.type !== "BACKGROUND");

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#F5F1E8]">
            Certificate Management & Issuance Suite
          </h1>
          <p className="text-xs text-[#A9AAA5] mt-1">
            Issue verifiable PDF credentials with embedded QR verification, snapshot versioning, and durable batch tracking.
          </p>
        </div>

        <Link
          href={`${basePath}/templates`}
          className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-[#151A18] border border-white/[0.1] text-xs font-medium text-[#F5F1E8] hover:border-[#D8B77A]/40"
        >
          <LayoutTemplate className="w-3.5 h-3.5 text-[#D8B77A]" />
          <span>Templates & Canva Studio</span>
        </Link>
      </div>

      {/* KPI Metrics Row */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
        {[
          { label: "Total Issued", value: certificates.length, color: "text-[#F5F1E8]" },
          { label: "Valid", value: validCount, color: "text-[#8FA58E]" },
          { label: "Superseded", value: supersededCount, color: "text-amber-300" },
          { label: "Revoked", value: revokedCount, color: "text-rose-400" },
          { label: "Email Failed", value: failedEmailCount, color: failedEmailCount > 0 ? "text-rose-400" : "text-[#A9AAA5]" },
        ].map((kpi) => (
          <div key={kpi.label} className="rounded-xl bg-[#111615] border border-white/[0.08] p-3.5">
            <div className="text-[11px] font-mono text-[#7E807B]">{kpi.label}</div>
            <div className={`text-xl font-bold font-mono mt-1 ${kpi.color}`}>{kpi.value}</div>
          </div>
        ))}
      </div>

      {/* Workspace Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-white/[0.08] pb-3">
        {[
          { key: "issued", label: `Issued Certificates (${certificates.length})` },
          { key: "single", label: "Issue Individual" },
          { key: "bulk", label: "Bulk Issue (CSV / XLSX / Events)" },
          { key: "signatures", label: `Signature Library (${signatureAssets.length})` },
          { key: "corrections", label: `Corrections (${corrections.length})` },
        ].map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key as any)}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors ${
              tab === t.key
                ? "bg-[#D8B77A] text-[#090B0B]"
                : "bg-[#111615] text-[#A9AAA5] border border-white/[0.08] hover:text-[#F5F1E8]"
            }`}
          >
            {t.label}
          </button>
        ))}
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

      {/* TAB: ISSUED CERTIFICATES & BATCHES */}
      {tab === "issued" && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center space-x-2 px-3 py-1.5 rounded-xl bg-[#111615] border border-white/[0.08]">
                <Search className="w-3.5 h-3.5 text-[#D8B77A]" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search ID, name, email, event..."
                  className="bg-transparent text-xs text-[#F5F1E8] focus:outline-none w-52"
                />
              </div>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-3 py-1.5 rounded-xl bg-[#111615] border border-white/[0.08] text-xs text-[#F5F1E8]"
              >
                <option value="ALL">All Statuses</option>
                <option value="VALID">Valid</option>
                <option value="SUPERSEDED">Superseded</option>
                <option value="REVOKED">Revoked</option>
                <option value="EXPIRED">Expired</option>
              </select>
              <button
                type="button"
                onClick={loadAll}
                className="px-3 py-1.5 rounded-xl bg-[#151A18] border border-white/[0.08] text-xs text-[#F5F1E8]"
              >
                Apply
              </button>
            </div>

            {selectedCertIds.length > 0 && (
              <button
                type="button"
                onClick={handleZipDownload}
                className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-[#D8B77A] text-[#090B0B] text-xs font-semibold"
              >
                <FileArchive className="w-3.5 h-3.5" />
                <span>Download {selectedCertIds.length} as ZIP</span>
              </button>
            )}
          </div>

          <div className="rounded-2xl bg-[#111615] border border-white/[0.08] overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#0E1110] border-b border-white/[0.08] text-[#A9AAA5] font-mono">
                <tr>
                  <th className="p-3">
                    <input
                      type="checkbox"
                      checked={
                        certificates.length > 0 && selectedCertIds.length === certificates.length
                      }
                      onChange={(e) =>
                        setSelectedCertIds(
                          e.target.checked ? certificates.map((c) => c.id) : []
                        )
                      }
                    />
                  </th>
                  <th className="p-3">Credential ID</th>
                  <th className="p-3">Recipient</th>
                  <th className="p-3">Event / Title</th>
                  <th className="p-3">Status</th>
                  <th className="p-3">Email</th>
                  <th className="p-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {certificates.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-8 text-center text-[#7E807B]">
                      No certificates match your filter yet.
                    </td>
                  </tr>
                ) : (
                  certificates.map((cert) => (
                    <tr key={cert.id} className="hover:bg-white/[0.02]">
                      <td className="p-3">
                        <input
                          type="checkbox"
                          checked={selectedCertIds.includes(cert.id)}
                          onChange={(e) =>
                            setSelectedCertIds((prev) =>
                              e.target.checked
                                ? [...prev, cert.id]
                                : prev.filter((id) => id !== cert.id)
                            )
                          }
                        />
                      </td>
                      <td className="p-3 font-mono text-[#D8B77A] font-semibold whitespace-nowrap">
                        {cert.credentialId}
                      </td>
                      <td className="p-3">
                        <div className="font-medium text-[#F5F1E8]">{cert.recipientName}</div>
                        <div className="text-[11px] text-[#7E807B]">{cert.recipientEmail}</div>
                      </td>
                      <td className="p-3">
                        <div className="text-[#F5F1E8]">{cert.eventName}</div>
                        <div className="text-[11px] text-[#A9AAA5]">{cert.certificateTitle}</div>
                      </td>
                      <td className="p-3">
                        <span
                          className={`px-2 py-0.5 rounded font-mono text-[10.5px] ${
                            cert.verificationStatus === "VALID"
                              ? "bg-[#8FA58E]/15 text-[#8FA58E]"
                              : cert.verificationStatus === "REVOKED"
                              ? "bg-rose-500/15 text-rose-400"
                              : "bg-amber-500/15 text-amber-300"
                          }`}
                        >
                          {cert.verificationStatus}
                        </span>
                      </td>
                      <td className="p-3 font-mono text-[11px]">
                        <span
                          className={
                            cert.emailStatus === "SENT"
                              ? "text-[#8FA58E]"
                              : cert.emailStatus === "FAILED"
                              ? "text-rose-400"
                              : "text-[#A9AAA5]"
                          }
                        >
                          {cert.emailStatus}
                        </span>
                      </td>
                      <td className="p-3">
                        <div className="flex items-center justify-end gap-1.5">
                          <Link
                            href={`/certificates/verify/${cert.credentialId}`}
                            target="_blank"
                            className="p-1.5 rounded bg-[#090B0B] text-[#A9AAA5] hover:text-[#F5F1E8]"
                            title="Verify page"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </Link>
                          <a
                            href={`/api/certificates/download/${cert.credentialId}`}
                            className="p-1.5 rounded bg-[#090B0B] text-[#D8B77A]"
                            title="Download PDF"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </a>
                          <button
                            type="button"
                            onClick={() => handleRetryEmail(cert.id)}
                            className="p-1.5 rounded bg-[#090B0B] text-[#A9AAA5] hover:text-[#F5F1E8]"
                            title="Send / Retry Email"
                          >
                            <Mail className="w-3.5 h-3.5" />
                          </button>
                          {cert.verificationStatus === "VALID" && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleReissue(cert)}
                                className="p-1.5 rounded bg-[#090B0B] text-[#D8B77A]"
                                title="Versioned Reissue / Correction"
                              >
                                <RefreshCw className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRevoke(cert.id)}
                                className="p-1.5 rounded bg-rose-500/10 text-rose-400"
                                title="Revoke certificate"
                              >
                                <Ban className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() => setAuditModalCert(cert)}
                            className="p-1.5 rounded bg-[#090B0B] text-[#A9AAA5]"
                            title="Audit History"
                          >
                            <History className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {batches.length > 0 && (
            <div className="rounded-2xl bg-[#111615] border border-white/[0.08] p-5 space-y-3 text-xs">
              <h3 className="font-semibold text-[#F5F1E8]">Recent Bulk Batches</h3>
              <div className="space-y-2">
                {batches.map((b) => (
                  <div
                    key={b.id}
                    className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-[#090B0B] border border-white/[0.06]"
                  >
                    <div>
                      <div className="font-mono text-[#D8B77A]">
                        Batch {b.id.slice(0, 8)} • {b.processingStatus}
                      </div>
                      <div className="text-[#A9AAA5] mt-0.5">
                        {b.successfulCount} / {b.totalRecipients} succeeded • {b.failedCount} failed • {formatDate(b.createdAt)}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {b.failedCount > 0 && (
                        <button
                          type="button"
                          onClick={() => handleBatchAction(b.id, "retry_failed")}
                          className="px-2.5 py-1 rounded bg-[#D8B77A] text-[#090B0B] font-semibold"
                        >
                          Retry Failed
                        </button>
                      )}
                      {b.processingStatus === "PROCESSING" && (
                        <button
                          type="button"
                          onClick={() => handleBatchAction(b.id, "cancel")}
                          className="px-2.5 py-1 rounded bg-rose-500/15 text-rose-400"
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB: SINGLE OR BULK ISSUANCE */}
      {(tab === "single" || tab === "bulk") && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={tab === "single" ? handleSingleIssue : handleBulkIssue}
            className="xl:col-span-6 rounded-2xl bg-[#111615] border border-white/[0.08] p-6 space-y-4 text-xs"
          >
            <h2 className="text-base font-bold text-[#F5F1E8]">
              {tab === "single" ? "Issue Individual Certificate" : "Bulk Certificate Issuance"}
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="space-y-1">
                <span className="text-[#A9AAA5]">Template</span>
                <select
                  value={templateId}
                  onChange={(e) => setTemplateId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#090B0B] border border-white/[0.08] text-[#F5F1E8]"
                >
                  {templates.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1">
                <span className="text-[#A9AAA5]">Certificate Category</span>
                <select
                  value={category}
                  onChange={(e) => {
                    setCategory(e.target.value);
                    setCertificateTitle(e.target.value);
                  }}
                  className="w-full px-3 py-2 rounded-xl bg-[#090B0B] border border-white/[0.08] text-[#F5F1E8]"
                >
                  {CERTIFICATE_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="space-y-1">
                <span className="text-[#A9AAA5]">Certificate Title *</span>
                <input
                  type="text"
                  required
                  value={certificateTitle}
                  onChange={(e) => setCertificateTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#090B0B] border border-white/[0.08] text-[#F5F1E8]"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[#A9AAA5]">Issuing Organization *</span>
                <input
                  type="text"
                  required
                  value={organizationName}
                  onChange={(e) => setOrganizationName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#090B0B] border border-white/[0.08] text-[#F5F1E8]"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="space-y-1 sm:col-span-2">
                <span className="text-[#A9AAA5]">Event / Program Name *</span>
                <input
                  type="text"
                  required
                  value={eventName}
                  onChange={(e) => setEventName(e.target.value)}
                  placeholder="e.g. Innovathon 2026"
                  className="w-full px-3 py-2 rounded-xl bg-[#090B0B] border border-white/[0.08] text-[#F5F1E8]"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[#A9AAA5]">Event Date (Optional)</span>
                <input
                  type="text"
                  value={eventDate}
                  onChange={(e) => setEventDate(e.target.value)}
                  placeholder="Dec 1, 2026"
                  className="w-full px-3 py-2 rounded-xl bg-[#090B0B] border border-white/[0.08] text-[#F5F1E8]"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="space-y-1">
                <span className="text-[#A9AAA5]">Link Hackathon (Optional)</span>
                <select
                  value={hackathonId}
                  onChange={(e) => {
                    setHackathonId(e.target.value);
                    const found = hackathons.find((h) => h.id === e.target.value);
                    if (found && !eventName) setEventName(found.title);
                  }}
                  className="w-full px-3 py-2 rounded-xl bg-[#090B0B] border border-white/[0.08] text-[#F5F1E8]"
                >
                  <option value="">None / Standalone Event</option>
                  {hackathons.map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.title}
                    </option>
                  ))}
                </select>
              </label>

              {logoAssets.length > 0 && (
                <label className="space-y-1">
                  <span className="text-[#A9AAA5]">Organization Logo Override</span>
                  <select
                    value={organizationLogo}
                    onChange={(e) => setOrganizationLogo(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#090B0B] border border-white/[0.08] text-[#F5F1E8]"
                  >
                    <option value="">Use Template Default Logo</option>
                    {logoAssets.map((a) => (
                      <option key={a.id} value={a.url}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>

            {tab === "single" ? (
              <div className="space-y-3 pt-2 border-t border-white/[0.06]">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="space-y-1">
                    <span className="text-[#A9AAA5]">Recipient Full Name *</span>
                    <input
                      type="text"
                      required
                      value={recipientName}
                      onChange={(e) => setRecipientName(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-[#090B0B] border border-white/[0.08] text-[#F5F1E8]"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[#A9AAA5]">Recipient Email *</span>
                    <input
                      type="email"
                      required
                      value={recipientEmail}
                      onChange={(e) => setRecipientEmail(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-[#090B0B] border border-white/[0.08] text-[#F5F1E8]"
                    />
                  </label>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input
                    type="text"
                    value={achievement}
                    onChange={(e) => setAchievement(e.target.value)}
                    placeholder="Achievement / Award (opt.)"
                    className="px-3 py-2 rounded-xl bg-[#090B0B] border border-white/[0.08] text-[#F5F1E8]"
                  />
                  <input
                    type="text"
                    value={rank}
                    onChange={(e) => setRank(e.target.value)}
                    placeholder="Rank (optional)"
                    className="px-3 py-2 rounded-xl bg-[#090B0B] border border-white/[0.08] text-[#F5F1E8]"
                  />
                  <input
                    type="text"
                    value={participantRole}
                    onChange={(e) => setParticipantRole(e.target.value)}
                    placeholder="Role e.g. Finalist (opt.)"
                    className="px-3 py-2 rounded-xl bg-[#090B0B] border border-white/[0.08] text-[#F5F1E8]"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    value={teamName}
                    onChange={(e) => setTeamName(e.target.value)}
                    placeholder="Team Name (optional)"
                    className="px-3 py-2 rounded-xl bg-[#090B0B] border border-white/[0.08] text-[#F5F1E8]"
                  />
                  <input
                    type="text"
                    value={collegeName}
                    onChange={(e) => setCollegeName(e.target.value)}
                    placeholder="College / Institution (optional)"
                    className="px-3 py-2 rounded-xl bg-[#090B0B] border border-white/[0.08] text-[#F5F1E8]"
                  />
                </div>
              </div>
            ) : (
              <div className="space-y-3 pt-2 border-t border-white/[0.06]">
                <label className="space-y-1 block">
                  <span className="text-[#A9AAA5]">Recipient Source</span>
                  <select
                    value={sourceMode}
                    onChange={(e) => setSourceMode(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#090B0B] border border-white/[0.08] text-[#F5F1E8]"
                  >
                    <option value="MANUAL">Upload CSV or XLSX Recipient List</option>
                    <option value="HACKATHON_REGISTRATIONS">Import Hackathon Participants</option>
                    <option value="HACKATHON_ATTENDANCE">Import Checked-in Attendees</option>
                    <option value="HACKATHON_SUBMISSIONS">Import Submission Teams</option>
                    <option value="HACKATHON_WINNERS">Import Hackathon Winners</option>
                  </select>
                </label>

                {sourceMode === "MANUAL" && (
                  <div className="p-4 rounded-xl bg-[#090B0B] border border-dashed border-white/[0.15] space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <a
                        href="/api/certificates/bulk-issue?template=csv"
                        className="inline-flex items-center space-x-1 text-[#D8B77A] hover:underline"
                      >
                        <FileSpreadsheet className="w-3.5 h-3.5" />
                        <span>Download Import Template (.csv)</span>
                      </a>
                      <label className="cursor-pointer inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-[#D8B77A] text-[#090B0B] font-semibold">
                        <Upload className="w-3.5 h-3.5" />
                        <span>Upload CSV / XLSX</span>
                        <input
                          type="file"
                          accept=".csv,.xlsx"
                          onChange={handleSpreadsheetUpload}
                          className="hidden"
                        />
                      </label>
                    </div>

                    {bulkRows.length > 0 && (
                      <div className="space-y-2">
                        <div className="text-[#8FA58E] font-mono">
                          Valid unique: {bulkRows.filter((r) => r._validEmail && !r._duplicateEmail).length} / {bulkRows.length} rows
                        </div>
                        <div className="max-h-36 overflow-y-auto rounded-lg border border-white/[0.06] divide-y divide-white/[0.05]">
                          {bulkRows.slice(0, 20).map((row, idx) => (
                            <div
                              key={idx}
                              className={`px-2.5 py-1.5 flex items-center justify-between text-[11px] ${
                                !row._validEmail || row._duplicateEmail
                                  ? "bg-rose-500/10 text-rose-300"
                                  : "text-[#F5F1E8]"
                              }`}
                            >
                              <span className="truncate">
                                {row.recipientName} ({row.recipientEmail})
                              </span>
                              <span className="font-mono text-[10px]">
                                {!row._validEmail
                                  ? "INVALID"
                                  : row._duplicateEmail
                                  ? "DUPLICATE"
                                  : "READY"}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Multi-Signature Manager (1 to 6 Signatories) */}
            <div className="space-y-2.5 pt-2 border-t border-white/[0.06]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[#A9AAA5] font-medium">
                  Signatory Blocks ({signatures.length}/6)
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setReplacingSigAsset(null);
                      setAssignToSlotIdx(null);
                      setShowSigModal(true);
                    }}
                    className="inline-flex items-center space-x-1 px-2 py-1 rounded-lg bg-[#151A18] border border-white/[0.1] text-[11px] text-[#F5F1E8] hover:border-[#D8B77A]/40"
                  >
                    <PenTool className="w-3 h-3 text-[#D8B77A]" />
                    <span>Upload / Draw Signature</span>
                  </button>
                  {signatures.length < 6 && (
                    <button
                      type="button"
                      onClick={() =>
                        setSignatures((prev) => [
                          ...prev,
                          {
                            name: "",
                            designation: "Co-Organizer",
                            organization: "",
                            imageUrl: "",
                            assetId: null,
                            showLine: true,
                            fontSize: 13,
                            spacing: 6,
                          },
                        ])
                      }
                      className="inline-flex items-center space-x-1 text-[#D8B77A] font-medium"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Signatory</span>
                    </button>
                  )}
                </div>
              </div>

              {signatures.length < 6 && (
                <div className="flex flex-wrap gap-1.5">
                  {SIGNATURE_ROLE_PRESETS.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => {
                        if (signatures.length >= 6) return;
                        setSignatures((prev) => {
                          if (prev.length === 1 && !prev[0].name.trim()) {
                            return [
                              {
                                ...prev[0],
                                designation: preset.designation,
                                organization: preset.organization || prev[0].organization || "",
                              },
                            ];
                          }
                          return [
                            ...prev,
                            {
                              name: "",
                              designation: preset.designation,
                              organization: preset.organization,
                              imageUrl: "",
                              assetId: null,
                              showLine: true,
                              fontSize: 13,
                              spacing: 6,
                            },
                          ];
                        });
                      }}
                      className="px-2 py-0.5 rounded bg-[#090B0B] border border-white/[0.08] text-[10px] text-[#A9AAA5] hover:border-[#D8B77A]/40 hover:text-[#D8B77A]"
                    >
                      + {preset.label}
                    </button>
                  ))}
                </div>
              )}

              {signatures.map((sig, idx) => (
                <div
                  key={idx}
                  className="p-3 rounded-xl bg-[#090B0B] border border-white/[0.06] space-y-2"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input
                      type="text"
                      value={sig.name}
                      onChange={(e) =>
                        setSignatures((prev) =>
                          prev.map((s, i) => (i === idx ? { ...s, name: e.target.value } : s))
                        )
                      }
                      placeholder={`Signatory ${idx + 1} Name`}
                      className="px-2.5 py-1.5 rounded-lg bg-[#111615] border border-white/[0.08] text-[#F5F1E8]"
                    />
                    <input
                      type="text"
                      value={sig.designation}
                      onChange={(e) =>
                        setSignatures((prev) =>
                          prev.map((s, i) =>
                            i === idx ? { ...s, designation: e.target.value } : s
                          )
                        )
                      }
                      placeholder="Designation"
                      className="px-2.5 py-1.5 rounded-lg bg-[#111615] border border-white/[0.08] text-[#F5F1E8]"
                    />
                    <input
                      type="text"
                      value={sig.organization || ""}
                      onChange={(e) =>
                        setSignatures((prev) =>
                          prev.map((s, i) =>
                            i === idx ? { ...s, organization: e.target.value } : s
                          )
                        )
                      }
                      placeholder="Organization (opt.)"
                      className="px-2.5 py-1.5 rounded-lg bg-[#111615] border border-white/[0.08] text-[#F5F1E8]"
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={sig.assetId || sig.imageUrl || ""}
                      onChange={(e) => {
                        const val = e.target.value;
                        const matched = signatureAssets.find(
                          (a) => a.id === val || a.url === val
                        );
                        setSignatures((prev) =>
                          prev.map((s, i) =>
                            i === idx
                              ? {
                                  ...s,
                                  assetId: matched?.id || null,
                                  imageUrl: matched?.url || val || "",
                                  name: s.name?.trim()
                                    ? s.name
                                    : matched?.signatoryName || s.name,
                                  designation:
                                    s.designation && s.designation !== "Program Organizer"
                                      ? s.designation
                                      : matched?.signatoryDesignation || s.designation,
                                  organization:
                                    s.organization || matched?.signatoryOrg || "",
                                }
                              : s
                          )
                        );
                      }}
                      className="flex-1 min-w-[180px] px-2.5 py-1.5 rounded-lg bg-[#111615] border border-white/[0.08] text-[11px]"
                    >
                      <option value="">No graphical signature image (text only)</option>
                      {signatureAssets
                        .filter((a) => a.isActive !== false)
                        .map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.name}
                            {a.signatoryName ? ` — ${a.signatoryName}` : ""} (v{a.version || 1})
                          </option>
                        ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => {
                        setReplacingSigAsset(null);
                        setAssignToSlotIdx(idx);
                        setShowSigModal(true);
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-[#151A18] border border-[#D8B77A]/30 text-[11px] text-[#D8B77A] hover:bg-[#D8B77A]/10"
                      title="Upload or draw signature for this slot"
                    >
                      + New / Draw
                    </button>
                    {signatures.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setSignatures((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="p-1.5 rounded bg-rose-500/10 text-rose-400"
                        title="Remove signatory"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-3 pt-1 text-[10px] text-[#A9AAA5]">
                    <label className="inline-flex items-center gap-1.5">
                      <input
                        type="checkbox"
                        checked={sig.showLine !== false}
                        onChange={(e) =>
                          setSignatures((prev) =>
                            prev.map((s, i) =>
                              i === idx ? { ...s, showLine: e.target.checked } : s
                            )
                          )
                        }
                      />
                      <span>Signature Line</span>
                    </label>
                    <label className="inline-flex items-center gap-1">
                      <span>Font</span>
                      <input
                        type="number"
                        min={9}
                        max={22}
                        value={sig.fontSize || 13}
                        onChange={(e) =>
                          setSignatures((prev) =>
                            prev.map((s, i) =>
                              i === idx
                                ? { ...s, fontSize: Number(e.target.value) || 13 }
                                : s
                            )
                          )
                        }
                        className="w-12 px-1.5 py-0.5 rounded bg-[#111615] border border-white/[0.08]"
                      />
                    </label>
                    <label className="inline-flex items-center gap-1">
                      <span>Gap</span>
                      <input
                        type="number"
                        min={2}
                        max={24}
                        value={sig.spacing ?? 6}
                        onChange={(e) =>
                          setSignatures((prev) =>
                            prev.map((s, i) =>
                              i === idx
                                ? { ...s, spacing: Number(e.target.value) || 6 }
                                : s
                            )
                          )
                        }
                        className="w-12 px-1.5 py-0.5 rounded bg-[#111615] border border-white/[0.08]"
                      />
                    </label>
                    <label className="inline-flex items-center gap-1">
                      <span>Ink</span>
                      <input
                        type="color"
                        value={sig.color || "#0F172A"}
                        onChange={(e) =>
                          setSignatures((prev) =>
                            prev.map((s, i) =>
                              i === idx ? { ...s, color: e.target.value } : s
                            )
                          )
                        }
                        className="w-6 h-5 rounded bg-transparent border border-white/[0.08]"
                      />
                    </label>
                  </div>
                </div>
              ))}
            </div>

            {nameDuplicateWarning && (
              <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-start space-x-2 text-amber-300 text-[11px]">
                <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                <span>
                  Review notice: Recipient name &ldquo;{recipientName}&rdquo; matches Signatory name &ldquo;{primarySig.name}&rdquo;. Verify this is intentional before issuing.
                </span>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-6 text-xs text-[#A9AAA5]">
              <label className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  checked={publicVisibility}
                  onChange={(e) => setPublicVisibility(e.target.checked)}
                />
                <span>Public verification enabled</span>
              </label>
              <label className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  checked={sendEmail}
                  onChange={(e) => setSendEmail(e.target.checked)}
                />
                <span>Send automated email notification</span>
              </label>
            </div>

            {batchProgress && (
              <div className="p-3 rounded-xl bg-[#090B0B] border border-[#D8B77A]/30 space-y-2">
                <div className="flex items-center justify-between text-[11px] font-mono text-[#D8B77A]">
                  <span>
                    Durable Batch Progress: {batchProgress.processed} / {batchProgress.total}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleBatchAction(batchProgress.batchId, "cancel")}
                    className="inline-flex items-center space-x-1 text-rose-400"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    <span>Cancel</span>
                  </button>
                </div>
                <div className="w-full h-1.5 rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full bg-[#D8B77A] transition-all"
                    style={{
                      width: `${Math.min(
                        100,
                        Math.round((batchProgress.processed / Math.max(1, batchProgress.total)) * 100)
                      )}%`,
                    }}
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center space-x-2 py-2.5 rounded-xl bg-[#D8B77A] text-[#090B0B] font-semibold hover:bg-[#E7D5B2] disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
              <span>
                {submitting
                  ? "Generating PDF & Issuing..."
                  : tab === "single"
                  ? "Issue Verified Certificate"
                  : "Start Durable Bulk Issuance"}
              </span>
            </button>
          </form>

          {/* Live Preview Panel */}
          <div className="xl:col-span-6 rounded-2xl bg-[#111615] border border-white/[0.08] p-5 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-mono uppercase text-[#D8B77A] font-semibold">
                Unified Issuance Preview
              </span>
              <span className="text-[#7E807B] font-mono">Matches Downloaded PDF 1:1</span>
            </div>
            <CertificatePreviewCanvas
              layout={previewLayout}
              width={selectedTemplateObj?.width || 1123}
              height={selectedTemplateObj?.height || 794}
              backgroundAsset={selectedTemplateObj?.backgroundAsset}
              values={previewValues}
            />
          </div>
        </div>
      )}

      {/* TAB: SIGNATURE LIBRARY */}
      {tab === "signatures" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#111615] border border-white/[0.08] p-5">
            <div>
              <h2 className="text-base font-bold text-[#F5F1E8]">
                Authorized Signature Library
              </h2>
              <p className="text-xs text-[#A9AAA5] mt-0.5">
                Upload PNG/JPG/WebP/SVG signatures with automatic background removal, or draw directly with mouse, touch, or stylus.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setReplacingSigAsset(null);
                setAssignToSlotIdx(null);
                setShowSigModal(true);
              }}
              className="inline-flex items-center space-x-2 px-4 py-2 rounded-xl bg-[#D8B77A] text-[#090B0B] text-xs font-semibold hover:bg-[#E7D5B2]"
            >
              <PenTool className="w-3.5 h-3.5" />
              <span>Upload / Draw Signature</span>
            </button>
          </div>

          {signatureAssets.length === 0 ? (
            <div className="rounded-2xl bg-[#111615] border border-white/[0.08] p-12 text-center text-xs text-[#7E807B]">
              No saved signatures yet. Upload or draw your first authorized signature to reuse across templates and issued certificates.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
              {signatureAssets.map((asset) => (
                <div
                  key={asset.id}
                  className={`rounded-2xl bg-[#111615] border p-4 space-y-3 ${
                    asset.isActive === false
                      ? "border-rose-500/30 opacity-75"
                      : "border-white/[0.08]"
                  }`}
                >
                  <div
                    className="h-24 rounded-xl border border-white/[0.08] flex items-center justify-center p-2 overflow-hidden"
                    style={{
                      backgroundImage:
                        "linear-gradient(45deg, #f3f4f6 25%, transparent 25%), linear-gradient(-45deg, #f3f4f6 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #f3f4f6 75%), linear-gradient(-45deg, transparent 75%, #f3f4f6 75%)",
                      backgroundSize: "14px 14px",
                      backgroundPosition: "0 0, 0 7px, 7px -7px, -7px 0px",
                      backgroundColor: "#ffffff",
                    }}
                  >
                    <img
                      src={asset.url}
                      alt={asset.name}
                      className="max-h-full max-w-full object-contain"
                    />
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#F5F1E8] truncate">
                        {asset.name}
                      </span>
                      <div className="flex items-center gap-1.5 flex-shrink-0 font-mono text-[10px]">
                        <span className="px-1.5 py-0.5 rounded bg-white/[0.06] text-[#D8B77A]">
                          v{asset.version || 1}
                        </span>
                        <span
                          className={`px-1.5 py-0.5 rounded ${
                            asset.isActive === false
                              ? "bg-rose-500/15 text-rose-400"
                              : "bg-[#8FA58E]/15 text-[#8FA58E]"
                          }`}
                        >
                          {asset.isActive === false ? "REVOKED" : "ACTIVE"}
                        </span>
                      </div>
                    </div>
                    <div className="text-[#A9AAA5]">
                      {asset.signatoryName || "Signatory not set"}
                      {asset.signatoryDesignation ? ` • ${asset.signatoryDesignation}` : ""}
                      {asset.signatoryOrg ? ` (${asset.signatoryOrg})` : ""}
                    </div>
                    <div className="flex items-center justify-between text-[10.5px] font-mono text-[#7E807B] pt-1">
                      <span>{asset.visibility}</span>
                      <span>
                        {asset.uploader?.name ? `By ${asset.uploader.name} • ` : ""}
                        {formatDate(asset.createdAt)}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-white/[0.06]">
                    <button
                      type="button"
                      onClick={() => {
                        setReplacingSigAsset(asset);
                        setAssignToSlotIdx(null);
                        setShowSigModal(true);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#090B0B] border border-white/[0.08] text-[#F5F1E8] hover:border-[#D8B77A]/40"
                    >
                      <RefreshCw className="w-3 h-3 text-[#D8B77A]" />
                      <span>Replace</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleSignatureActive(asset)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border ${
                        asset.isActive === false
                          ? "bg-[#8FA58E]/15 border-[#8FA58E]/30 text-[#8FA58E]"
                          : "bg-amber-500/10 border-amber-500/30 text-amber-300"
                      }`}
                    >
                      <ShieldCheck className="w-3 h-3" />
                      <span>{asset.isActive === false ? "Activate" : "Revoke Future Use"}</span>
                    </button>
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => openPermissionsModal(asset)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#090B0B] border border-white/[0.08] text-[#D8B77A]"
                      >
                        <Users className="w-3 h-3" />
                        <span>Permissions</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleDeleteSignature(asset)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-500/10 text-rose-400 ml-auto"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Delete</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB: CORRECTION REQUESTS */}
      {tab === "corrections" && (
        <div className="space-y-3">
          {corrections.length === 0 ? (
            <div className="rounded-2xl bg-[#111615] border border-white/[0.08] p-10 text-center text-xs text-[#7E807B]">
              No pending student correction requests.
            </div>
          ) : (
            corrections.map((req) => (
              <div
                key={req.id}
                className="rounded-2xl bg-[#111615] border border-white/[0.08] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs"
              >
                <div className="space-y-1">
                  <div className="font-mono text-[#D8B77A] font-semibold">
                    {req.certificate.credentialId} • {req.certificate.eventName}
                  </div>
                  <div className="text-[#F5F1E8] font-medium">
                    Requested by {req.requester.name}: {req.requestedChanges}
                  </div>
                  <div className="text-[#A9AAA5]">Reason: {req.reason}</div>
                </div>
                <span className="px-2.5 py-1 rounded bg-white/[0.06] font-mono text-[11px]">
                  {req.status}
                </span>
              </div>
            ))
          )}
        </div>
      )}

      {/* Audit Modal */}
      {auditModalCert && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
          onClick={() => setAuditModalCert(null)}
        >
          <div
            className="max-w-lg w-full rounded-2xl bg-[#111615] border border-white/[0.12] p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#F5F1E8]">
                Audit History — {auditModalCert.credentialId}
              </h3>
              <button
                type="button"
                onClick={() => setAuditModalCert(null)}
                className="text-xs text-[#A9AAA5]"
              >
                Close
              </button>
            </div>
            <div className="space-y-2 max-h-80 overflow-y-auto text-xs">
              {(auditModalCert.auditLogs || []).map((log: any) => (
                <div key={log.id} className="p-3 rounded-xl bg-[#090B0B] border border-white/[0.06]">
                  <div className="flex items-center justify-between font-mono text-[11px]">
                    <span className="text-[#D8B77A] font-semibold">{log.action}</span>
                    <span className="text-[#7E807B]">{formatDate(log.createdAt)}</span>
                  </div>
                  <div className="text-[#A9AAA5] mt-1">
                    By {log.performer?.name || "System"} • {log.reason || "No notes"}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
      {/* Signature Upload & Draw Studio Modal */}
      <SignatureStudioModal
        open={showSigModal}
        isAdmin={isAdmin}
        replacingAsset={replacingSigAsset}
        onClose={() => {
          setShowSigModal(false);
          setReplacingSigAsset(null);
          setAssignToSlotIdx(null);
        }}
        onSaved={async (saved) => {
          await loadAll();
          if (assignToSlotIdx !== null) {
            setSignatures((prev) =>
              prev.map((s, idx) =>
                idx === assignToSlotIdx
                  ? {
                      ...s,
                      assetId: saved.id,
                      imageUrl: saved.url,
                      name: s.name?.trim() ? s.name : saved.signatoryName || s.name,
                      designation:
                        s.designation && s.designation !== "Program Organizer"
                          ? s.designation
                          : saved.signatoryDesignation || s.designation,
                      organization: s.organization || saved.signatoryOrg || "",
                    }
                  : s
              )
            );
          }
          notify(
            replacingSigAsset
              ? `Updated signature "${saved.name}" (v${saved.version}).`
              : `Saved authorized signature "${saved.name}" to library.`
          );
          setReplacingSigAsset(null);
          setAssignToSlotIdx(null);
        }}
      />

      {/* Admin Organizer Permissions Modal */}
      {permModalAsset && isAdmin && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
          onClick={() => setPermModalAsset(null)}
        >
          <div
            className="max-w-lg w-full rounded-2xl bg-[#111615] border border-white/[0.12] p-6 space-y-4 text-xs"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-[#F5F1E8]">
                  Organizer Authorization — {permModalAsset.name}
                </h3>
                <p className="text-[#A9AAA5] mt-0.5">
                  Grant specific verified organizers access to use this signature across their event certificates.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPermModalAsset(null)}
                className="text-[#A9AAA5]"
              >
                Close
              </button>
            </div>

            <div className="max-h-64 overflow-y-auto space-y-1.5 rounded-xl bg-[#090B0B] border border-white/[0.06] p-3">
              {organizersList.length === 0 ? (
                <div className="text-center py-4 text-[#7E807B]">
                  No organizer accounts found.
                </div>
              ) : (
                organizersList.map((org) => {
                  const checked = selectedOrganizerIds.includes(org.id);
                  return (
                    <label
                      key={org.id}
                      className="flex items-center justify-between p-2 rounded-lg hover:bg-white/[0.03] cursor-pointer"
                    >
                      <span className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            setSelectedOrganizerIds((prev) =>
                              e.target.checked
                                ? [...prev, org.id]
                                : prev.filter((id) => id !== org.id)
                            );
                          }}
                        />
                        <span>
                          <span className="text-[#F5F1E8] font-medium">{org.name}</span>
                          <span className="text-[#7E807B] block text-[10px]">
                            {org.organizationName || org.email}
                          </span>
                        </span>
                      </span>
                      {org.isVerifiedOrganizer && (
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#8FA58E]" />
                      )}
                    </label>
                  );
                })
              )}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={savingPerms}
                onClick={() => saveOrganizerPermissions("ADMIN_ONLY")}
                className="px-3 py-1.5 rounded-lg bg-[#090B0B] border border-white/[0.08] text-[#A9AAA5]"
              >
                Restrict to Admin Only
              </button>
              <button
                type="button"
                disabled={savingPerms}
                onClick={() => saveOrganizerPermissions("AUTHORIZED_ORGANIZERS")}
                className="px-4 py-1.5 rounded-lg bg-[#D8B77A] text-[#090B0B] font-semibold"
              >
                {savingPerms
                  ? "Saving..."
                  : `Grant to ${selectedOrganizerIds.length} Organizer(s)`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
