import React from "react";
import TemplateManagerClient from "@/features/certificates/TemplateManagerClient";

export default function OrganizerCertificateTemplatesPage() {
  return (
    <div className="min-h-screen py-8 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
      <TemplateManagerClient isAdmin={false} backHref="/organizer/certificates" />
    </div>
  );
}
