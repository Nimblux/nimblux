import React from "react";
import CertificateIssuerWorkspace from "@/features/certificates/CertificateIssuerWorkspace";

export default function AdminCertificateIssuePage() {
  return (
    <CertificateIssuerWorkspace
      isAdmin={true}
      defaultTab="single"
      basePath="/admin/certificates"
    />
  );
}
