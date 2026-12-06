import { prisma } from "@/lib/prisma";
import { sendRawEmail } from "@/lib/email";
import { escapeHtml } from "@/lib/security";
import { isSafeUrl } from "@/lib/url-safety";

export interface SendTrackedEmailOptions {
  to: string;
  userId?: string;
  templateKey: string;
  subject: string;
  html: string;
  text?: string;
  idempotencyKey?: string;
  respectsEmailPref?: boolean;
  metadata?: Record<string, unknown>;
}

export function buildTransactionalHtml(params: {
  badge?: string;
  title: string;
  greeting?: string;
  paragraphs: string[];
  ctaLabel?: string;
  ctaUrl?: string;
  footerNote?: string;
}): string {
  const safeBadge = params.badge ? escapeHtml(params.badge) : "NIMBLUX";
  const safeTitle = escapeHtml(params.title);
  const safeGreeting = params.greeting ? escapeHtml(params.greeting) : "";
  const safeParagraphs = params.paragraphs
    .map((p) => `<p style="margin:0 0 12px;color:#d6d5cf;font-size:14px;line-height:1.6;">${escapeHtml(p)}</p>`)
    .join("");
  const safeFooter = escapeHtml(
    params.footerNote || "Sent securely by NIMBLUX • https://www.nimblux.xyz"
  );

  const validCta = params.ctaUrl && isSafeUrl(params.ctaUrl)
    ? `<div style="margin:24px 0;"><a href="${escapeHtml(params.ctaUrl)}" style="display:inline-block;padding:12px 22px;background:#D8B77A;color:#090B0B;text-decoration:none;border-radius:8px;font-weight:700;font-size:13px;">${escapeHtml(params.ctaLabel || "Open on NIMBLUX")}</a></div>`
    : "";

  return `<!DOCTYPE html>
<html lang="en">
<body style="margin:0;padding:24px;background:#090B0B;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#F5F1E8;">
  <div style="max-width:580px;margin:0 auto;background:#111615;border:1px solid #262b29;border-radius:16px;padding:28px;">
    <div style="display:inline-block;padding:4px 10px;border-radius:6px;background:rgba(216,183,122,0.14);color:#D8B77A;font-size:11px;font-family:monospace;font-weight:700;margin-bottom:14px;">${safeBadge}</div>
    <h1 style="margin:0 0 14px;font-size:21px;color:#F5F1E8;line-height:1.3;">${safeTitle}</h1>
    ${safeGreeting ? `<p style="margin:0 0 12px;color:#F5F1E8;font-size:14px;font-weight:600;">${safeGreeting}</p>` : ""}
    ${safeParagraphs}
    ${validCta}
    <hr style="border:none;border-top:1px solid #262b29;margin:24px 0 14px;" />
    <p style="margin:0;color:#7E807B;font-size:11px;">${safeFooter}</p>
  </div>
</body>
</html>`;
}

export async function sendTrackedEmail(options: SendTrackedEmailOptions) {
  const normalizedTo = options.to.trim().toLowerCase();
  if (!normalizedTo) {
    return { status: "FAILED", error: "Missing recipient email" };
  }

  if (options.idempotencyKey) {
    const existing = await prisma.emailJob.findUnique({
      where: { idempotencyKey: options.idempotencyKey },
    });
    if (existing && existing.status === "SENT") {
      return { status: "DEDUPED", jobId: existing.id };
    }
  }

  if (options.respectsEmailPref && options.userId) {
    const userPref = await prisma.user.findUnique({
      where: { id: options.userId },
      select: { emailNotifications: true },
    });
    if (userPref && userPref.emailNotifications === false) {
      const skipped = await prisma.emailJob.create({
        data: {
          recipientEmail: normalizedTo,
          userId: options.userId,
          templateKey: options.templateKey,
          subject: options.subject,
          status: "SKIPPED",
          idempotencyKey: options.idempotencyKey ?? null,
          lastError: "Skipped per user email notification preference",
          metadataJson: options.metadata ? JSON.stringify(options.metadata) : null,
        },
      });
      return { status: "SKIPPED", jobId: skipped.id };
    }
  }

  const job = await prisma.emailJob.create({
    data: {
      recipientEmail: normalizedTo,
      userId: options.userId ?? null,
      templateKey: options.templateKey,
      subject: options.subject,
      status: "PENDING",
      idempotencyKey: options.idempotencyKey ?? null,
      attempts: 1,
      metadataJson: options.metadata ? JSON.stringify(options.metadata) : null,
    },
  });

  const result = await sendRawEmail({
    to: normalizedTo,
    subject: options.subject,
    html: options.html,
    text: options.text,
  });

  if (result.success) {
    await prisma.emailJob.update({
      where: { id: job.id },
      data: { status: "SENT", sentAt: new Date(), lastError: null },
    });
    return { status: "SENT", jobId: job.id, messageId: result.messageId };
  }

  await prisma.emailJob.update({
    where: { id: job.id },
    data: { status: "FAILED", lastError: result.error || "SMTP delivery failed" },
  });
  return { status: "FAILED", jobId: job.id, error: result.error };
}
