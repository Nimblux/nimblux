/**
 * NIMBLUX Structured Data (JSON-LD) Generator
 * Strictly adhering to Schema.org and Google Search Rich Results guidelines.
 */

import { deriveFinancialDisplay } from "@/lib/compensation";

function asIsoDate(value: unknown): string | undefined {
  if (typeof value !== "string" && !(value instanceof Date)) return undefined;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date.toISOString() : undefined;
}

export interface BreadcrumbItem {
  name: string;
  url: string;
}

export function generateBreadcrumbSchema(items: BreadcrumbItem[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: item.url,
    })),
  };
}

export function generateWebsiteSchema() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": "https://www.nimblux.in/#website",
    inLanguage: "en-IN",
    publisher: { "@id": "https://www.nimblux.in/#organization" },
    name: "NIMBLUX",
    url: "https://www.nimblux.in",
    description:
      "Discover verified internships, coding competitions, scholarships, student programs and technology events.",
    potentialAction: {
      "@type": "SearchAction",
      target: {
        "@type": "EntryPoint",
        urlTemplate: "https://www.nimblux.in/opportunities?q={search_term_string}",
      },
      "query-input": "required name=search_term_string",
    },
  };
}

export function generateOrganizationSchema() {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": "https://www.nimblux.in/#organization",
    name: "NIMBLUX",
    url: "https://www.nimblux.in",
    logo: "https://www.nimblux.in/nimblux-logo.png",
    sameAs: [
      "https://www.linkedin.com/company/nimblux",
      "https://x.com/joinimblux",
      "https://www.instagram.com/joinnimblux/",
      "https://github.com/Nimblux",
    ],
  };
}

export function generateOpportunitySchema(opp: any) {
  const deadline = asIsoDate(opp.deadline);
  const isExpired = !deadline || Date.parse(deadline) < Date.now();
  const canonicalUrl = `https://www.nimblux.in/opportunity/${opp.slug}`;
  const categoryLower = opp.category.toLowerCase();

  const breadcrumbs = generateBreadcrumbSchema([
    { name: "Home", url: "https://www.nimblux.in" },
    { name: opp.category.charAt(0).toUpperCase() + opp.category.slice(1), url: `https://www.nimblux.in/${opp.category}` },
    { name: opp.title, url: canonicalUrl },
  ]);

  // Only in-platform listings have an attributable original posting date.
  // Curated listings may have an editorial cutoff and imported creation date;
  // neither proves an employer's posting date or continued availability.
  if (categoryLower === "internships" || categoryLower === "jobs") {
    const datePosted = asIsoDate(opp.createdAt);
    const location = typeof opp.location === "string" ? opp.location.trim() : "";
    const isRemote = String(opp.mode || "").toUpperCase() === "REMOTE";
    const explicitIndia = /\bIndia\b/i.test(location);
    if (isExpired || opp.status !== "APPROVED" || opp.isExternal ||
        opp.isNimbluxHosted !== true || !datePosted || !opp.applicationUrl ||
        !opp.organization || !explicitIndia || (!isRemote && !/[^,]+,\s*India$/i.test(location))) {
      return [breadcrumbs];
    }

    const jobPosting: Record<string, any> = {
      "@context": "https://schema.org",
      "@type": "JobPosting",
      title: opp.title,
      description: opp.description,
      datePosted,
      ...(categoryLower === "internships" ? { employmentType: "INTERN" } : {}),
      hiringOrganization: {
        "@type": "Organization",
        name: opp.organization,
        logo: opp.logo || undefined,
      },
      url: canonicalUrl,
    };

    if (isRemote) {
      jobPosting.jobLocationType = "TELECOMMUTE";
      jobPosting.applicantLocationRequirements = {
        "@type": "Country",
        name: "India",
      };
    } else {
      jobPosting.jobLocation = {
        "@type": "Place",
        address: {
          "@type": "PostalAddress",
          addressLocality: location.replace(/,\s*India$/i, "").trim(),
          addressCountry: "IN",
        },
      };
    }

    // No employer-specific expiry, directApply, employment type or guaranteed
    // compensation amount is inferred from editorial/general listing fields.
    return [breadcrumbs, jobPosting];
  }

  // An editorial creation date or application deadline is not an event date.
  // Limit Google Event markup to upcoming physical events with a stated venue.
  // Keep purely online listings discoverable normally without leaking private
  // joining URLs or misrepresenting an application link as the event location.
  if (["events", "workshops", "conferences", "webinars"].includes(categoryLower)) {
    const startDate = asIsoDate(opp.startDate);
    const endDate = asIsoDate(opp.endDate);
    const venue = typeof opp.venue === "string" ? opp.venue.trim() : "";
    const locality = typeof opp.location === "string" ? opp.location.trim() : "";
    if (!startDate || (endDate && Date.parse(endDate) < Date.parse(startDate)) ||
        Date.parse(endDate || startDate) < Date.now() ||
        opp.status !== "APPROVED" || String(opp.mode || "").toUpperCase() !== "ONSITE" ||
        !venue || !locality || !/[^,]+,\s*India$/i.test(locality)) {
      return [breadcrumbs];
    }
    const eventSchema: Record<string, any> = {
      "@context": "https://schema.org",
      "@type": "Event",
      name: opp.title,
      description: opp.description,
      startDate,
      ...(endDate ? { endDate } : {}),
      eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
      location: {
        "@type": "Place",
        name: venue,
        address: {
          "@type": "PostalAddress",
          addressLocality: locality.replace(/,\s*India$/i, "").trim(),
          addressCountry: "IN",
        },
      },
      organizer: {
        "@type": "Organization",
        name: opp.organization,
        logo: opp.logo || undefined,
      },
      url: canonicalUrl,
    };
    // Registration cutoff does not establish ticket inventory or event status.
    return [breadcrumbs, eventSchema];
  }

  // Course / Certification listing
  if (categoryLower === "courses") {
    const courseFinancial = deriveFinancialDisplay(opp);
    const feeNum = (opp.price || opp.registrationFee || "").replace(/,/g, "").match(/\d+(?:\.\d+)?/);
    const courseSchema: Record<string, any> = {
      "@context": "https://schema.org",
      "@type": "Course",
      name: opp.title,
      description: opp.description,
      provider: {
        "@type": "Organization",
        name: opp.organization,
        logo: opp.logo || undefined,
      },
      url: canonicalUrl,
    };

    if (courseFinancial.feeType !== "NOT_DISCLOSED") {
      courseSchema.offers = {
        "@type": "Offer",
        price: courseFinancial.feeType === "FREE" ? "0" : feeNum ? feeNum[0] : undefined,
        priceCurrency: opp.currency || "INR",
        category: courseFinancial.feeType === "FREE" ? "Free" : "Paid",
      };
    }

    return [breadcrumbs, courseSchema];
  }

  // Default Editorial / Item Schema with Breadcrumbs
  const itemSchema = {
    "@context": "https://schema.org",
    "@type": "Thing",
    name: opp.title,
    description: opp.description,
    url: canonicalUrl,
  };

  return [breadcrumbs, itemSchema];
}

