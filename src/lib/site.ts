export const SITE_NAME = "CronJob.site";

export const PROD_URL = "https://cronjobs.site";
const ACTIVE_URL = "https://cronjobfree.vercel.app";

export function getSiteUrl(): string {
  const value =
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.NEXTAUTH_URL ||
    ACTIVE_URL;
  return value.replace(
    /^https:\/\/cron-job-free\.vercel\.app(?=\/|$)/i,
    "https://cronjobfree.vercel.app",
  );
}
