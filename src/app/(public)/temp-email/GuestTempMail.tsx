"use client";

import { useState } from "react";
import Link from "next/link";
import useSWR from "swr";
import GuestInbox from "./GuestInbox";
import GuestMessageView from "./GuestMessageView";
import {
  GUEST_INBOX_KEY,
  GUEST_MAILBOX_KEY,
  fetchJson,
  type GuestInboxMessage,
  type GuestInboxResponse,
  type GuestMailboxResponse,
} from "./api";

const INBOX_REFRESH_MS = 20_000;

export default function GuestTempMail() {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [pending, setPending] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const mailboxState = useSWR<GuestMailboxResponse>(GUEST_MAILBOX_KEY, fetchJson<GuestMailboxResponse>);
  const mailbox = mailboxState.data?.mailbox ?? null;
  const configured = mailboxState.data?.configured ?? true;

  const inboxState = useSWR<GuestInboxResponse>(
    mailbox ? GUEST_INBOX_KEY : null,
    fetchJson<GuestInboxResponse>,
    { refreshInterval: INBOX_REFRESH_MS }
  );

  async function changeAddress(request: () => Promise<Response>, failureMessage: string) {
    setPending(true);
    setActionError(null);
    try {
      const res = await request();
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || failureMessage);
      await mailboxState.mutate();
      await inboxState.mutate();
    } catch (error) {
      setActionError(error instanceof Error ? error.message : failureMessage);
    } finally {
      setPending(false);
    }
  }

  function createAddress() {
    setSelectedId(null);
    return changeAddress(() => fetch(GUEST_MAILBOX_KEY, { method: "POST" }), "Could not create a temporary email");
  }

  function deleteAddress() {
    setSelectedId(null);
    return changeAddress(() => fetch(GUEST_MAILBOX_KEY, { method: "DELETE" }), "Could not delete this address");
  }

  async function copyAddress() {
    if (!mailbox) return;
    try {
      await navigator.clipboard.writeText(mailbox.publicAddress);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setActionError("Copy failed. Select the address and copy it manually.");
    }
  }

  function openMessage(message: GuestInboxMessage) {
    setSelectedId(message._id);
    if (message.isRead) return;
    void fetch(`${GUEST_INBOX_KEY}/${message._id}/read`, { method: "POST" }).finally(() => inboxState.mutate());
  }

  async function deleteMessage(id: string) {
    setSelectedId(null);
    await fetch(`${GUEST_INBOX_KEY}/${id}`, { method: "DELETE" }).catch(() => null);
    await inboxState.mutate();
  }

  const expiresAt = mailbox ? new Date(mailbox.expiresAt).toLocaleString() : null;

  return (
    <section aria-labelledby="guest-mail-heading" className="w-full max-w-3xl mx-auto">
      <h2 id="guest-mail-heading" className="sr-only">
        Temporary email inbox
      </h2>

      <div className="bg-white rounded-2xl border border-gray-200 shadow-sm">
        <div className="p-6 sm:p-8">
          {mailboxState.isLoading && <p className="text-sm text-gray-500">Loading your temporary email...</p>}

          {!mailboxState.isLoading && mailboxState.error && (
            <div className="text-center py-4">
              <p role="alert" className="text-sm text-gray-600 mb-4">
                We could not load your temporary email.
              </p>
              <button
                type="button"
                onClick={() => void mailboxState.mutate()}
                className="px-5 py-2.5 bg-brand-600 text-white text-sm font-semibold rounded-xl hover:bg-brand-700 transition-colors"
              >
                Try again
              </button>
            </div>
          )}

          {!mailboxState.isLoading && !mailboxState.error && !configured && (
            <p className="text-sm text-gray-600 text-center py-4">
              Temporary email is not available right now. Please check back later.
            </p>
          )}

          {!mailboxState.isLoading && !mailboxState.error && configured && !mailbox && (
            <div className="text-center py-4">
              <p className="text-sm text-gray-600 mb-5">
                Create a disposable address and use it to receive a message. No account needed.
              </p>
              <button
                type="button"
                onClick={() => void createAddress()}
                disabled={pending}
                className="px-6 py-3 bg-brand-600 text-white text-sm font-semibold rounded-xl hover:bg-brand-700 disabled:opacity-50 shadow-sm transition-colors"
              >
                {pending ? "Creating..." : "Create temporary email"}
              </button>
            </div>
          )}

          {mailbox && (
            <>
              <div className="flex flex-col sm:flex-row sm:items-center gap-3 rounded-xl border border-gray-200 bg-gray-50 p-4">
                <p className="flex-1 min-w-0 break-all font-mono text-base text-gray-900">{mailbox.publicAddress}</p>
                <button
                  type="button"
                  onClick={() => void copyAddress()}
                  className="shrink-0 px-4 py-2 text-sm font-semibold rounded-lg bg-white border border-gray-200 text-gray-700 hover:bg-gray-100 transition-colors"
                >
                  {copied ? "Copied" : "Copy address"}
                </button>
              </div>

              <p className="mt-3 text-sm text-gray-500">
                Expires {expiresAt}. The address and its messages are deleted after that.
              </p>

              <div className="mt-5 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void inboxState.mutate()}
                  disabled={pending || inboxState.isValidating}
                  className="px-4 py-2 text-sm font-semibold rounded-xl bg-brand-600 text-white hover:bg-brand-700 disabled:opacity-50 transition-colors"
                >
                  Refresh inbox
                </button>
                <button
                  type="button"
                  onClick={() => void createAddress()}
                  disabled={pending}
                  className="px-4 py-2 text-sm font-semibold rounded-xl bg-white border border-gray-200 text-gray-700 hover:bg-gray-100 disabled:opacity-50 transition-colors"
                >
                  New address
                </button>
                <button
                  type="button"
                  onClick={() => void deleteAddress()}
                  disabled={pending}
                  className="px-4 py-2 text-sm font-semibold rounded-xl bg-white border border-red-200 text-red-600 hover:bg-red-50 disabled:opacity-50 transition-colors"
                >
                  Delete address
                </button>
              </div>
            </>
          )}

          {actionError && (
            <p role="alert" className="mt-4 text-sm text-red-600">
              {actionError}
            </p>
          )}
        </div>

        {mailbox && (
          <div className="border-t border-gray-100">
            <GuestInbox
              messages={inboxState.data?.messages}
              failed={Boolean(inboxState.error)}
              onOpen={openMessage}
            />
          </div>
        )}
      </div>

      <p className="mt-6 text-sm text-gray-600 text-center">
        Have an account? <Link href="/auth/login" className="font-semibold text-brand-700 underline underline-offset-2">Log in</Link> to manage temporary emails from your dashboard.
      </p>

      {selectedId && (
        <GuestMessageView
          messageId={selectedId}
          onClose={() => setSelectedId(null)}
          onDelete={() => void deleteMessage(selectedId)}
        />
      )}
    </section>
  );
}
