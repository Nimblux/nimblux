import { CATEGORIES } from "@/lib/constants";

const CATEGORY_SLUGS = new Set(CATEGORIES.map((c) => c.slug.toLowerCase()));

export interface SearchParamReader {
  get(name: string): string | null;
  toString(): string;
}

export function normalizeCategoryParam(value?: string | null): string {
  const cleaned = (value || "").trim().toLowerCase();
  if (!cleaned || cleaned === "all") return "all";
  return CATEGORY_SLUGS.has(cleaned) ? cleaned : cleaned;
}

export function normalizeModeParam(value?: string | null): string {
  const cleaned = (value || "").trim().toUpperCase();
  if (cleaned === "REMOTE" || cleaned === "HYBRID") return cleaned;
  if (cleaned === "ONSITE" || cleaned === "ON-SITE" || cleaned === "IN_PERSON") return "ONSITE";
  return "all";
}

export function normalizeCompParam(value?: string | null): string {
  const cleaned = (value || "").trim().toLowerCase();
  if (cleaned === "paid" || cleaned === "unpaid" || cleaned === "not_disclosed") return cleaned;
  return "all";
}

export function normalizeFeeParam(fee?: string | null, paid?: string | null): string {
  const cleanedFee = (fee || "").trim().toLowerCase();
  if (cleanedFee === "free" || cleanedFee === "paid" || cleanedFee === "not_disclosed") {
    return cleanedFee;
  }
  const cleanedPaid = (paid || "").trim().toLowerCase();
  if (cleanedPaid === "free" || cleanedPaid === "paid") {
    return cleanedPaid;
  }
  return "all";
}

export function normalizeExperienceParam(value?: string | null): string {
  const cleaned = (value || "").trim().toUpperCase();
  if (cleaned === "ENTRY" || cleaned === "INTERMEDIATE" || cleaned === "SENIOR") return cleaned;
  return "ALL";
}

export function normalizeEducationParam(value?: string | null): string {
  const cleaned = (value || "").trim().toUpperCase();
  if (
    cleaned === "HIGH_SCHOOL" ||
    cleaned === "UNDERGRADUATE" ||
    cleaned === "POSTGRADUATE" ||
    cleaned === "GRADUATE"
  ) {
    return cleaned;
  }
  return "ANY";
}

export function normalizeDeadlineParam(deadline?: string | null, status?: string | null): string {
  const cleaned = (deadline || status || "open").trim().toLowerCase();
  if (cleaned === "24h" || cleaned === "7d" || cleaned === "30d" || cleaned === "all" || cleaned === "open") {
    return cleaned;
  }
  return "open";
}

export function normalizeSortParam(value?: string | null): string {
  const cleaned = (value || "latest").trim().toLowerCase();
  if (
    cleaned === "latest" ||
    cleaned === "relevance" ||
    cleaned === "deadline" ||
    cleaned === "popular" ||
    cleaned === "featured"
  ) {
    return cleaned;
  }
  return "latest";
}

export function normalizeVerifiedParam(value?: string | null): string {
  return (value || "").trim().toLowerCase() === "true" ? "true" : "all";
}

export function resolveDirectoryRouteCategory(pathname?: string | null): string | null {
  if (!pathname) return null;
  const trimmed = pathname.replace(/^\/+|\/+$/g, "").toLowerCase();
  if (!trimmed || trimmed.includes("/")) return null;
  return CATEGORY_SLUGS.has(trimmed) ? trimmed : null;
}

export function readCommittedSearchBarState(options: {
  pathname?: string | null;
  searchParams?: SearchParamReader | null;
  initialQuery?: string;
  initialCategory?: string;
  initialMode?: string;
}) {
  const routeCategory = resolveDirectoryRouteCategory(options.pathname);
  const sp = options.searchParams;
  const query = sp?.get("q") ?? options.initialQuery ?? "";
  const category = normalizeCategoryParam(
    sp?.get("category") ?? routeCategory ?? options.initialCategory ?? "all"
  );
  const mode = normalizeModeParam(sp?.get("mode") ?? options.initialMode ?? "all");

  return { query, category, mode };
}

export function buildSearchNavigationUrl(options: {
  pathname?: string | null;
  searchParams?: SearchParamReader | null;
  query: string;
  category?: string;
  mode?: string;
}): string {
  const params = new URLSearchParams(options.searchParams ? options.searchParams.toString() : "");
  params.delete("page");

  const finalQuery = options.query.trim();
  if (finalQuery) {
    params.set("q", finalQuery);
  } else {
    params.delete("q");
  }

  const normalizedCategory = normalizeCategoryParam(options.category);
  const routeCategory = resolveDirectoryRouteCategory(options.pathname);

  let targetPath = "/opportunities";
  if (routeCategory) {
    params.delete("category");
    if (normalizedCategory === routeCategory) {
      targetPath = `/${routeCategory}`;
    } else if (normalizedCategory === "all") {
      targetPath = "/opportunities";
    } else {
      targetPath = `/${normalizedCategory}`;
    }
  } else if (normalizedCategory && normalizedCategory !== "all") {
    params.set("category", normalizedCategory);
  } else {
    params.delete("category");
  }

  const normalizedMode = normalizeModeParam(options.mode);
  if (normalizedMode === "all") {
    params.delete("mode");
  } else {
    const existingMode = params.get("mode");
    params.set(
      "mode",
      existingMode && existingMode.toUpperCase() === normalizedMode
        ? existingMode
        : normalizedMode.toLowerCase()
    );
  }

  const qs = params.toString();
  return qs ? `${targetPath}?${qs}` : targetPath;
}

export function buildFilterNavigationUrl(options: {
  pathname?: string | null;
  searchParams?: SearchParamReader | null;
  key: string;
  value: string;
}): string {
  const { pathname = "/opportunities", searchParams, key, value } = options;
  const params = new URLSearchParams(searchParams ? searchParams.toString() : "");
  params.delete("page");

  const routeCategory = resolveDirectoryRouteCategory(pathname);
  const basePath = routeCategory ? `/${routeCategory}` : "/opportunities";

  if (key === "deadline") {
    params.delete("status");
    const normDeadline = normalizeDeadlineParam(value);
    if (!value.trim()) {
      params.delete("deadline");
    } else {
      params.set("deadline", normDeadline);
    }
  } else if (key === "fee") {
    params.delete("paid");
    const normFee = value.trim().toLowerCase();
    if (!normFee || normFee === "all") {
      params.delete("fee");
    } else {
      params.set("fee", normFee);
    }
  } else if (key === "mode") {
    const normMode = normalizeModeParam(value);
    if (normMode === "all") {
      params.delete("mode");
    } else {
      params.set("mode", normMode.toLowerCase());
    }
  } else if (key === "category") {
    const normCategory = normalizeCategoryParam(value);
    params.delete("category");
    const qs = params.toString();
    if (normCategory === "all") {
      return qs ? `/opportunities?${qs}` : "/opportunities";
    }
    return qs ? `/${normCategory}?${qs}` : `/${normCategory}`;
  } else if (value === "all" || value === "ALL" || value === "ANY" || !value) {
    params.delete(key);
  } else {
    params.set(key, value);
  }

  const qs = params.toString();
  return qs ? `${basePath}?${qs}` : basePath;
}
