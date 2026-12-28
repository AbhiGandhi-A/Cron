import type { Metadata } from "next";
import Link from "next/link";
import { PROD_URL } from "@/lib/site";

export const metadata: Metadata = {
  title: "Troubleshooting Failed Cron Jobs: Status Codes, Timeouts and Checks",
  description:
    "Step-by-step checks for failed HTTP cron jobs, covering 4xx and 5xx responses, response pattern checks, timeouts, authentication headers and duplicate runs.",
  alternates: { canonical: `${PROD_URL}/guides/troubleshooting-cron-jobs` },
};

const causes = [
  {
    title: "4xx response (client error)",
    body: "The request reached your server but was rejected. Confirm the URL, HTTP method, and query parameters match the route your server expects. A 401 or 403 usually means a missing or expired token in the headers. A 404 usually means the path is wrong.",
  },
  {
    title: "5xx response (server error)",
    body: "Your endpoint crashed or returned an internal error. Open the run in the job logs, read the response body, and check your server logs at the same timestamp. Fix the endpoint first; the scheduler is working correctly when it reports a 5xx.",
  },
  {
    title: "Response pattern did not match",
    body: "When body validation is enabled, the response must match your regular expression. If the job fails with a 200 status, compare the pattern with the exact text in a real response. Dynamic values such as timestamps or request IDs should not be part of the pattern.",
  },
  {
    title: "Timeout",
    body: "The endpoint did not respond in time. Long-running work should be moved out of the request: accept the request, return a 202 Accepted quickly, and process the work in a queue or background task.",
  },
];

const checklist = [
  "Open the failed run and read the status code and response body.",
  "Call the same URL with the same method, headers and query string from a terminal or the API tester.",
  "Confirm the expected status code and body pattern in the job settings still match the endpoint.",
  "Store secrets such as API tokens in headers, not in the URL, because URLs are stored in logs.",
  "Make the endpoint idempotent so a repeated run does not create duplicate records or charges.",
  "Use a webhook test URL to capture the exact request your job sends before pointing it at production.",
];

export default function TroubleshootingPage() {
  return (
    <article className="bg-white">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <nav aria-label="Breadcrumb" className="text-sm text-gray-500">
          <Link href="/" className="hover:text-gray-900">
            Home
          </Link>
          <span className="mx-2" aria-hidden="true">/</span>
          <Link href="/guides" className="hover:text-gray-900">
            Guides
          </Link>
          <span className="mx-2" aria-hidden="true">/</span>
          <span className="text-gray-900">Troubleshooting cron jobs</span>
        </nav>

        <h1 className="mt-6 text-3xl sm:text-4xl font-extrabold tracking-tight text-gray-900 text-balance">
          Troubleshooting failed cron jobs
        </h1>
        <p className="mt-4 text-lg text-gray-600 leading-relaxed">
          A scheduled HTTP request can fail for reasons on either side of the
          connection. The response status, the body and the time it took usually
          point to the cause within a few minutes.
        </p>

        <section className="mt-12">
          <h2 className="text-2xl font-bold text-gray-900">Common causes</h2>
          <div className="mt-6 space-y-6">
            {causes.map((cause) => (
              <div key={cause.title} className="rounded-2xl border border-gray-200 p-6">
                <h3 className="text-lg font-bold text-gray-900">{cause.title}</h3>
                <p className="mt-2 text-gray-600 leading-relaxed">{cause.body}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="mt-12">
          <h2 className="text-2xl font-bold text-gray-900">Checklist before you change the schedule</h2>
          <p className="mt-3 text-gray-600 leading-relaxed">
            Changing how often a job runs does not fix a broken endpoint. Work
            through these checks first.
          </p>
          <ol className="mt-4 list-decimal pl-5 space-y-3 text-gray-600 leading-relaxed">
            {checklist.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ol>
        </section>

        <section className="mt-12">
          <h2 className="text-2xl font-bold text-gray-900">Avoiding duplicate runs</h2>
          <p className="mt-3 text-gray-600 leading-relaxed">
            Retries and overlapping schedules can call the same endpoint more
            than once. Design jobs so that repeating a request is safe: use an
            idempotency key, check whether the work already happened before
            doing it, and keep side effects such as emails or payments behind a
            single guarded step.
          </p>
        </section>

        <section className="mt-12 rounded-2xl border border-gray-200 bg-gray-50 p-6">
          <h2 className="text-xl font-bold text-gray-900">Related reading</h2>
          <p className="mt-2 text-gray-600 leading-relaxed">
            If a run fails with HTTP 200,{" "}
            <Link href="/guides/response-validation" className="font-semibold text-brand-600 hover:text-brand-700">
              test your response pattern against sample responses
            </Link>
            . If you are not sure the schedule itself is right, read the{" "}
            <Link href="/guides/cron-expression-guide" className="font-semibold text-brand-600 hover:text-brand-700">
              cron expression guide
            </Link>
            .
          </p>
        </section>
      </div>
    </article>
  );
}
