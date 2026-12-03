import type { MetadataRoute } from "next";
import { PROD_URL } from "@/lib/site";

const SITE_URL = PROD_URL;

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  const publicRoutes = [
    { path: "/", lastModified: now, changeFrequency: "daily", priority: 1 },
    { path: "/about", lastModified: now, changeFrequency: "monthly", priority: 0.7 },
    { path: "/contact", lastModified: now, changeFrequency: "monthly", priority: 0.6 },
    { path: "/privacy", lastModified: now, changeFrequency: "yearly", priority: 0.3 },
    { path: "/terms", lastModified: now, changeFrequency: "yearly", priority: 0.3 },
    { path: "/cookie-policy", lastModified: now, changeFrequency: "yearly", priority: 0.2 },
    { path: "/temp-email", lastModified: now, changeFrequency: "daily", priority: 0.8 },
    { path: "/guides", lastModified: now, changeFrequency: "monthly", priority: 0.7 },
    { path: "/guides/cron-expression-guide", lastModified: now, changeFrequency: "monthly", priority: 0.6 },
    { path: "/guides/troubleshooting-cron-jobs", lastModified: now, changeFrequency: "monthly", priority: 0.6 },
  ] as const;

  return publicRoutes.map((route) => ({
    url: `${SITE_URL}${route.path}`,
    lastModified: route.lastModified,
    changeFrequency: route.changeFrequency,
    priority: route.priority,
  }));
}
