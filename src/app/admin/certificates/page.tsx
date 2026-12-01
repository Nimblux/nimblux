import React from "react";
import CertificateIssuerWorkspace from "@/features/certificates/CertificateIssuerWorkspace";

export default function AdminCertificatesPage() {
  return (
    <CertificateIssuerWorkspace
      isAdmin={true}
      defaultTab="issued"
      basePath="/admin/certificates"
    />
  );
}
