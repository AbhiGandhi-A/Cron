import { NextResponse } from "next/server";
import { enforceRateLimit, getClientIdentifier, logError, validatePaginationParams } from "@/lib/security";
import { listMessages } from "@/lib/temp-mail";
import { resolveGuestSession } from "@/lib/temp-mail/guest";

export async function GET(req: Request) {
  try {
    const limited = enforceRateLimit(`guest-mail:messages:list:${getClientIdentifier(req)}`, 60, 60_000);
    if (limited) return limited;

    const session = await resolveGuestSession();
    if (!session) {
      return NextResponse.json({ error: "Temporary email not found or expired" }, { status: 404 });
    }

    const { searchParams } = new URL(req.url);
    const { page, limit } = validatePaginationParams(searchParams);

    const result = await listMessages(
      session.ownerId,
      session.mailboxToken,
      session.publicAddress,
      Math.max(1, page),
      Math.max(1, Math.min(100, limit))
    );
    if (!result) {
      return NextResponse.json({ error: "Temporary email not found or expired" }, { status: 404 });
    }

    return NextResponse.json(result);
  } catch (error) {
    logError("guest-mail-messages-list", "Failed to list guest messages", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
