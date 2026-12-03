import { cookies } from "next/headers";
import type { Types } from "mongoose";
import connectDb from "@/lib/mongodb";
import { TemporaryEmail, TemporaryMailbox } from "@/lib/models";
import { logError } from "@/lib/security-core";
import { getEmailReceiver } from "./provider";
import { createMailbox, deleteMailbox, isUsingCloudflare, workerFetch } from "./bridge";
import { generateMailboxId, generateMailboxToken, getTempMailDomain, hashMailboxToken } from "./token";

export const GUEST_MAILBOX_TTL_MS = 24 * 60 * 60 * 1000;
export const GUEST_COOKIE_NAME = "guest_mailbox";

const GUEST_OWNER_PREFIX = "guest:";
const MAILBOX_TOKEN_PATTERN = /^[0-9a-f]{64}$/;

export interface GuestSession {
  ownerId: string;
  mailboxToken: string;
  publicAddress: string;
  expiresAt: Date;
}

type MailboxRecord = { _id: Types.ObjectId; providerMailboxId: string | null };

function guestOwnerIdFor(mailboxToken: string): string {
  return `${GUEST_OWNER_PREFIX}${hashMailboxToken(mailboxToken)}`;
}

export function isGuestMailAvailable(): boolean {
  return isUsingCloudflare() || getEmailReceiver().isConfigured();
}

export async function readGuestMailboxToken(): Promise<string | null> {
  const token = (await cookies()).get(GUEST_COOKIE_NAME)?.value;
  return token && MAILBOX_TOKEN_PATTERN.test(token) ? token : null;
}

export async function createGuestMailbox(): Promise<GuestSession> {
  if (isUsingCloudflare()) {
    const mailboxToken = generateMailboxToken();
    const ownerId = guestOwnerIdFor(mailboxToken);
    const mailbox = await createMailbox(ownerId, mailboxToken);
    if (mailbox.mailboxToken !== mailboxToken || !Number.isFinite(mailbox.expiresAt.getTime()) || mailbox.expiresAt.getTime() > Date.now() + GUEST_MAILBOX_TTL_MS) {
      await deleteMailbox(ownerId);
      throw new Error("The temporary mail worker does not support guest sessions");
    }
    return { ownerId, mailboxToken, publicAddress: mailbox.publicAddress, expiresAt: mailbox.expiresAt };
  }

  await connectDb();
  await expireGuestMailboxes();

  const provider = getEmailReceiver();
  const publicAddress = `${generateMailboxId()}@${getTempMailDomain()}`;
  const mailboxToken = generateMailboxToken();
  const ownerId = guestOwnerIdFor(mailboxToken);
  const expiresAt = new Date(Date.now() + GUEST_MAILBOX_TTL_MS);

  let providerMailboxId: string | null = null;
  if (provider.isConfigured()) {
    try {
      const created = await provider.createMailbox(publicAddress);
      providerMailboxId = created.providerMailboxId;
    } catch (error) {
      logError("guest-mail", "Provider mailbox creation failed", error);
    }
  }

  await TemporaryMailbox.create({
    ownerId,
    publicAddress,
    mailboxTokenHash: hashMailboxToken(mailboxToken),
    providerMailboxId,
    status: "active",
    expiresAt,
  });

  return { ownerId, mailboxToken, publicAddress, expiresAt };
}

export async function resolveGuestSession(): Promise<GuestSession | null> {
  const mailboxToken = await readGuestMailboxToken();
  if (!mailboxToken) return null;

  if (isUsingCloudflare()) {
    const ownerId = guestOwnerIdFor(mailboxToken);
    const response = await workerFetch("/api/temp-mail/guest", {
      method: "POST",
      body: JSON.stringify({ ownerId, mailboxToken }),
    });
    if (response.status === 404) return null;
    if (!response.ok) throw new Error(`temp-mail worker guest lookup failed: ${response.status}`);
    const data = await response.json() as { mailbox: { publicAddress: string; expiresAt: string } };
    return { ownerId, mailboxToken, publicAddress: data.mailbox.publicAddress, expiresAt: new Date(data.mailbox.expiresAt) };
  }

  await connectDb();
  const mailbox = await TemporaryMailbox.findOne({
    ownerId: guestOwnerIdFor(mailboxToken),
    status: "active",
  }).lean();
  if (!mailbox) return null;

  if (mailbox.expiresAt.getTime() <= Date.now()) {
    await retireMailbox(mailbox);
    return null;
  }

  return {
    ownerId: guestOwnerIdFor(mailboxToken),
    mailboxToken,
    publicAddress: mailbox.publicAddress,
    expiresAt: mailbox.expiresAt,
  };
}

export async function deleteGuestMailbox(mailboxToken: string): Promise<boolean> {
  if (isUsingCloudflare()) return deleteMailbox(guestOwnerIdFor(mailboxToken));

  await connectDb();
  const mailbox = await TemporaryMailbox.findOne({
    ownerId: guestOwnerIdFor(mailboxToken),
    status: "active",
  }).lean();
  if (!mailbox) return false;

  await retireMailbox(mailbox);
  return true;
}

// Retired mailboxes use the "deleted" status, which the shared ownership check
// never revives, so an expired guest address cannot be reactivated.
async function retireMailbox(mailbox: MailboxRecord): Promise<void> {
  const provider = getEmailReceiver();
  if (provider.isConfigured() && mailbox.providerMailboxId) {
    try {
      await provider.deleteMailbox(mailbox.providerMailboxId);
    } catch (error) {
      logError("guest-mail", "Provider mailbox deletion failed", error);
    }
  }

  await TemporaryMailbox.updateOne(
    { _id: mailbox._id },
    { $set: { status: "deleted", deletedAt: new Date() } }
  );
  await TemporaryEmail.deleteMany({ mailboxId: mailbox._id });
}

async function expireGuestMailboxes(): Promise<void> {
  try {
    const stale = await TemporaryMailbox.find({
      ownerId: { $regex: `^${GUEST_OWNER_PREFIX}` },
      status: "active",
      expiresAt: { $lte: new Date() },
    }).lean();

    for (const mailbox of stale) {
      await retireMailbox(mailbox);
    }
  } catch (error) {
    logError("guest-mail", "Failed to expire guest mailboxes", error);
  }
}
