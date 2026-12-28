import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Test an HTTP health check before scheduling it",
  description: "Configure status and body checks in CronJob.site and test five responses, including a login page and a misleading success message.",
  alternates: { canonical: "/guides/response-validation" },
};

const examples = [
  [200, '{"ready":true}', "Pass", "Both checks match."],
  [200, '{"ready": false}', "Fail", "The service is still starting."],
  [200, "<html>Sign in</html>", "Fail", "A login page has no readiness field."],
  [503, '{"ready":true}', "Fail", "The status check fails first."],
  [200, '{"ready":false,"cache":{"ready":true}}', "Pass", "The nested value matches by mistake."],
];

export default function ResponseValidationGuide() {
  return (
    <article className="max-w-3xl mx-auto px-4 sm:px-6 py-16 space-y-5 leading-relaxed text-gray-700">
      <Link className="text-brand-700 underline" href="/guides">Cron job guides</Link>
      <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-gray-900">
        Test an HTTP health check before scheduling it
      </h1>
      <p>
        A server can answer requests while its database is still warming up.
        If your users need the database to place orders, a useful check asks
        whether the checkout service can read from it. Start with a read-only
        endpoint that reports this condition as a boolean called <code>ready</code>.
      </p>
      <h2 className="text-2xl font-bold text-gray-900">Set up a test job</h2>
      <p>
        Use the API tester to send GET to your staging endpoint. Inspect the
        raw body. If you see <code>{'{"ready": true}'}</code>, create a job
        with the same URL, method and required headers. Enable response
        validation and enter these two values.
      </p>
      <dl className="bg-gray-50 rounded-xl p-5">
        <dt className="font-semibold">Expected Status Code</dt>
        <dd><code>200</code></dd>
        <dt className="font-semibold mt-3">Expected Body Pattern (regex)</dt>
        <dd><code>{String.raw`"ready"\s*:\s*true\b`}</code></dd>
      </dl>
      <p>
        Paste the pattern without surrounding slashes. Each <code>{String.raw`\s*`}</code> allows
        optional whitespace. The final word boundary prevents a match on
        <code> trueish</code>. A quoted string like <code>&quot;true&quot;</code> also fails.
      </p>
      <h2 className="text-2xl font-bold text-gray-900">Check the execution log</h2>
      <p>
        Have a staging route return each sample in turn. Run the job once per
        sample and compare the recorded result with the table. Leave the
        production service running throughout the test.
      </p>
      <table className="w-full text-left text-sm">
        <caption className="text-left pb-3 font-semibold">Expected outcomes with both checks enabled</caption>
        <thead><tr><th scope="col">HTTP response</th><th scope="col">Job result</th></tr></thead>
        <tbody>
          {examples.map(([status, body, result, reason]) => (
            <tr key={reason} className="border-t border-gray-200 align-top">
              <td className="py-3 pr-4 w-1/2">{status}<code className="block break-all">{body}</code></td>
              <td className="py-3"><strong>{result}</strong> · {reason}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <h2 className="text-2xl font-bold text-gray-900">Fix the misleading pass</h2>
      <p>
        The last response says the cache is ready while checkout is down.
        CronJob.site searches the response text for a match anywhere. It
        cannot tell which JSON object owns a field. Searching for the first
        occurrence would also be fragile because field order can change.
      </p>
      <p>
        Compute checkout readiness on the server and give the job a small
        response with a single field. Keep detailed diagnostics on a separate
        route. For a one-field response, use
        {" "}<code className="break-all">{String.raw`^\s*\{\s*"ready"\s*:\s*true\s*\}\s*$`}</code>.
        The anchors require the entire body to match. Repeat the last test
        and verify that the job now fails. Adding any extra field will also
        fail this stricter check.
      </p>
      <p>
        If your endpoint already returns 503 whenever checkout is unavailable
        and an empty 204 when ready, set the expected status to 204 and leave
        the pattern blank. An empty body cannot match the readiness field.
      </p>
      <Link className="inline-block text-brand-700 underline" href="/guides/troubleshooting-cron-jobs">
        Troubleshoot timeouts and unexpected status codes
      </Link>
    </article>
  );
}
