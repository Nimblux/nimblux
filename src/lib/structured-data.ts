/**
 * NIMBLUX Structured Data (JSON-LD) Generator
 * Strictly adhering to Schema.org and Google Search Rich Results guidelines.
 */

import { deriveFinancialDisplay } from "@/lib/compensation";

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
    name: "NIMBLUX",
    url: "https://www.nimblux.xyz",
    description:
      "Discover verified internships, coding competitions, scholarships, student programs and technology events.",
    potentialAction: {
      "@type": "SearchAction",
      target: {
        "@type": "EntryPoint",
        urlTemplate: "https://www.nimblux.xyz/opportunities?q={search_term_string}",
      },
      "query-input": "required name=search_term_string",
    },
  };
}

export function generateOrganizationSchema() {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "NIMBLUX",
    url: "https://www.nimblux.xyz",
    logo: "https://www.nimblux.xyz/nimblux-logo.png",
    sameAs: [
      "https://www.linkedin.com/company/nimblux",
      "https://x.com/joinimblux",
      "https://www.instagram.com/joinnimblux/",
      "https://github.com/Nimblux",
    ],
  };
}

export function generateOpportunitySchema(opp: any) {
  const isExpired = new Date(opp.deadline).getTime() < Date.now();
  const canonicalUrl = `https://www.nimblux.xyz/opportunity/${opp.slug}`;
  const categoryLower = opp.category.toLowerCase();

  const breadcrumbs = generateBreadcrumbSchema([
    { name: "Home", url: "https://www.nimblux.xyz" },
    { name: opp.category.charAt(0).toUpperCase() + opp.category.slice(1), url: `https://www.nimblux.xyz/${opp.category}` },
    { name: opp.title, url: canonicalUrl },
  ]);

  // Genuine job or internship listing
  if (categoryLower === "internships" || categoryLower === "jobs") {
    const isRemote = (opp.mode || "").toUpperCase() === "REMOTE";

    const jobPosting: Record<string, any> = {
      "@context": "https://schema.org",
      "@type": "JobPosting",
      title: opp.title,
      description: opp.description,
      datePosted: opp.createdAt ? new Date(opp.createdAt).toISOString() : new Date().toISOString(),
      // No validThrough: opp.deadline is NIMBLUX's listing cutoff, not a verified employer deadline.
      employmentType: categoryLower === "internships" ? "INTERN" : "FULL_TIME",
      hiringOrganization: {
        "@type": "Organization",
        name: opp.organization,
        logo: opp.logo || undefined,
        sameAs: opp.applicationUrl || undefined,
      },
      // Apply happens on the official site, not on NIMBLUX.
      directApply: false,
      url: canonicalUrl,
    };

    if (isRemote) {
      jobPosting.jobLocationType = "TELECOMMUTE";
      jobPosting.applicantLocationRequirements = {
        "@type": "Country",
        name: "India",
      };
      jobPosting.jobLocation = {
        "@type": "Place",
        address: {
          "@type": "PostalAddress",
          addressCountry: "IN",
        },
      };
    } else {
      jobPosting.jobLocation = {
        "@type": "Place",
        address: {
          "@type": "PostalAddress",
          addressLocality: opp.location || "India",
          addressCountry: "IN",
        },
      };
    }

    const financial = deriveFinancialDisplay(opp);
    if (financial.compensationType === "PAID") {
      const rawPay = opp.stipend || opp.salary || "";
      const nums = rawPay.replace(/,/g, "").match(/\d+(?:\.\d+)?/g);
      const minVal = typeof opp.minCompensation === "number" && opp.minCompensation > 0 ? opp.minCompensation : nums ? Number(nums[0]) : null;
      if (minVal && Number.isFinite(minVal) && minVal > 0 && !/lpa/i.test(rawPay)) {
        jobPosting.baseSalary = {
          "@type": "MonetaryAmount",
          currency: financial.compensationCurrency || "INR",
          value: {
            "@type": "QuantitativeValue",
            value: minVal,
            unitText: (financial.compensationCadence || "MONTH").toUpperCase(),
          },
        };
      }
    }

    return [breadcrumbs, jobPosting];
  }

  // Genuine Event / Workshop / Conference / Webinar
  if (["events", "workshops", "conferences", "webinars"].includes(categoryLower)) {
    const isOnline = (opp.mode || "").toUpperCase() === "REMOTE";
    const eventSchema: Record<string, any> = {
      "@context": "https://schema.org",
      "@type": "Event",
      name: opp.title,
      description: opp.description,
      startDate: opp.startDate ? new Date(opp.startDate).toISOString() : new Date(opp.createdAt).toISOString(),
      endDate: opp.endDate ? new Date(opp.endDate).toISOString() : new Date(opp.deadline).toISOString(),
      eventStatus: isExpired
        ? "https://schema.org/EventCompleted"
        : "https://schema.org/EventScheduled",
      eventAttendanceMode: isOnline
        ? "https://schema.org/OnlineEventAttendanceMode"
        : "https://schema.org/OfflineEventAttendanceMode",
      location: isOnline
        ? {
            "@type": "VirtualLocation",
            url: opp.applicationUrl || canonicalUrl,
          }
        : {
            "@type": "Place",
            name: opp.location || "Onsite",
            address: {
              "@type": "PostalAddress",
              addressLocality: opp.location || "India",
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

    const eventFinancial = deriveFinancialDisplay(opp);
    if (eventFinancial.feeType !== "NOT_DISCLOSED") {
      const feeNum = eventFinancial.feeAmount?.replace(/,/g, "").match(/\d+(?:\.\d+)?/);
      eventSchema.offers = {
        "@type": "Offer",
        price: eventFinancial.feeType === "FREE" ? "0" : feeNum ? feeNum[0] : undefined,
        priceCurrency: opp.currency || "INR",
        availability: isExpired ? "https://schema.org/SoldOut" : "https://schema.org/InStock",
        url: opp.applicationUrl || canonicalUrl,
        // No validThrough: opp.deadline is NIMBLUX's listing cutoff, not a verified employer deadline.
      };
    }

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
  const isExpired = new Date(hack.endDate).getTime() < Date.now();
  const canonicalUrl = `https://www.nimblux.xyz/hackathon/${hack.slug}`;
  const isOnline = (hack.mode || "").toUpperCase() === "ONLINE";

  const breadcrumbs = generateBreadcrumbSchema([
    { name: "Home", url: "https://www.nimblux.xyz" },
    { name: "Hackathons", url: "https://www.nimblux.xyz/hackathons" },
    { name: hack.title, url: canonicalUrl },
  ]);

  const eventSchema: Record<string, any> = {
    "@context": "https://schema.org",
    "@type": "Event",
    name: hack.title,
    description: hack.shortDescription,
    startDate: new Date(hack.startDate).toISOString(),
    endDate: new Date(hack.endDate).toISOString(),
    eventStatus: isExpired
      ? "https://schema.org/EventCompleted"
      : "https://schema.org/EventScheduled",
    eventAttendanceMode: isOnline
      ? "https://schema.org/OnlineEventAttendanceMode"
      : hack.mode === "OFFLINE"
      ? "https://schema.org/OfflineEventAttendanceMode"
      : "https://schema.org/MixedEventAttendanceMode",
    location: isOnline
      ? {
          "@type": "VirtualLocation",
          url: canonicalUrl,
        }
      : {
          "@type": "Place",
          name: hack.location || "India",
          address: {
            "@type": "PostalAddress",
            addressLocality: hack.location || "India",
            addressCountry: "IN",
          },
        },
    organizer: {
      "@type": "Organization",
      name: hack.organizerName,
      logo: hack.organizerLogo || undefined,
      url: hack.websiteUrl || undefined,
    },
    offers: {
      "@type": "Offer",
      price: hack.isPaid ? hack.registrationFee || "0" : "0",
      priceCurrency: hack.prizeCurrency || "INR",
      availability: hack.isRegistrationOpen && !isExpired
        ? "https://schema.org/InStock"
        : "https://schema.org/SoldOut",
      validThrough: new Date(hack.regEndDate).toISOString(),
      url: canonicalUrl,
    },
    url: canonicalUrl,
  };

  return [breadcrumbs, eventSchema];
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
  const canonicalUrl = `https://www.nimblux.xyz/blog/${article.slug}`;

  const breadcrumbs = generateBreadcrumbSchema([
    { name: "Home", url: "https://www.nimblux.xyz" },
    { name: "Blog", url: "https://www.nimblux.xyz/blog" },
    { name: article.title, url: canonicalUrl },
  ]);

  const articleSchema = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: article.title,
    description: article.description,
    image: article.coverImage || "https://www.nimblux.xyz/nimblux-logo.png",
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
        url: "https://www.nimblux.xyz/nimblux-logo.png",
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
  const canonicalUrl = `https://www.nimblux.xyz/gallery/${album.slug}`;
  const breadcrumbs = generateBreadcrumbSchema([
    { name: "Home", url: "https://www.nimblux.xyz" },
    { name: "Gallery", url: "https://www.nimblux.xyz/gallery" },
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
