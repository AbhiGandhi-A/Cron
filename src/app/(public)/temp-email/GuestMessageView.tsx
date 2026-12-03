"use client";

import { useEffect, useState } from "react";
import useSWR from "swr";
import { GUEST_INBOX_KEY, fetchJson, type GuestMessageDetail } from "./api";

type GuestMessageViewProps = {
  messageId: string;
  onClose: () => void;
  onDelete: () => void;
};

type GuestMessageResponse = { message: GuestMessageDetail };
type BodyView = "html" | "text";

// Email HTML runs in a sandboxed frame with no scripts, forms, or access to the
// app. Links open in a new tab through the base target.
const EMAIL_FRAME_SANDBOX = "allow-popups allow-popups-to-escape-sandbox";

function decodeQuotedPrintable(value: string): string {
  if ((value.match(/=[\da-f]{2}/gi)?.length ?? 0) < 2) return value;

  const source = value.replace(/=(?:\r\n|\n)/g, "");
  const bytes: number[] = [];
  for (let index = 0; index < source.length;) {
    const hex = source.slice(index + 1, index + 3);
    if (source[index] === "=" && /^[\da-f]{2}$/i.test(hex)) {
      bytes.push(Number.parseInt(hex, 16));
      index += 3;
    } else {
      const codePoint = source.codePointAt(index)!;
      bytes.push(...new TextEncoder().encode(String.fromCodePoint(codePoint)));
      index += codePoint > 0xffff ? 2 : 1;
    }
  }
  return new TextDecoder().decode(new Uint8Array(bytes));
}

function buildEmailDocument(html: string): string {
  const decodedHtml = decodeQuotedPrintable(html);
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><base target="_blank"><style>body{margin:16px;font-family:Arial,Helvetica,sans-serif;color:#111827;line-height:1.5;word-break:break-word}img{max-width:100%;height:auto}</style></head><body>${decodedHtml}</body></html>`;
}

export default function GuestMessageView({ messageId, onClose, onDelete }: GuestMessageViewProps) {
  const { data, error, isLoading } = useSWR<GuestMessageResponse>(
    `${GUEST_INBOX_KEY}/${messageId}`,
    fetchJson<GuestMessageResponse>
  );
  const [requestedView, setRequestedView] = useState<BodyView | null>(null);

  const message = data?.message;
  const hasHtml = Boolean(message?.sanitizedHtmlBody);
  const view: BodyView = requestedView ?? (hasHtml ? "html" : "text");
  const showHtml = view === "html" && hasHtml;

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div aria-hidden="true" onClick={onClose} className="absolute inset-0 bg-gray-900/40 backdrop-blur-sm" />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="guest-message-title"
        className="relative flex max-h-[90vh] w-full max-w-3xl flex-col rounded-2xl border border-gray-100 bg-white shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4 border-b border-gray-100 px-6 py-4">
          <h2 id="guest-message-title" className="min-w-0 text-lg font-bold text-gray-900 break-words">
            {message?.subject || "(no subject)"}
          </h2>
          <div className="flex shrink-0 gap-2">
            <button
              type="button"
              onClick={onDelete}
              className="px-3 py-1.5 text-sm font-semibold rounded-lg border border-red-200 text-red-600 hover:bg-red-50 transition-colors"
            >
              Delete
            </button>
            <button
              type="button"
              onClick={onClose}
              autoFocus
              className="px-3 py-1.5 text-sm font-semibold rounded-lg border border-gray-200 text-gray-700 hover:bg-gray-100 transition-colors"
            >
              Close
            </button>
          </div>
        </div>

        {message && (
          <dl className="space-y-1.5 border-b border-gray-100 px-6 py-4 text-sm">
            <div className="flex gap-2">
              <dt className="w-20 shrink-0 text-gray-400">From</dt>
              <dd className="min-w-0 break-words text-gray-800">{message.from || "Unknown"}</dd>
            </div>
            <div className="flex gap-2">
              <dt className="w-20 shrink-0 text-gray-400">To</dt>
              <dd className="min-w-0 break-words text-gray-800">{message.to || "-"}</dd>
            </div>
            <div className="flex gap-2">
              <dt className="w-20 shrink-0 text-gray-400">Received</dt>
              <dd className="text-gray-800">{new Date(message.receivedAt).toLocaleString()}</dd>
            </div>
          </dl>
        )}

        {message && hasHtml && (
          <div className="flex gap-2 px-6 pt-4">
            <button
              type="button"
              aria-pressed={view === "html"}
              onClick={() => setRequestedView("html")}
              className={`px-3 py-1.5 text-sm font-semibold rounded-lg transition-colors ${
                view === "html" ? "bg-brand-50 text-brand-700" : "text-gray-500 hover:text-gray-800"
              }`}
            >
              HTML
            </button>
            <button
              type="button"
              aria-pressed={view === "text"}
              onClick={() => setRequestedView("text")}
              className={`px-3 py-1.5 text-sm font-semibold rounded-lg transition-colors ${
                view === "text" ? "bg-brand-50 text-brand-700" : "text-gray-500 hover:text-gray-800"
              }`}
            >
              Text
            </button>
          </div>
        )}

        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-4">
          {isLoading && <p className="text-sm text-gray-500">Loading message...</p>}
          {error && (
            <p role="alert" className="text-sm text-red-600">
              This message could not be loaded.
            </p>
          )}

          {message && showHtml && (
            <iframe
              title={`HTML content of ${message.subject || "email"}`}
              sandbox={EMAIL_FRAME_SANDBOX}
              srcDoc={buildEmailDocument(message.sanitizedHtmlBody ?? "")}
              className="h-[55vh] w-full rounded-lg border border-gray-200 bg-white"
            />
          )}

          {message && !showHtml && (
            <pre className="whitespace-pre-wrap break-words font-sans text-sm leading-relaxed text-gray-800">
              {message.textBody || "(no plain text content)"}
            </pre>
          )}

          {message && message.attachments && message.attachments.length > 0 && (
            <div className="mt-6">
              <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-gray-400">Attachments</h3>
              <ul className="space-y-2">
                {message.attachments.map((attachment) => (
                  <li
                    key={attachment.filename}
                    className="rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-gray-800"
                  >
                    {attachment.filename}
                    <span className="ml-2 text-xs text-gray-400">{attachment.contentType}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-xs text-gray-400">
                Attachments are listed for reference only and are not opened automatically.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
