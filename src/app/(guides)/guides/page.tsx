import type { Metadata } from "next";
import Link from "next/link";
import { PROD_URL } from "@/lib/site";

export const metadata: Metadata = {
  title: "Cron Job Guides: Schedules, Syntax and Troubleshooting",
  description:
    "Practical guides for running HTTP cron jobs reliably: cron expression syntax with examples, and how to troubleshoot failed scheduled requests.",
  alternates: { canonical: `${PROD_URL}/guides` },
};

const guides = [
  {
    href: "/guides/response-validation",
    title: "Test an HTTP health check before scheduling it",
    summary:
      "Compare five sample responses, catch false positives and decide when a body pattern is enough to check your endpoint.",
  },
  {
    href: "/guides/cron-expression-guide",
    title: "Cron expression guide",
    summary:
      "How the five cron fields work, which special characters to use, and worked examples for common schedules such as weekdays at 9 AM or every 15 minutes.",
  },
  {
    href: "/guides/troubleshooting-cron-jobs",
    title: "Troubleshooting failed cron jobs",
    summary:
      "What to check when a scheduled HTTP request fails: status codes, response pattern checks, timeouts, authentication headers and idempotent endpoints.",
  },
];

export default function GuidesPage() {
  return (
    <div className="bg-white">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <nav aria-label="Breadcrumb" className="text-sm text-gray-500">
          <Link href="/" className="hover:text-gray-900">
            Home
          </Link>
          <span className="mx-2" aria-hidden="true">/</span>
          <span className="text-gray-900">Guides</span>
        </nav>

        <h1 className="mt-6 text-3xl sm:text-4xl font-extrabold tracking-tight text-gray-900">
          Cron job guides
        </h1>
        <p className="mt-4 text-lg text-gray-600 leading-relaxed">
          Reference articles for scheduling HTTP cron jobs, reading cron
          expressions and diagnosing failed runs.
        </p>

        <ul className="mt-10 space-y-6">
          {guides.map((guide) => (
            <li key={guide.href}>
              <Link
                href={guide.href}
                className="block rounded-2xl border border-gray-200 bg-white p-6 hover:border-brand-200 hover:bg-brand-50/40"
              >
                <h2 className="text-xl font-bold text-gray-900">{guide.title}</h2>
                <p className="mt-2 text-gray-600 leading-relaxed">{guide.summary}</p>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