export function generateHackathonSchema(hack: any) {
  const canonicalUrl = `https://www.nimblux.in/hackathon/${hack.slug}`;
  const breadcrumbs = generateBreadcrumbSchema([
    { name: "Home", url: "https://www.nimblux.in" },
    { name: "Hackathons", url: "https://www.nimblux.in/hackathons" },
    { name: hack.title, url: canonicalUrl },
  ]);
  const startDate = asIsoDate(hack.startDate);
  const endDate = asIsoDate(hack.endDate);
  const locality = typeof hack.location === "string" ? hack.location.trim() : "";
  const venueParts = locality.split(",").map((part: string) => part.trim()).filter(Boolean);
  const hasSpecificVenue = venueParts.length >= 3 && /\bIndia$/i.test(locality);
  if (!startDate || !endDate || Date.parse(endDate) < Date.parse(startDate) ||
      Date.parse(endDate) < Date.now() ||
      String(hack.mode || "").toUpperCase() !== "OFFLINE" ||
      !hasSpecificVenue) {
    return [breadcrumbs];
  }

  // Prize currency and registration pricing are distinct facts. Do not
  // manufacture offers, inventory, event status or venue information.
  return [breadcrumbs, {
    "@context": "https://schema.org",
    "@type": "Event",
    name: hack.title,
    description: hack.shortDescription,
    startDate,
    endDate,
    eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
    location: {
      "@type": "Place",
      name: venueParts[0],
      address: locality,
    },
    organizer: {
      "@type": "Organization",
      name: hack.organizerName,
      logo: hack.organizerLogo || undefined,
    },
    url: canonicalUrl,
  }];
}

export function generateArticleSchema(article: {
  title: string;
  slug: string;
  description: string;
  content: string;
  coverImage?: string | null;
  authorName: string;
  createdAt: Date | string;
  updatedAt: Date | string;
  categoryName: string;
}) {
  const canonicalUrl = `https://www.nimblux.in/blog/${article.slug}`;

  const breadcrumbs = generateBreadcrumbSchema([
    { name: "Home", url: "https://www.nimblux.in" },
    { name: "Blog", url: "https://www.nimblux.in/blog" },
    { name: article.title, url: canonicalUrl },
  ]);

  const articleSchema = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: article.title,
    description: article.description,
    image: article.coverImage || "https://www.nimblux.in/nimblux-logo.png",
    datePublished: new Date(article.createdAt).toISOString(),
    dateModified: new Date(article.updatedAt).toISOString(),
    author: {
      "@type": "Person",
      name: article.authorName,
    },
    publisher: {
      "@type": "Organization",
      name: "NIMBLUX",
      logo: {
        "@type": "ImageObject",
        url: "https://www.nimblux.in/nimblux-logo.png",
      },
    },
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": canonicalUrl,
    },
  };

  return [breadcrumbs, articleSchema];
}

export function generateGalleryAlbumSchema(album: {
  title: string;
  slug: string;
  description?: string | null;
  location?: string | null;
  eventDate?: Date | string | null;
  photos: Array<{
    imageUrl: string;
    caption?: string | null;
    altText: string;
    createdAt: Date | string;
  }>;
}) {
  const canonicalUrl = `https://www.nimblux.in/gallery/${album.slug}`;
  const breadcrumbs = generateBreadcrumbSchema([
    { name: "Home", url: "https://www.nimblux.in" },
    { name: "Gallery", url: "https://www.nimblux.in/gallery" },
    { name: album.title, url: canonicalUrl },
  ]);

  const gallerySchema = {
    "@context": "https://schema.org",
    "@type": "ImageGallery",
    name: album.title,
    description: album.description || `${album.title} event photographs on NIMBLUX`,
    url: canonicalUrl,
    associatedMedia: album.photos.slice(0, 20).map((photo) => ({
      "@type": "ImageObject",
      contentUrl: photo.imageUrl,
      name: photo.caption || photo.altText,
      description: photo.altText,
      uploadDate: new Date(photo.createdAt).toISOString(),
    })),
  };

  return [breadcrumbs, gallerySchema];
}

export function generateItemListSchema(
  name: string,
  url: string,
  items: { name: string; url: string }[]
) {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name,
    url,
    numberOfItems: items.length,
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      url: item.url,
    })),
  };
}
