import { NextResponse } from "next/server";
import { enforceRateLimit, getClientIdentifier, logError } from "@/lib/security";
import {
  GUEST_COOKIE_NAME,
  GUEST_MAILBOX_TTL_MS,
  createGuestMailbox,
  deleteGuestMailbox,
  isGuestMailAvailable,
  readGuestMailboxToken,
  resolveGuestSession,
} from "@/lib/temp-mail/guest";

export const dynamic = "force-dynamic";

const CREATE_LIMIT_PER_HOUR = 10;

function guestCookieOptions(maxAge: number) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge,
  };
}

export async function POST(req: Request) {
  try {
    const limited = enforceRateLimit(
      `guest-mail:create:${getClientIdentifier(req)}`,
      CREATE_LIMIT_PER_HOUR,
      60 * 60_000
    );
    if (limited) return limited;

    if (!isGuestMailAvailable()) {
      return NextResponse.json({ error: "Email receiving is not configured" }, { status: 503 });
    }

    const previousToken = await readGuestMailboxToken();
    if (previousToken) await deleteGuestMailbox(previousToken);

    const session = await createGuestMailbox();
    const response = NextResponse.json(
      { mailbox: { publicAddress: session.publicAddress, expiresAt: session.expiresAt } },
      { status: 201 }
    );
    response.cookies.set(GUEST_COOKIE_NAME, session.mailboxToken, guestCookieOptions(GUEST_MAILBOX_TTL_MS / 1000));
    return response;
  } catch (error) {
    logError("guest-mail-create", "Failed to create guest mailbox", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function GET(req: Request) {
  try {
    const limited = enforceRateLimit(`guest-mail:get:${getClientIdentifier(req)}`, 120, 60_000);
    if (limited) return limited;

    const session = await resolveGuestSession();
    return NextResponse.json({
      mailbox: session ? { publicAddress: session.publicAddress, expiresAt: session.expiresAt } : null,
      configured: isGuestMailAvailable(),
    });
  } catch (error) {
    logError("guest-mail-get", "Failed to get guest mailbox", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const limited = enforceRateLimit(`guest-mail:delete:${getClientIdentifier(req)}`, 20, 60_000);
    if (limited) return limited;

    const mailboxToken = await readGuestMailboxToken();
    const deleted = mailboxToken ? await deleteGuestMailbox(mailboxToken) : false;

    const response = NextResponse.json({ deleted });
    response.cookies.set(GUEST_COOKIE_NAME, "", guestCookieOptions(0));
    return response;
  } catch (error) {
    logError("guest-mail-delete", "Failed to delete guest mailbox", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
