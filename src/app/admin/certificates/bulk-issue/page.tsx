import React from "react";
import CertificateIssuerWorkspace from "@/features/certificates/CertificateIssuerWorkspace";

export default function AdminCertificateBulkIssuePage() {
  return (
    <CertificateIssuerWorkspace
      isAdmin={true}
      defaultTab="bulk"
      basePath="/admin/certificates"
    />
  );
}
