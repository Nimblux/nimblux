import { redirect } from "next/navigation";

export default async function LegacyCertificateRedirectPage({
  params: paramsPromise,
}: {
  params: Promise<{ code: string }>;
}) {
  const params = await paramsPromise;
  redirect(`/certificates/verify/${encodeURIComponent(params.code)}`);
}
