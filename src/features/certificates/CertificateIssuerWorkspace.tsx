"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import Papa from "papaparse";
import {
  Award,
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
} from "lucide-react";
import {
  BUILT_IN_TEMPLATES,
  CERTIFICATE_CATEGORIES,
  CertificateLayoutConfig,
} from "@/lib/certificates/constants";
import CertificatePreviewCanvas from "@/components/certificates/CertificatePreviewCanvas";
import { formatDate } from "@/lib/utils";

interface CertificateIssuerWorkspaceProps {
  isAdmin: boolean;
  defaultTab?: "single" | "bulk" | "issued" | "corrections";
  basePath: "/admin/certificates" | "/organizer/certificates";
}

export default function CertificateIssuerWorkspace({
  isAdmin,
  defaultTab = "issued",
  basePath,
}: CertificateIssuerWorkspaceProps) {
  const [tab, setTab] = useState<"single" | "bulk" | "issued" | "corrections">(defaultTab);
  const [templates, setTemplates] = useState<any[]>([]);
  const [certificates, setCertificates] = useState<any[]>([]);
  const [batches, setBatches] = useState<any[]>([]);
  const [corrections, setCorrections] = useState<any[]>([]);
  const [hackathons, setHackathons] = useState<any[]>([]);
  const [selectedCertIds, setSelectedCertIds] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState("");

  // Shared issuance fields
  const [templateId, setTemplateId] = useState(BUILT_IN_TEMPLATES[0].id);
  const [category, setCategory] = useState<string>(CERTIFICATE_CATEGORIES[0]);
  const [organizationName, setOrganizationName] = useState("NIMBLUX");
  const [certificateTitle, setCertificateTitle] = useState("Certificate of Participation");
  const [eventName, setEventName] = useState("");
  const [hackathonId, setHackathonId] = useState("");
  const [eventDate, setEventDate] = useState("");
  const [signatoryName, setSignatoryName] = useState("");
  const [signatoryDesignation, setSignatoryDesignation] = useState("Program Organizer");
  const [customMessage, setCustomMessage] = useState("");
  const [publicVisibility, setPublicVisibility] = useState(true);
  const [sendEmail, setSendEmail] = useState(true);

  // Single issue fields
  const [recipientName, setRecipientName] = useState("");
  const [recipientEmail, setRecipientEmail] = useState("");
  const [achievement, setAchievement] = useState("");
  const [rank, setRank] = useState("");
  const [teamName, setTeamName] = useState("");
  const [collegeName, setCollegeName] = useState("");

  // Bulk fields
  const [sourceMode, setSourceMode] = useState("MANUAL");
  const [bulkRows, setBulkRows] = useState<any[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [auditModalCert, setAuditModalCert] = useState<any | null>(null);

  const loadAll = async () => {
    const [tplRes, issuedRes, corrRes, hackRes] = await Promise.all([
      fetch("/api/certificates/templates"),
      fetch(`/api/certificates/issued${searchQuery ? `?q=${encodeURIComponent(searchQuery)}` : ""}`),
      fetch("/api/certificates/corrections"),
      fetch(`/api/hackathons?status=${isAdmin ? "ALL" : "MINE"}`),
    ]);
    if (tplRes.ok) {
      const d = await tplRes.json();
      setTemplates(d.templates || []);
      if (d.templates?.[0] && !templateId) setTemplateId(d.templates[0].id);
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
  };

  useEffect(() => {
    loadAll();
  }, []);

  const notify = (msg: string) => {
    setStatusMsg(msg);
    setErrorMsg("");
    setTimeout(() => setStatusMsg(""), 4000);
  };

  const selectedTemplateObj = templates.find((t) => t.id === templateId);
  let activeLayout: CertificateLayoutConfig = BUILT_IN_TEMPLATES[0].layout;
  if (selectedTemplateObj?.layoutConfiguration) {
    try {
      activeLayout = JSON.parse(selectedTemplateObj.layoutConfiguration);
    } catch {}
  }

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
          certificateTitle,
          eventName,
          achievement: achievement || null,
          rank: rank || null,
          teamName: teamName || null,
          collegeName: collegeName || null,
          eventDate: eventDate || null,
          signatoryName: signatoryName || null,
          signatoryDesignation: signatoryDesignation || null,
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

  const handleCsvUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        const mapped = (results.data as any[])
          .map((row) => ({
            recipientName:
              row.recipientName || row.name || row.Name || row["Recipient Name"] || "",
            recipientEmail:
              row.recipientEmail || row.email || row.Email || row["Recipient Email"] || "",
            achievement: row.achievement || row.Achievement || "",
            rank: row.rank || row.Rank || "",
            teamName: row.teamName || row.team || row.Team || "",
            collegeName: row.collegeName || row.college || row.College || "",
          }))
          .filter((r) => r.recipientName && r.recipientEmail);
        setBulkRows(mapped);
        notify(`Parsed ${mapped.length} valid recipient rows from CSV.`);
      },
    });
    e.target.value = "";
  };

  const handleBulkIssue = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg("");
    try {
      const res = await fetch("/api/certificates/bulk-issue", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          templateId,
          category,
          hackathonId: hackathonId || null,
          organizationName,
          certificateTitle,
          eventName,
          eventDate,
          signatoryName,
          signatoryDesignation,
          customMessage,
          publicVisibility,
          sendEmail,
          sourceMode,
          recipients: bulkRows,
        }),
      });
      const data = await res.json();
      if (!res.ok && !data.batch) {
        setErrorMsg(data.error || "Bulk issuance failed");
        return;
      }
      notify(
        `Batch complete: ${data.batch?.successfulCount || 0} issued, ${data.batch?.failedCount || 0} failed.`
      );
      await loadAll();
    } finally {
      setSubmitting(false);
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

  const previewValues = {
    recipient_name: recipientName || "Recipient Name",
    event_name: eventName || "Event / Hackathon Name",
    certificate_title: certificateTitle || category,
    achievement: achievement || "outstanding participation and contribution",
    team_name: teamName ? `Team ${teamName}` : "",
    rank: rank || "",
    college_name: collegeName || "",
    organization_name: organizationName || "NIMBLUX",
    organizer_name: organizationName || "NIMBLUX",
    event_date: eventDate || "Dec 2026",
    issue_date: new Date().toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    }),
    credential_id: "NMX-2026-PREVIEW00001",
    verification_url: "https://www.nimblux.xyz/certificates/verify/NMX-2026-PREVIEW00001",
    signatory_name: signatoryName || organizationName || "NIMBLUX",
    signatory_designation: signatoryDesignation || "Authorized Signatory",
    custom_message: customMessage || "",
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#F5F1E8]">
            Certificate Management & Issuance Suite
          </h1>
          <p className="text-xs text-[#A9AAA5] mt-1">
            Issue verifiable PDF credentials with QR codes, manage templates, and audit issued records.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`${basePath}/templates`}
            className="inline-flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-[#151A18] border border-white/[0.1] text-xs font-medium text-[#F5F1E8] hover:border-[#D8B77A]/40"
          >
            <LayoutTemplate className="w-3.5 h-3.5 text-[#D8B77A]" />
            <span>Templates & Visual Editor</span>
          </Link>
        </div>
      </div>

      {/* Workspace Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-white/[0.08] pb-3">
        {[
          { key: "issued", label: `Issued Certificates (${certificates.length})` },
          { key: "single", label: "Issue Individual" },
          { key: "bulk", label: "Bulk Issue / Import" },
          { key: "corrections", label: `Correction Requests (${corrections.length})` },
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

      {/* TAB: ISSUED CERTIFICATES */}
      {tab === "issued" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center space-x-2">
              <div className="flex items-center space-x-2 px-3 py-1.5 rounded-xl bg-[#111615] border border-white/[0.08]">
                <Search className="w-3.5 h-3.5 text-[#D8B77A]" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search ID, name, email..."
                  className="bg-transparent text-xs text-[#F5F1E8] focus:outline-none w-52"
                />
              </div>
              <button
                type="button"
                onClick={loadAll}
                className="px-3 py-1.5 rounded-xl bg-[#151A18] border border-white/[0.08] text-xs text-[#F5F1E8]"
              >
                Filter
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
                      No certificates issued yet. Switch to &ldquo;Issue Individual&rdquo; or &ldquo;Bulk Issue&rdquo;.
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

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="space-y-1">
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
                    placeholder="Achievement / Role"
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
                    value={teamName}
                    onChange={(e) => setTeamName(e.target.value)}
                    placeholder="Team (optional)"
                    className="px-3 py-2 rounded-xl bg-[#090B0B] border border-white/[0.08] text-[#F5F1E8]"
                  />
                </div>
                <input
                  type="text"
                  value={collegeName}
                  onChange={(e) => setCollegeName(e.target.value)}
                  placeholder="College / Institution (optional)"
                  className="w-full px-3 py-2 rounded-xl bg-[#090B0B] border border-white/[0.08] text-[#F5F1E8]"
                />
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
                    <option value="MANUAL">Upload CSV Recipient List</option>
                    <option value="HACKATHON_REGISTRATIONS">Import Hackathon Participants</option>
                    <option value="HACKATHON_ATTENDANCE">Import Checked-in Attendees</option>
                    <option value="HACKATHON_SUBMISSIONS">Import Submission Teams</option>
                    <option value="HACKATHON_WINNERS">Import Hackathon Winners</option>
                  </select>
                </label>

                {sourceMode === "MANUAL" && (
                  <div className="p-4 rounded-xl bg-[#090B0B] border border-dashed border-white/[0.15] space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[#A9AAA5]">
                        CSV columns: <code className="text-[#D8B77A]">name, email, achievement, rank, team, college</code>
                      </span>
                      <label className="cursor-pointer inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-[#D8B77A] text-[#090B0B] font-semibold">
                        <Upload className="w-3.5 h-3.5" />
                        <span>Upload CSV</span>
                        <input type="file" accept=".csv" onChange={handleCsvUpload} className="hidden" />
                      </label>
                    </div>
                    {bulkRows.length > 0 && (
                      <div className="text-[#8FA58E] font-mono">
                        Ready to issue: {bulkRows.length} recipients
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-white/[0.06]">
              <input
                type="text"
                value={signatoryName}
                onChange={(e) => setSignatoryName(e.target.value)}
                placeholder="Signatory Name"
                className="px-3 py-2 rounded-xl bg-[#090B0B] border border-white/[0.08] text-[#F5F1E8]"
              />
              <input
                type="text"
                value={signatoryDesignation}
                onChange={(e) => setSignatoryDesignation(e.target.value)}
                placeholder="Signatory Designation"
                className="px-3 py-2 rounded-xl bg-[#090B0B] border border-white/[0.08] text-[#F5F1E8]"
              />
            </div>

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
                  : "Start Bulk Issuance"}
              </span>
            </button>
          </form>

          {/* Live Preview Panel */}
          <div className="xl:col-span-6 rounded-2xl bg-[#111615] border border-white/[0.08] p-5 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-mono uppercase text-[#D8B77A] font-semibold">
                Live Certificate Preview (Before Issuance)
              </span>
              <span className="text-[#7E807B] font-mono">Includes QR + Unique Credential ID</span>
            </div>
            <CertificatePreviewCanvas
              layout={activeLayout}
              width={selectedTemplateObj?.width || 1123}
              height={selectedTemplateObj?.height || 794}
              backgroundAsset={selectedTemplateObj?.backgroundAsset}
              values={previewValues}
            />
          </div>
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
    </div>
  );
}
