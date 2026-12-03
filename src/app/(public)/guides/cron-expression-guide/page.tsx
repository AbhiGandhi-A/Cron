import type { Metadata } from "next";
import Link from "next/link";
import { PROD_URL } from "@/lib/site";

export const metadata: Metadata = {
  title: "Cron Expression Guide: Syntax, Special Characters and Examples",
  description:
    "Learn the five-field cron expression format, the special characters *, ,, -, and /, and see examples for common HTTP cron job schedules.",
  alternates: { canonical: `${PROD_URL}/guides/cron-expression-guide` },
};

const fields = [
  { name: "Minute", allowed: "0-59" },
  { name: "Hour", allowed: "0-23 (24-hour clock)" },
  { name: "Day of month", allowed: "1-31" },
  { name: "Month", allowed: "1-12 (or JAN-DEC)" },
  { name: "Day of week", allowed: "0-6, where 0 is Sunday (or SUN-SAT)" },
];

const specialCharacters = [
  { symbol: "*", meaning: "Any value. * in the hour field means every hour." },
  { symbol: ",", meaning: "A list of values. 8,20 means 8 and 20." },
  { symbol: "-", meaning: "A range of values. 1-5 means 1 through 5." },
  { symbol: "/", meaning: "A step. */10 means every 10 units, starting at the first allowed value." },
];

const examples = [
  { expression: "*/5 * * * *", meaning: "Every 5 minutes" },
  { expression: "0 * * * *", meaning: "At minute 0 of every hour" },
  { expression: "0 12 * * *", meaning: "Every day at 12:00" },
  { expression: "0 9 * * 1-5", meaning: "At 09:00 on Monday through Friday" },
  { expression: "15 8,20 * * *", meaning: "At 08:15 and 20:15 every day" },
  { expression: "30 2 1 * *", meaning: "At 02:30 on the first day of every month" },
  { expression: "0 0 * * 0", meaning: "At midnight every Sunday" },
];

export default function CronExpressionGuidePage() {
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
          <span className="text-gray-900">Cron expression guide</span>
        </nav>

        <h1 className="mt-6 text-3xl sm:text-4xl font-extrabold tracking-tight text-gray-900 text-balance">
          Cron expression guide: syntax, special characters and examples
        </h1>
        <p className="mt-4 text-lg text-gray-600 leading-relaxed">
          A cron expression tells a scheduler when to run a task. Cron Job Free
          uses the standard five-field format, so the same expression you would
          use in a Linux crontab works for your HTTP cron jobs.
        </p>

        <section className="mt-12">
          <h2 className="text-2xl font-bold text-gray-900">The five fields</h2>
          <p className="mt-3 text-gray-600 leading-relaxed">
            An expression has five space-separated fields, read from left to
            right. The job runs when every field matches the current time.
          </p>
          <div className="mt-6 overflow-x-auto rounded-xl border border-gray-200">
            <table className="w-full text-left text-sm">
              <thead className="bg-gray-50 text-gray-700">
                <tr>
                  <th scope="col" className="px-4 py-3 font-semibold">Field</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Allowed values</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {fields.map((field) => (
                  <tr key={field.name}>
                    <th scope="row" className="px-4 py-3 font-medium text-gray-900">{field.name}</th>
                    <td className="px-4 py-3 text-gray-600">{field.allowed}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="mt-12">
          <h2 className="text-2xl font-bold text-gray-900">Special characters</h2>
          <ul className="mt-4 space-y-3">
            {specialCharacters.map((item) => (
              <li key={item.symbol} className="flex gap-4">
                <code className="shrink-0 rounded-md bg-gray-100 px-2 py-1 font-mono text-sm text-gray-900">
                  {item.symbol}
                </code>
                <span className="text-gray-600 leading-relaxed">{item.meaning}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="mt-12">
          <h2 className="text-2xl font-bold text-gray-900">Common schedules</h2>
          <div className="mt-6 overflow-x-auto rounded-xl border border-gray-200">
            <table className="w-full text-left text-sm">
              <thead className="bg-gray-50 text-gray-700">
                <tr>
                  <th scope="col" className="px-4 py-3 font-semibold">Expression</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Runs</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {examples.map((example) => (
                  <tr key={example.expression}>
                    <td className="px-4 py-3">
                      <code className="font-mono text-gray-900">{example.expression}</code>
                    </td>
                    <td className="px-4 py-3 text-gray-600">{example.meaning}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="mt-12">
          <h2 className="text-2xl font-bold text-gray-900">Day of month and day of week</h2>
          <p className="mt-3 text-gray-600 leading-relaxed">
            When both the day-of-month and day-of-week fields are restricted, most
            cron implementations run the job when either field matches. For
            example, <code className="font-mono text-gray-900">0 9 1 * 1</code>{" "}
            runs at 09:00 on the 1st of the month and also at 09:00 every Monday.
            If you only want one condition, set the other field to{" "}
            <code className="font-mono text-gray-900">*</code>.
          </p>
        </section>

        <section className="mt-12">
          <h2 className="text-2xl font-bold text-gray-900">Time zones and daylight saving</h2>
          <p className="mt-3 text-gray-600 leading-relaxed">
            Cron expressions are evaluated in the time zone you choose for the job,
            not in the time zone of the server. Pick the zone that matches the
            clock you care about, such as your office or your customer&apos;s
            region. Around daylight saving changes, a local time can be skipped or
            repeated, so avoid scheduling critical work between 01:00 and 03:00 in
            zones that change clocks.
          </p>
        </section>

        <section className="mt-12">
          <h2 className="text-2xl font-bold text-gray-900">Tips for writing schedules</h2>
          <ul className="mt-4 list-disc pl-5 space-y-3 text-gray-600 leading-relaxed">
            <li>Start from a plain-language description, then translate it field by field.</li>
            <li>Avoid stacking every job on the same minute, such as 0 0 * * *, if many of them call the same service.</li>
            <li>Use a short interval while testing, then increase it once the response checks pass.</li>
            <li>Check the next few run times before you rely on a new schedule.</li>
          </ul>
        </section>

        <section className="mt-12 rounded-2xl border border-gray-200 bg-gray-50 p-6">
          <h2 className="text-xl font-bold text-gray-900">Related reading</h2>
          <p className="mt-2 text-gray-600 leading-relaxed">
            If a scheduled request keeps failing even though the expression is
            correct, see{" "}
            <Link href="/guides/troubleshooting-cron-jobs" className="font-semibold text-brand-600 hover:text-brand-700">
              troubleshooting failed cron jobs
            </Link>
            .
          </p>
        </section>
      </div>
    </article>
  );
}
