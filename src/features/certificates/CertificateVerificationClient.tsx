"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import QRCode from "qrcode";
import {
  ShieldCheck,
  Search,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Download,
  Share2,
  Check,
  ArrowRight,
  Lock,
  ExternalLink,
  RefreshCw,
} from "lucide-react";
import CertificatePreviewCanvas from "@/components/certificates/CertificatePreviewCanvas";
import {
  BUILT_IN_TEMPLATES,
  buildCategoryBodyStatement,
  CertificateLayoutConfig,
  formatIssuerHeader,
  formatTeamAndCollegeMetadata,
} from "@/lib/certificates/constants";
import { formatDate, formatDateTimeIst } from "@/lib/utils";
import { trackEvent } from "@/lib/analytics";
import { exportCertificateLayoutToPngBlob } from "@/lib/certificates/png-export";

interface VerificationResult {
  valid: boolean;
  status: string;
  verifiedAt?: string;
  error?: string;
  certificate?: {
    credentialId: string;
    recipientName: string;
    certificateTitle: string;
    category?: string | null;
    eventName: string;
    organizationName: string;
    achievement?: string | null;
    rank?: string | null;
    teamName?: string | null;
    collegeName?: string | null;
    participantRole?: string | null;
    issueDate: string;
    expiresAt?: string | null;
    verificationStatus: string;
    revokedReason?: string | null;
    supersededByCredentialId?: string | null;
    publicVisibility: boolean;
    documentHash?: string | null;
    issuer: string;
    verificationUrl: string;
    downloadUrl?: string | null;
    template?: {
      layoutConfiguration: string;
      width: number;
      height: number;
      backgroundAsset?: string | null;
    } | null;
    customFields?: string | null;
  };
}

