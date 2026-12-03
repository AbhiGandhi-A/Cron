export type GuestMailbox = {
  publicAddress: string;
  expiresAt: string;
};

export type GuestMailboxResponse = {
  mailbox: GuestMailbox | null;
  configured: boolean;
};

export type GuestInboxMessage = {
  _id: string;
  from: string;
  subject: string;
  receivedAt: string;
  isRead: boolean;
};

export type GuestInboxResponse = {
  messages: GuestInboxMessage[];
};

export type GuestMessageDetail = GuestInboxMessage & {
  to: string;
  textBody?: string | null;
  sanitizedHtmlBody?: string | null;
  attachments?: { filename: string; contentType: string; size: number }[];
};

export const GUEST_MAILBOX_KEY = "/api/guest-mail";
export const GUEST_INBOX_KEY = "/api/guest-mail/messages";

export async function fetchJson<T>(url: string): Promise<T> {
  const res = await fetch(url, { cache: "no-store" });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error || "Request failed");
  return body as T;
}
