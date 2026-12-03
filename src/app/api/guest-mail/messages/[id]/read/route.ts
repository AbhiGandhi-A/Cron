import { NextResponse } from "next/server";
import { enforceRateLimit, getClientIdentifier, logError } from "@/lib/security";
import { isValidMessageId, markMessageRead } from "@/lib/temp-mail";
import { resolveGuestSession } from "@/lib/temp-mail/guest";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const limited = enforceRateLimit(`guest-mail:messages:read:${getClientIdentifier(req)}`, 60, 60_000);
    if (limited) return limited;

    const { id } = await params;
    if (!isValidMessageId(id)) {
      return NextResponse.json({ error: "Invalid message id" }, { status: 400 });
    }

    const session = await resolveGuestSession();
    if (!session) {
      return NextResponse.json({ error: "Temporary email not found or expired" }, { status: 404 });
    }

    const read = await markMessageRead(session.ownerId, session.mailboxToken, session.publicAddress, id);
    return NextResponse.json({ read });
  } catch (error) {
    logError("guest-mail-message-read", "Failed to mark guest message read", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