export default function CertificateVerificationClient({
  initialCode = "",
  initialResult = null,
}: {
  initialCode?: string;
  initialResult?: VerificationResult | null;
}) {
  const router = useRouter();
  const [codeInput, setCodeInput] = useState(initialCode);
  const [result, setResult] = useState<VerificationResult | null>(initialResult);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [qrUrl, setQrUrl] = useState("");
  const [validationError, setValidationError] = useState("");

  useEffect(() => {
    if (result?.certificate?.verificationUrl) {
      QRCode.toDataURL(result.certificate.verificationUrl, {
        width: 180,
        margin: 2,
        errorCorrectionLevel: "M",
      })
        .then(setQrUrl)
        .catch(() => {});
      trackEvent("cert_verify", {
        credential_id: result.certificate.credentialId,
        status: result.status,
      });
    } else {
      setQrUrl("");
    }
  }, [result]);

  const runVerify = async (rawCode: string) => {
    const cleaned = rawCode.trim().toUpperCase();
    if (!cleaned) {
      setValidationError("Please enter a Credential ID.");
      return;
    }
    if (!/^[A-Z0-9_-]{4,80}$/.test(cleaned)) {
      setValidationError("Credential ID should contain only letters, numbers, hyphens, or underscores.");
      return;
    }
    setValidationError("");
    setLoading(true);
    try {
      const res = await fetch(`/api/certificates/${encodeURIComponent(cleaned)}`);
      const data = await res.json();
      setResult(data);
      router.replace(`/certificates/verify/${encodeURIComponent(cleaned)}`);
    } catch {
      setResult({
        valid: false,
        status: "ERROR",
        error: "Unable to reach the verification registry. Please check your connection and retry.",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    await runVerify(codeInput);
  };

  const handleCopyShare = async () => {
    const url = result?.certificate?.verificationUrl || window.location.href;
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const cert = result?.certificate;
  let parsedLayout: CertificateLayoutConfig = BUILT_IN_TEMPLATES[0].layout;
  if (cert?.template?.layoutConfiguration) {
    try {
      parsedLayout = JSON.parse(cert.template.layoutConfiguration);
    } catch {}
  }

  let customFields: Record<string, string> = {};
  if (cert?.customFields) {
    try {
      customFields = JSON.parse(cert.customFields);
    } catch {}
  }

  const previewValues = cert
    ? {
        recipient_name: cert.recipientName,
        event_name: cert.eventName,
        certificate_title: cert.certificateTitle,
        body_statement: buildCategoryBodyStatement({
          category: cert.category || cert.certificateTitle,
          recipientName: cert.recipientName,
          eventName: cert.eventName,
          achievement: cert.achievement,
          rank: cert.rank,
          customMessage: customFields.custom_message,
        }),
        achievement: cert.achievement || "verified participation and contribution",
        team_name: cert.teamName
          ? /^team\s+/i.test(cert.teamName)
            ? cert.teamName
            : `Team ${cert.teamName}`
          : "",
        rank: cert.rank || "",
        college_name: cert.collegeName || "",
        metadata_line: formatTeamAndCollegeMetadata({
          rank: cert.rank,
          teamName: cert.teamName,
          collegeName: cert.collegeName,
          participantRole: cert.participantRole,
        }),
        organization_name: cert.organizationName,
        organization_logo: customFields.organization_logo || "",
        organizer_name: cert.organizationName,
        issuer_header: formatIssuerHeader(cert.organizationName),
        event_date: customFields.event_date || formatDate(cert.issueDate),
        issue_date: formatDate(cert.issueDate),
        credential_id: cert.credentialId,
        verification_url: cert.verificationUrl,
        signatory_name: customFields.signatory_name || cert.organizationName,
        signatory_designation: customFields.signatory_designation || "Authorized Signatory",
        signature_1_image: customFields.signature_1_image || "",
        custom_message: customFields.custom_message || "",
      }
    : null;

  const statusBadge = (() => {
    const st = result?.status || cert?.verificationStatus;
    if (st === "VALID") {
      return {
        label: "Valid and Verified",
        classes: "bg-[#8FA58E]/15 border-[#8FA58E]/35 text-[#8FA58E]",
        icon: CheckCircle2,
      };
    }
    if (st === "REVOKED") {
      return {
        label: "Revoked",
        classes: "bg-rose-500/15 border-rose-500/35 text-rose-400",
        icon: XCircle,
      };
    }
    if (st === "EXPIRED") {
      return {
        label: "Expired",
        classes: "bg-amber-500/15 border-amber-500/35 text-amber-300",
        icon: AlertTriangle,
      };
    }
    if (st === "SUPERSEDED") {
      return {
        label: "Superseded by Newer Version",
        classes: "bg-amber-500/15 border-amber-500/35 text-amber-300",
        icon: AlertTriangle,
      };
    }
    if (st === "ERROR" || st === "RATE_LIMITED" || st === "UNVERIFIED_LEGACY") {
      return {
        label: st === "UNVERIFIED_LEGACY" ? "Unverified Legacy Record" : "Verification Service Notice",
        classes: "bg-amber-500/15 border-amber-500/35 text-amber-300",
        icon: AlertTriangle,
      };
    }
    return {
      label: "Invalid or Not Found",
      classes: "bg-rose-500/15 border-rose-500/35 text-rose-400",
      icon: XCircle,
    };
  })();

  const StatusIcon = statusBadge.icon;

  const linkedInUrl =
    cert && result?.valid
      ? (() => {
          const d = new Date(cert.issueDate);
          const u = new URL("https://www.linkedin.com/profile/add");
          u.searchParams.set("startTask", "CERTIFICATION_NAME");
          u.searchParams.set("name", `${cert.certificateTitle} — ${cert.eventName}`);
          u.searchParams.set("organizationName", cert.organizationName);
          u.searchParams.set("issueYear", String(d.getFullYear()));
          u.searchParams.set("issueMonth", String(d.getMonth() + 1));
          u.searchParams.set("certId", cert.credentialId);
          u.searchParams.set("certUrl", cert.verificationUrl);
          return u.toString();
        })()
      : null;

  return (
    <div className="min-h-screen py-12 px-4 sm:px-6 lg:px-8 max-w-5xl mx-auto space-y-8">
      {/* Lookup Header */}
      <div className="rounded-[20px] bg-[#111615] border border-white/[0.08] p-6 sm:p-8 space-y-5">
        <div className="space-y-2">
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-[6px] bg-[#8FA58E]/10 border border-[#8FA58E]/25 text-[#8FA58E] text-[11px] font-mono uppercase tracking-wider font-semibold">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>NIMBLUX CREDENTIAL VERIFICATION PORTAL</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#F5F1E8] tracking-tight">
            Verify an Official NIMBLUX Credential
          </h1>
          <p className="text-xs sm:text-sm text-[#A9AAA5]">
            Enter a credential ID (such as NMX-2026-XXXXXXXXXXXX) or open a certificate QR verification link.
          </p>
        </div>

        <form onSubmit={handleLookup} className="space-y-2">
          <label htmlFor="credential-id-input" className="block text-[11px] font-mono uppercase tracking-wider text-[#A9AAA5]">
            Credential ID
          </label>
          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="flex-1 flex items-center space-x-2.5 px-4 py-2.5 rounded-xl bg-[#090B0B] border border-white/[0.08] focus-within:border-[#D8B77A]/70 focus-within:ring-2 focus-within:ring-[#D8B77A]/40">
              <Search className="w-4 h-4 text-[#D8B77A]" aria-hidden="true" />
              <input
                id="credential-id-input"
                type="text"
                value={codeInput}
                onChange={(e) => setCodeInput(e.target.value)}
                placeholder="Enter Credential ID (e.g. NMX-2026-...)"
                aria-label="Credential ID"
                className="w-full bg-transparent text-xs sm:text-sm text-[#F5F1E8] font-mono uppercase focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center justify-center space-x-2 px-6 py-2.5 rounded-xl bg-[#D8B77A] text-[#090B0B] text-xs font-semibold hover:bg-[#E7D5B2] disabled:opacity-60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D8B77A]"
            >
              <span>{loading ? "Verifying..." : "Verify"}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          {validationError && (
            <p className="text-xs text-rose-400">{validationError}</p>
          )}
        </form>
      </div>

      {/* Verification Output */}
      {result && (
        <div className="space-y-6">
          <div className={`p-4 rounded-2xl border flex flex-wrap items-center justify-between gap-3 ${statusBadge.classes}`}>
            <div className="flex items-center space-x-3">
              <StatusIcon className="w-5 h-5 flex-shrink-0" />
              <div>
                <div className="font-bold text-sm">{statusBadge.label}</div>
                {cert?.revokedReason && (
                  <div className="text-xs opacity-90 mt-0.5">{cert.revokedReason}</div>
                )}
                {result.error && !cert && (
                  <div className="text-xs opacity-90 mt-0.5">{result.error}</div>
                )}
                {result.verifiedAt && (
                  <div className="text-[10.5px] font-mono opacity-80 mt-0.5">
                    Checked {formatDateTimeIst(result.verifiedAt)}
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2">
              {result.status === "ERROR" && codeInput && (
                <button
                  type="button"
                  onClick={() => runVerify(codeInput)}
                  className="inline-flex items-center space-x-1 px-3 py-1.5 rounded-lg bg-[#090B0B] text-[#F5F1E8] text-xs font-semibold"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Retry</span>
                </button>
              )}
              {cert?.supersededByCredentialId && (
                <Link
                  href={`/certificates/verify/${cert.supersededByCredentialId}`}
                  className="px-3 py-1.5 rounded-lg bg-[#090B0B] text-[#D8B77A] text-xs font-mono font-semibold"
                >
                  View Latest Version ({cert.supersededByCredentialId}) →
                </Link>
              )}
            </div>
          </div>

          {cert && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Metadata Panel */}
              <div className="lg:col-span-5 rounded-2xl bg-[#111615] border border-white/[0.08] p-6 space-y-4 text-xs">
                <div className="space-y-1 pb-3 border-b border-white/[0.06]">
                  <span className="text-[10.5px] font-mono uppercase text-[#7E807B]">
                    Credential ID
                  </span>
                  <div className="font-mono text-base font-bold text-[#D8B77A]">
                    {cert.credentialId}
                  </div>
                </div>

                <div className="space-y-3">
                  <div>
                    <span className="text-[#7E807B] block">Recipient</span>
                    <span className="text-sm font-semibold text-[#F5F1E8]">
                      {cert.recipientName}
                    </span>
                  </div>
                  <div>
                    <span className="text-[#7E807B] block">Certificate Title</span>
                    <span className="text-sm font-semibold text-[#F5F1E8]">
                      {cert.certificateTitle}
                    </span>
                  </div>
                  <div>
                    <span className="text-[#7E807B] block">Event / Program</span>
                    <span className="text-[#F5F1E8]">{cert.eventName}</span>
                  </div>
                  <div>
                    <span className="text-[#7E807B] block">Issuing Organization</span>
                    <span className="text-[#F5F1E8]">{cert.organizationName}</span>
                  </div>
                  {cert.publicVisibility && cert.teamName && (
                    <div>
                      <span className="text-[#7E807B] block">Team</span>
                      <span className="text-[#F5F1E8]">{cert.teamName}</span>
                    </div>
                  )}
                  {cert.publicVisibility && cert.collegeName && (
                    <div>
                      <span className="text-[#7E807B] block">Institution</span>
                      <span className="text-[#F5F1E8]">{cert.collegeName}</span>
                    </div>
                  )}
                  {cert.publicVisibility && cert.achievement && (
                    <div>
                      <span className="text-[#7E807B] block">Achievement / Distinction</span>
                      <span className="text-[#D8B77A] font-medium">
                        {cert.rank ? `${cert.rank} — ` : ""}
                        {cert.achievement}
                      </span>
                    </div>
                  )}
                  <div className="grid grid-cols-2 gap-3 pt-2 border-t border-white/[0.06]">
                    <div>
                      <span className="text-[#7E807B] block">Issued On</span>
                      <span className="font-mono text-[#F5F1E8]">{formatDate(cert.issueDate)}</span>
                    </div>
                    {cert.expiresAt && (
                      <div>
                        <span className="text-[#7E807B] block">Expires On</span>
                        <span className="font-mono text-[#F5F1E8]">{formatDate(cert.expiresAt)}</span>
                      </div>
                    )}
                  </div>
                  {cert.documentHash && (
                    <div className="pt-2 border-t border-white/[0.06]">
                      <span className="text-[10.5px] text-[#7E807B] block">PDF SHA-256 Integrity</span>
                      <span className="font-mono text-[10px] text-[#A9AAA5] break-all">
                        {cert.documentHash.slice(0, 24)}...
                      </span>
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-white/[0.06] flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handleCopyShare}
                    className="flex-1 inline-flex items-center justify-center space-x-1.5 px-3 py-2 rounded-xl bg-[#090B0B] border border-white/[0.08] text-[#F5F1E8]"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-[#8FA58E]" /> : <Share2 className="w-3.5 h-3.5 text-[#D8B77A]" />}
                    <span>{copied ? "Copied URL" : "Share Link"}</span>
                  </button>
                  {cert.downloadUrl && (
                    <>
                      <a
                        href={cert.downloadUrl}
                        onClick={() =>
                          trackEvent("cert_download", { credential_id: cert.credentialId })
                        }
                        className="flex-1 inline-flex items-center justify-center space-x-1.5 px-3 py-2 rounded-xl bg-[#D8B77A] text-[#090B0B] font-semibold"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Download PDF</span>
                      </a>
                      {cert.publicVisibility && previewValues && (
                        <button
                          type="button"
                          onClick={async () => {
                            const blob = await exportCertificateLayoutToPngBlob({
                              layout: parsedLayout,
                              width: cert.template?.width || 1123,
                              height: cert.template?.height || 794,
                              backgroundAsset: cert.template?.backgroundAsset,
                              values: previewValues,
                              scale: 2,
                            });
                            if (!blob) return;
                            const url = URL.createObjectURL(blob);
                            const a = document.createElement("a");
                            a.href = url;
                            a.download = `${cert.credentialId}-${cert.recipientName.replace(/[^a-zA-Z0-9_-]/g, "_")}.png`;
                            a.click();
                            setTimeout(() => URL.revokeObjectURL(url), 1500);
                          }}
                          className="inline-flex items-center justify-center space-x-1.5 px-3 py-2 rounded-xl bg-[#090B0B] border border-white/[0.1] text-[#F5F1E8]"
                        >
                          <Download className="w-3.5 h-3.5 text-[#8FA58E]" />
                          <span>PNG</span>
                        </button>
                      )}
                    </>
                  )}
                </div>

                {linkedInUrl && (
                  <a
                    href={linkedInUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full inline-flex items-center justify-center space-x-2 px-3 py-2 rounded-xl bg-[#0A66C2]/15 border border-[#0A66C2]/40 text-[#93C5FD] hover:bg-[#0A66C2]/25 font-medium"
                  >
                    <span>Add Credential to LinkedIn</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}

                {qrUrl && (
                  <div className="pt-3 border-t border-white/[0.06] flex items-center space-x-3">
                    <img src={qrUrl} alt="Verification QR" className="w-16 h-16 rounded bg-white p-1" />
                    <div className="text-[11px] text-[#7E807B]">
                      Official NIMBLUX verification QR code. Scan to confirm authenticity on nimblux.xyz.
                    </div>
                  </div>
                )}
              </div>

              {/* Certificate Visual Preview */}
              <div className="lg:col-span-7">
                {cert.publicVisibility && previewValues ? (
                  <div className="rounded-2xl bg-[#111615] border border-white/[0.08] p-4 space-y-2">
                    <CertificatePreviewCanvas
                      layout={parsedLayout}
                      width={cert.template?.width || 1123}
                      height={cert.template?.height || 794}
                      backgroundAsset={cert.template?.backgroundAsset}
                      values={previewValues}
                    />
                    <div className="text-[11px] font-mono text-[#7E807B] text-center">
                      Unified Snapshot Preview • Matches Downloaded PDF Output
                    </div>
                  </div>
                ) : (
                  <div className="rounded-2xl bg-[#111615] border border-white/[0.08] p-12 text-center space-y-2">
                    <Lock className="w-8 h-8 text-[#7E807B] mx-auto" />
                    <div className="text-sm font-semibold text-[#F5F1E8]">
                      Private Credential Preview
                    </div>
                    <p className="text-xs text-[#A9AAA5] max-w-sm mx-auto">
                      The recipient or issuer set this credential to private visibility. Only verification status and minimum authorized details are shown.
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
