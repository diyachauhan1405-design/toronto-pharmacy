import type { MetadataRoute } from "next";
import { services } from "@/config/services";
import { siteUrl } from "@/config/pharmacy";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  const pages = ["/", "/services/", "/book/", "/contact/", "/privacy/", "/terms/", ...services.map((s) => `/services/${s.slug}/`)];
  return pages.map((p) => ({ url: `${siteUrl}${p}`, changeFrequency: "monthly", priority: p === "/" ? 1 : 0.7 }));
}
