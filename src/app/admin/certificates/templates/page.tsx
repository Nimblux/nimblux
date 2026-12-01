import React from "react";
import TemplateManagerClient from "@/features/certificates/TemplateManagerClient";

export default function AdminCertificateTemplatesPage() {
  return <TemplateManagerClient isAdmin={true} backHref="/admin/certificates" />;
}
