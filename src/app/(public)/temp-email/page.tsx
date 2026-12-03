import type { Metadata } from "next";
import Link from "next/link";
import GuestTempMail from "./GuestTempMail";
import { PROD_URL } from "@/lib/site";

export const metadata: Metadata = {
  title: "Free Temporary Email Address for Sign-Ups",
  description:
    "Create a disposable email address for sign-ups and verification messages. Receive email in a temporary inbox without registering an account.",
  keywords: [
    "free temporary email",
    "disposable email address",
    "temporary inbox",
    "email for sign-up verification",
    "receive verification email online",
  ],
  alternates: { canonical: `${PROD_URL}/temp-email` },
  robots: { index: true, follow: true },
  openGraph: {
    type: "website",
    url: `${PROD_URL}/temp-email`,
    title: "Free Temporary Email Address for Sign-Ups | CronJob.site",
    description:
      "Create a disposable email address for sign-ups and verification messages. Receive email in a temporary inbox without registering an account.",
  },
  twitter: {
    card: "summary_large_image",
    title: "Free Temporary Email Address for Sign-Ups | CronJob.site",
    description:
      "Create a disposable email address for sign-ups and verification messages. Receive email in a temporary inbox without registering an account.",
  },
};

const steps = [
  "Create an address and copy it to the sign-up or verification form you need.",
  "Messages arrive in the inbox automatically. Open one to read it, including HTML formatting.",
  "After 24 hours the address and its messages are deleted. Create a new address anytime.",
];

export default function TempEmailPage() {
  return (
    <div className="px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
      <div className="max-w-3xl mx-auto text-center mb-10">
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-gray-900 text-balance">
          Free temporary email for 24 hours
        </h1>
        <p className="mt-3 text-base text-gray-600 text-pretty">
          Get a disposable inbox for sign-ups and verification emails. No account needed.
        </p>
      </div>

      <GuestTempMail />

      <section aria-labelledby="how-it-works" className="max-w-3xl mx-auto mt-14">
        <h2 id="how-it-works" className="text-xl font-bold text-gray-900 mb-4">
          How it works
        </h2>
        <ol className="space-y-3 text-sm text-gray-700 leading-relaxed list-decimal pl-5">
          {steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
        <p className="mt-6 text-sm text-gray-600">
          Have an account? <Link href="/auth/login" className="font-semibold text-brand-700 underline underline-offset-2">Log in</Link> to manage temporary emails from your dashboard.
        </p>
      </section>
    </div>
  );
}
