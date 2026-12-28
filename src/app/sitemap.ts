import type { MetadataRoute } from "next";
import { PROD_URL } from "@/lib/site";

const SITE_URL = PROD_URL;

export default function sitemap(): MetadataRoute.Sitemap {
  const publicRoutes = [
    { path: "/", changeFrequency: "daily", priority: 1 },
    { path: "/about", changeFrequency: "monthly", priority: 0.7 },
    { path: "/contact", changeFrequency: "monthly", priority: 0.6 },
    { path: "/privacy", changeFrequency: "yearly", priority: 0.3 },
    { path: "/terms", changeFrequency: "yearly", priority: 0.3 },
    { path: "/cookie-policy", changeFrequency: "yearly", priority: 0.2 },
    { path: "/temp-email", changeFrequency: "daily", priority: 0.8 },
    { path: "/guides", changeFrequency: "monthly", priority: 0.7 },
    { path: "/guides/response-validation", changeFrequency: "monthly", priority: 0.6 },
    { path: "/guides/cron-expression-guide", changeFrequency: "monthly", priority: 0.6 },
    { path: "/guides/troubleshooting-cron-jobs", changeFrequency: "monthly", priority: 0.6 },
  ] as const;

  return publicRoutes.map((route) => ({
    url: `${SITE_URL}${route.path}`,
    changeFrequency: route.changeFrequency,
    priority: route.priority,
  }));
}
