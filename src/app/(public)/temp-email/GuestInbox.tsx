import type { GuestInboxMessage } from "./api";

type GuestInboxProps = {
  messages: GuestInboxMessage[] | undefined;
  failed: boolean;
  onOpen: (message: GuestInboxMessage) => void;
};

export default function GuestInbox({ messages, failed, onOpen }: GuestInboxProps) {
  if (failed) {
    return (
      <p role="alert" className="px-6 py-10 text-center text-sm text-gray-600">
        This inbox could not be loaded. Use Refresh inbox to try again.
      </p>
    );
  }

  if (!messages) {
    return <p className="px-6 py-10 text-center text-sm text-gray-500">Loading inbox...</p>;
  }

  if (messages.length === 0) {
    return (
      <div className="px-6 py-12 text-center">
        <h3 className="text-base font-semibold text-gray-900">No messages yet</h3>
        <p className="mt-1 text-sm text-gray-500">
          Emails sent to this address appear here. The inbox refreshes every 20 seconds.
        </p>
      </div>
    );
  }

  return (
    <ul className="divide-y divide-gray-100">
      {messages.map((message) => (
        <li key={message._id}>
          <button
            type="button"
            onClick={() => onOpen(message)}
            className="w-full flex items-start gap-3 px-6 py-4 text-left hover:bg-gray-50 transition-colors"
          >
            <span
              aria-hidden="true"
              className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${
                message.isRead ? "border border-gray-300" : "bg-brand-600"
              }`}
            />
            <span className="sr-only">{message.isRead ? "" : "Unread: "}</span>
            <span className="flex-1 min-w-0">
              <span className="flex items-center justify-between gap-3">
                <span
                  className={`truncate text-sm ${
                    message.isRead ? "font-medium text-gray-600" : "font-semibold text-gray-900"
                  }`}
                >
                  {message.from || "Unknown sender"}
                </span>
                <time dateTime={message.receivedAt} className="shrink-0 text-xs text-gray-400">
                  {new Date(message.receivedAt).toLocaleString()}
                </time>
              </span>
              <span className="block truncate text-sm text-gray-700">{message.subject || "(no subject)"}</span>
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}
