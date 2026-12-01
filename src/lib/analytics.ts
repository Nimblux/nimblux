"use client";

declare global {
  interface Window {
    gtag?: (command: string, target: string, params?: Record<string, any>) => void;
  }
}

export type AnalyticsEventName =
  | "opportunity_view"
  | "apply_click"
  | "bookmark"
  | "search"
  | "filter_change"
  | "signup"
  | "login"
  | "newsletter_subscribe"
  | "hackathon_register"
  | "gallery_view"
  | "cert_verify"
  | "cert_download";

const EVENT_TYPE_MAP: Record<string, string> = {
  opportunity_view: "OPPORTUNITY_VIEW",
  apply_click: "APPLY_CLICK",
  bookmark: "SAVE_OPPORTUNITY",
  search: "SEARCH",
  filter_change: "FILTER",
  signup: "SIGNUP",
  newsletter_subscribe: "NEWSLETTER_SUB",
  gallery_view: "GALLERY_VIEW",
  cert_verify: "CERT_VERIFY",
  cert_download: "CERT_DOWNLOAD",
};

export function captureUtmParams(): {
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
} {
  if (typeof window === "undefined") return {};
  try {
    const url = new URL(window.location.href);
    const source = url.searchParams.get("utm_source");
    const medium = url.searchParams.get("utm_medium");
    const campaign = url.searchParams.get("utm_campaign");

    if (source || medium || campaign) {
      const payload = {
        utmSource: source || undefined,
        utmMedium: medium || undefined,
        utmCampaign: campaign || undefined,
      };
      sessionStorage.setItem("nmx_utm", JSON.stringify(payload));
      return payload;
    }

    const stored = sessionStorage.getItem("nmx_utm");
    return stored ? JSON.parse(stored) : {};
  } catch {
    return {};
  }
}

export function trackEvent(eventName: AnalyticsEventName | string, params?: Record<string, any>) {
  if (typeof window === "undefined") return;

  try {
    if (typeof window.gtag === "function") {
      window.gtag("event", eventName, params);
    }
  } catch {}

  const mappedType = EVENT_TYPE_MAP[eventName];
  if (mappedType) {
    const utm = captureUtmParams();
    try {
      fetch("/api/analytics/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          eventType: mappedType,
          entityType: params?.entity_type || params?.category || null,
          entityId: params?.opportunity_id || params?.album_id || params?.credential_id || null,
          ...utm,
          metadata: params || null,
        }),
        keepalive: true,
      }).catch(() => {});
    } catch {}
  }
}
