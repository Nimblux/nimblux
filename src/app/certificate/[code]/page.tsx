import { redirect } from "next/navigation";

export default function LegacyCertificateRedirectPage({
  params,
}: {
  params: { code: string };
}) {
  redirect(`/certificates/verify/${encodeURIComponent(params.code)}`);
}
