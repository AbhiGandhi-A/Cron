import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Providers } from "./providers";
import { SITE_NAME, PROD_URL } from "@/lib/site";

const BRAND_COLOR = "#2563eb";
const SITE_URL = PROD_URL;

const TITLE = `${SITE_NAME} | Free Cron Job Scheduler, API Tester & Webhook Monitor`;

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: BRAND_COLOR,
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: TITLE,
    template: `%s | ${SITE_NAME}`,
  },
  description:
    "Schedule HTTP cron jobs, test APIs, monitor webhooks, and check uptime with CronJob.site. Create scheduled requests, verify responses, and manage developer workflows in one dashboard.",
  applicationName: SITE_NAME,
  generator: "Next.js",
  referrer: "strict-origin-when-cross-origin",
  keywords: [
    "cron job scheduler",
    "online cron jobs",
    "HTTP cron jobs",
    "API tester",
    "webhook tester",
    "webhook monitoring",
    "uptime monitoring",
    "temporary email",
    "disposable email address",
  ],
  authors: [{ name: "Abhi Gandhi", url: SITE_URL }],
  creator: "Abhi Gandhi",
  publisher: SITE_NAME,
  category: "Developer Tools",
  formatDetection: { email: false, address: false, telephone: false },
  alternates: { canonical: "/" },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
  openGraph: {
    type: "website",
    url: SITE_URL,
    siteName: SITE_NAME,
    title: TITLE,
    description:
      "Schedule HTTP cron jobs, test APIs, monitor webhooks, and check uptime with CronJob.site.",
    images: [
      {
        url: "/opengraph-image.png",
        width: 1200,
        height: 630,
        alt: SITE_NAME,
      },
    ],
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description:
      "Schedule HTTP cron jobs, test APIs, monitor webhooks, and check uptime with CronJob.site.",
    images: ["/opengraph-image.png"],
  },
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/icon.svg", type: "image/svg+xml" },
    ],
    apple: [{ url: "/apple-icon.png", sizes: "180x180", type: "image/png" }],
  },
  other: {
    "msapplication-TileColor": BRAND_COLOR,
    "msapplication-tooltip": SITE_NAME,
    "apple-mobile-web-app-title": SITE_NAME,
    "mobile-web-app-capable": "yes",
  },
};

const structuredData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      name: SITE_NAME,
      url: SITE_URL,
      logo: `${SITE_URL}/icon.svg`,
      sameAs: [SITE_URL],
    },
    {
      "@type": "WebSite",
      name: SITE_NAME,
      alternateName: "cronjobs.site",
      url: SITE_URL,
    },
    {
      "@type": "SoftwareApplication",
      name: SITE_NAME,
      url: SITE_URL,
      applicationCategory: "DeveloperApplication",
      operatingSystem: "Web",
      featureList: [
        "Schedule recurring HTTP requests with cron expressions",
        "Trigger webhooks on a schedule",
        "Validate response status codes and body patterns",
        "Review cron job execution logs",
      ],
      description:
        "Free online cron job scheduler, API tester and webhook monitor. Schedule HTTP cron jobs, verify responses and monitor uptime.",
      author: { "@type": "Person", name: "Abhi Gandhi", url: SITE_URL },
      creator: { "@type": "Person", name: "Abhi Gandhi", url: SITE_URL },
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    },
    {
      "@type": "Person",
      name: "Abhi Gandhi",
      url: SITE_URL,
      description:
        "Developer and creator of CronJob.site (cronjobs.site), a free online cron job scheduler.",
    },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <meta
          name="google-site-verification"
          content="DBhmTd_4mP-WuudhZQY3IdCmE8cioysxJUbsBPxxkSM"
        />
        <meta name="author" content="Abhi Gandhi" />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
        />
      </head>
      <body className="antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
