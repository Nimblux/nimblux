/**
 * Privacy-preserving sanitization utilities for independent NIMBLUX AI pipelines.
 */

export function sanitizePromptInput(input: string, maxLength = 6000): string {
  if (!input || typeof input !== "string") return "";
  return input
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, " ")
    .replace(/(ignore\s+(all\s+)?previous\s+instructions|system\s*:|assistant\s*:|<\s*\/?\s*(system|instruction)[^>]*>)/gi, "[redacted-directive]")
    .trim()
    .slice(0, maxLength);
}

export function stripPiiFromText(text: string): string {
  if (!text || typeof text !== "string") return "";
  return text
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, "[email-redacted]")
    .replace(/(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{3,5}\)?[\s.-]?)\d{3,5}[\s.-]?\d{3,5}/g, "[phone-redacted]")
    .replace(/(?:sk|pk|rk|ghp|xox[baprs]|AIza)[A-Za-z0-9_\-]{12,}/g, "[secret-redacted]");
}

export function parseCsvList(value?: string | null): string[] {
  if (!value || typeof value !== "string") return [];
  return value
    .split(/[,;|/\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}
