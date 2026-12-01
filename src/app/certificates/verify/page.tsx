import React from "react";
import type { Metadata } from "next";
import CertificateVerificationClient from "@/features/certificates/CertificateVerificationClient";

export const metadata: Metadata = {
  title: "Verify Certificate Credential | NIMBLUX",
  description:
    "Enter a NIMBLUX credential ID to verify certificate status, issuing organization, and recipient eligibility.",
  alternates: { canonical: "https://www.nimblux.xyz/certificates/verify" },
};

export default function CertificateVerifyIndexPage() {
  return <CertificateVerificationClient />;
}
