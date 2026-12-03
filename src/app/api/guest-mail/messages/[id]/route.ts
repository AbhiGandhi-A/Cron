import { NextResponse } from "next/server";
import { enforceRateLimit, getClientIdentifier, logError } from "@/lib/security";
import { deleteMessage, getMessage, isValidMessageId } from "@/lib/temp-mail";
import { resolveGuestSession } from "@/lib/temp-mail/guest";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const limited = enforceRateLimit(`guest-mail:messages:get:${getClientIdentifier(req)}`, 60, 60_000);
    if (limited) return limited;

    const { id } = await params;
    if (!isValidMessageId(id)) {
      return NextResponse.json({ error: "Invalid message id" }, { status: 400 });
    }

    const session = await resolveGuestSession();
    if (!session) {
      return NextResponse.json({ error: "Temporary email not found or expired" }, { status: 404 });
    }

    const message = await getMessage(session.ownerId, session.mailboxToken, session.publicAddress, id);
    if (!message) {
      return NextResponse.json({ error: "Message not found" }, { status: 404 });
    }

    return NextResponse.json({ message });
  } catch (error) {
    logError("guest-mail-message-get", "Failed to get guest message", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const limited = enforceRateLimit(`guest-mail:messages:delete:${getClientIdentifier(req)}`, 30, 60_000);
    if (limited) return limited;

    const { id } = await params;
    if (!isValidMessageId(id)) {
      return NextResponse.json({ error: "Invalid message id" }, { status: 400 });
    }

    const session = await resolveGuestSession();
    if (!session) {
      return NextResponse.json({ error: "Temporary email not found or expired" }, { status: 404 });
    }

    const deleted = await deleteMessage(session.ownerId, session.mailboxToken, session.publicAddress, id);
    if (!deleted) {
      return NextResponse.json({ error: "Message not found" }, { status: 404 });
    }

    return NextResponse.json({ deleted: true });
  } catch (error) {
    logError("guest-mail-message-delete", "Failed to delete guest message", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
