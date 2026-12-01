import React from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import CertificatePreviewCanvas from "@/components/certificates/CertificatePreviewCanvas";
import { BUILT_IN_TEMPLATES, CertificateLayoutConfig } from "@/lib/certificates/constants";
import { buildPlaceholderValues } from "@/lib/certificates/service";
import { ArrowLeft, Download, ExternalLink, ShieldCheck } from "lucide-react";
import { formatDate } from "@/lib/utils";

export default async function StudentCertificateDetailPage({
  params,
}: {
  params: { id: string };
}) {
  const user = await getCurrentUser();
  if (!user) {
    redirect(`/login?redirect=/dashboard/certificates/${params.id}`);
  }

  const cert = await prisma.issuedCertificate.findUnique({
    where: { id: params.id },
    include: { template: true },
  });

  if (!cert) notFound();

  const isOwner =
    user.role === "ADMIN" ||
    cert.recipientId === user.id ||
    cert.recipientEmail.toLowerCase() === user.email.toLowerCase();

  if (!isOwner) notFound();

  let layout: CertificateLayoutConfig = BUILT_IN_TEMPLATES[0].layout;
  if (cert.template?.layoutConfiguration) {
    try {
      layout = JSON.parse(cert.template.layoutConfiguration);
    } catch {}
  }

  let customFields: Record<string, string> = {};
  if (cert.customFields) {
    try {
      customFields = JSON.parse(cert.customFields);
    } catch {}
  }

  const values = buildPlaceholderValues({
    credentialId: cert.credentialId,
    recipientName: cert.recipientName,
    eventName: cert.eventName,
    certificateTitle: cert.certificateTitle,
    organizationName: cert.organizationName,
    achievement: cert.achievement,
    teamName: cert.teamName,
    rank: cert.rank,
    collegeName: cert.collegeName,
    issueDate: cert.issueDate,
    customFields,
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/dashboard/certificates"
          className="inline-flex items-center space-x-1.5 text-xs font-mono text-[#A9AAA5] hover:text-[#F5F1E8]"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to My Certificates</span>
        </Link>

        <div className="flex items-center gap-2">
          <Link
            href={`/certificates/verify/${cert.credentialId}`}
            target="_blank"
            className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-[#151A18] border border-white/[0.08] text-xs text-[#F5F1E8]"
          >
            <ExternalLink className="w-3.5 h-3.5 text-[#8FA58E]" />
            <span>Public Verification Link</span>
          </Link>
          <a
            href={`/api/certificates/download/${cert.credentialId}`}
            className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-[#D8B77A] text-[#090B0B] text-xs font-semibold"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download High-Res PDF</span>
          </a>
        </div>
      </div>

      <div className="rounded-2xl bg-[#111615] border border-white/[0.08] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center space-x-2 text-[#8FA58E] font-mono">
            <ShieldCheck className="w-4 h-4" />
            <span>
              Credential ID: {cert.credentialId} • Status: {cert.verificationStatus}
            </span>
          </div>
          <span className="text-[#7E807B] font-mono">Issued {formatDate(cert.issueDate)}</span>
        </div>

        <CertificatePreviewCanvas
          layout={layout}
          width={cert.template?.width || 1123}
          height={cert.template?.height || 794}
          backgroundAsset={cert.template?.backgroundAsset}
          values={values}
        />
      </div>
    </div>
  );
}
