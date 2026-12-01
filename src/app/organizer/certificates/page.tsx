import React from "react";
import CertificateIssuerWorkspace from "@/features/certificates/CertificateIssuerWorkspace";

export default function OrganizerCertificatesPage() {
  return (
    <div className="min-h-screen py-8 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
      <CertificateIssuerWorkspace
        isAdmin={false}
        defaultTab="issued"
        basePath="/organizer/certificates"
      />
    </div>
  );
}
