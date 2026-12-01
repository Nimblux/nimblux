"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Award,
  ShieldCheck,
  Share2,
  Download,
  ArrowRight,
  Check,
  Edit3,
  ExternalLink,
} from "lucide-react";
import { formatDate } from "@/lib/utils";

export default function MyCertificatesPage() {
  const [loading, setLoading] = useState(true);
  const [certificates, setCertificates] = useState<any[]>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [correctionCert, setCorrectionCert] = useState<any | null>(null);
  const [requestedChanges, setRequestedChanges] = useState("");
  const [reason, setReason] = useState("");
  const [statusMsg, setStatusMsg] = useState("");

  useEffect(() => {
    fetch("/api/users/certificates")
      .then((res) => res.json())
      .then((data) => {
        setCertificates(data.certificates || []);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const handleCopyShare = async (cert: any) => {
    const url = `${window.location.origin}/certificates/verify/${cert.credentialId || cert.certificateCode}`;
    await navigator.clipboard.writeText(url);
    setCopiedId(cert.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleSubmitCorrection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!correctionCert) return;
    const res = await fetch("/api/certificates/corrections", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        certificateId: correctionCert.id,
        requestedChanges,
        reason,
      }),
    });
    if (res.ok) {
      setStatusMsg("Correction request submitted to the issuing organization.");
      setCorrectionCert(null);
      setRequestedChanges("");
      setReason("");
      setTimeout(() => setStatusMsg(""), 4000);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[50vh] flex items-center justify-center">
        <div className="w-8 h-8 rounded-full border-2 border-[#D8B77A] border-t-transparent animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-white/[0.08]">
        <div>
          <h2 className="font-bold text-2xl text-[#F5F1E8]">My Verified Certificates</h2>
          <p className="text-xs text-[#A9AAA5] mt-0.5">
            Official NIMBLUX-verified credentials earned from hackathons, internships, workshops, and events.
          </p>
        </div>
        <div className="text-xs font-mono text-[#D8B77A]">
          {certificates.length} {certificates.length === 1 ? "credential" : "credentials"} earned
        </div>
      </div>

      {statusMsg && (
        <div className="p-3 rounded-xl bg-[#8FA58E]/15 border border-[#8FA58E]/30 text-xs text-[#F5F1E8]">
          {statusMsg}
        </div>
      )}

      {certificates.length === 0 ? (
        <div className="p-12 text-center rounded-2xl bg-[#111615] border border-white/[0.08] space-y-4">
          <div className="w-12 h-12 rounded-full bg-[#D8B77A]/15 text-[#D8B77A] flex items-center justify-center mx-auto">
            <Award className="w-6 h-6" />
          </div>
          <h3 className="font-bold text-xl text-[#F5F1E8]">No Certificates Yet</h3>
          <p className="text-xs text-[#A9AAA5] max-w-sm mx-auto">
            Participate in hackathons, complete workshops, or finish programs on NIMBLUX to earn verifiable credentials.
          </p>
          <Link
            href="/hackathons"
            className="inline-flex items-center space-x-2 px-6 py-2.5 rounded-xl font-semibold text-xs text-[#090B0B] bg-[#D8B77A] hover:bg-[#E7D5B2]"
          >
            <span>Explore Hackathons</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {certificates.map((cert) => {
            const code = cert.credentialId || cert.certificateCode;
            return (
              <div
                key={cert.id}
                className="p-6 rounded-2xl bg-[#111615] border border-white/[0.08] hover:border-[#D8B77A]/35 transition-all flex flex-col justify-between space-y-5 shadow-card"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div
                      className={`inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full border text-[10.5px] font-mono font-bold ${
                        cert.verificationStatus === "REVOKED"
                          ? "bg-rose-500/15 text-rose-400 border-rose-500/30"
                          : "bg-[#8FA58E]/15 text-[#8FA58E] border-[#8FA58E]/30"
                      }`}
                    >
                      <ShieldCheck className="w-3 h-3" />
                      <span>{cert.verificationStatus || "VALID"}</span>
                    </div>
                    <span className="text-[10px] font-mono text-[#7E807B] uppercase">
                      {code}
                    </span>
                  </div>

                  <div className="space-y-1">
                    <div className="text-xs font-medium text-[#A9AAA5]">{cert.organizationName}</div>
                    <h3 className="font-bold text-lg text-[#F5F1E8] leading-snug">
                      {cert.certificateTitle || cert.opportunityTitle}
                    </h3>
                    <div className="text-xs text-[#D8B77A]">{cert.opportunityTitle}</div>
                    {cert.prizeTitle && (
                      <div className="text-xs text-[#8FA58E]">{cert.prizeTitle}</div>
                    )}
                    <div className="text-[11px] text-[#7E807B] font-mono pt-1">
                      Issued {formatDate(cert.issueDate)}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-white/[0.06] text-xs">
                  {cert.source === "ISSUED_V2" && (
                    <Link
                      href={`/dashboard/certificates/${cert.id}`}
                      className="inline-flex items-center space-x-1 px-3 py-1.5 rounded-lg bg-[#D8B77A] text-[#090B0B] font-semibold"
                    >
                      <span>View</span>
                    </Link>
                  )}
                  {cert.downloadUrl && (
                    <a
                      href={cert.downloadUrl}
                      className="inline-flex items-center space-x-1 px-3 py-1.5 rounded-lg bg-[#090B0B] border border-white/[0.08] text-[#F5F1E8]"
                    >
                      <Download className="w-3.5 h-3.5 text-[#D8B77A]" />
                      <span>PDF</span>
                    </a>
                  )}
                  <Link
                    href={`/certificates/verify/${code}`}
                    target="_blank"
                    className="inline-flex items-center space-x-1 px-3 py-1.5 rounded-lg bg-[#090B0B] border border-white/[0.08] text-[#F5F1E8]"
                  >
                    <ExternalLink className="w-3.5 h-3.5 text-[#8FA58E]" />
                    <span>Verify</span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => handleCopyShare(cert)}
                    className="inline-flex items-center space-x-1 px-3 py-1.5 rounded-lg bg-[#090B0B] border border-white/[0.08] text-[#A9AAA5] hover:text-[#F5F1E8]"
                  >
                    {copiedId === cert.id ? (
                      <Check className="w-3.5 h-3.5 text-[#8FA58E]" />
                    ) : (
                      <Share2 className="w-3.5 h-3.5" />
                    )}
                    <span>{copiedId === cert.id ? "Copied" : "Share"}</span>
                  </button>
                  {cert.source === "ISSUED_V2" && (
                    <button
                      type="button"
                      onClick={() => setCorrectionCert(cert)}
                      className="inline-flex items-center space-x-1 px-2.5 py-1.5 rounded-lg text-[#7E807B] hover:text-[#D8B77A]"
                    >
                      <Edit3 className="w-3 h-3" />
                      <span>Request Correction</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {correctionCert && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
          onClick={() => setCorrectionCert(null)}
        >
          <form
            onSubmit={handleSubmitCorrection}
            onClick={(e) => e.stopPropagation()}
            className="max-w-md w-full rounded-2xl bg-[#111615] border border-white/[0.12] p-6 space-y-4 text-xs"
          >
            <h3 className="text-sm font-bold text-[#F5F1E8]">
              Request Certificate Correction ({correctionCert.credentialId})
            </h3>
            <label className="block space-y-1">
              <span className="text-[#A9AAA5]">Requested Change *</span>
              <input
                type="text"
                required
                value={requestedChanges}
                onChange={(e) => setRequestedChanges(e.target.value)}
                placeholder="e.g. Update spelling of my name to ..."
                className="w-full px-3 py-2 rounded-xl bg-[#090B0B] border border-white/[0.08] text-[#F5F1E8]"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[#A9AAA5]">Reason *</span>
              <textarea
                required
                rows={3}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Explain the correction needed..."
                className="w-full px-3 py-2 rounded-xl bg-[#090B0B] border border-white/[0.08] text-[#F5F1E8]"
              />
            </label>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCorrectionCert(null)}
                className="px-4 py-2 rounded-lg bg-[#151A18] text-[#A9AAA5]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#D8B77A] text-[#090B0B] font-semibold"
              >
                Submit Request
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
