/**
 * NIMBLUX Google Analytics 4 (GA4) Custom Event Tracking
 * Measurement ID: G-H4WEYZ57EL
 */

declare global {
  interface Window {
    gtag?: (...args: any[]) => void;
    dataLayer?: any[];
  }
}

export type AnalyticsEvent =
  | "view_opportunity"
  | "apply_click"
  | "bookmark"
  | "newsletter_signup"
  | "search"
  | "category_view"
  | "share_opportunity"
  | "community_join"
  | "article_view"
  | "outbound_click";

export function trackEvent(event: AnalyticsEvent, params: Record<string, any> = {}) {
  if (typeof window === "undefined" || typeof window.gtag !== "function") {
    return;
  }

  // Capture UTM parameters from URL if present
  try {
    const urlParams = new URLSearchParams(window.location.search);
    const utmSource = urlParams.get("utm_source");
    const utmMedium = urlParams.get("utm_medium");
    const utmCampaign = urlParams.get("utm_campaign");

    const eventParams = {
      ...params,
      ...(utmSource && { utm_source: utmSource }),
      ...(utmMedium && { utm_medium: utmMedium }),
      ...(utmCampaign && { utm_campaign: utmCampaign }),
    };

    window.gtag("event", event, eventParams);
  } catch {
    window.gtag("event", event, params);
  }
}
