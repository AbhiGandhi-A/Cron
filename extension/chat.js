import { api } from "./backend.js";
import { approve } from "./confirmations.js";
import { redact, json, parse } from "./shared.js";
import { Send, Sparkles, Copy } from "lucide";
import { createElement } from "lucide";

export function chatPanel(c, mode, msg, history) {
  const { el, btn, button, bar, signal, toast } = c;
  const thread = el("div", "chat-thread"),
    composer = el("div", "composer");
  thread.setAttribute("role", "log");
  thread.setAttribute("aria-label", "Conversation");
  const turns = [];
  let busy = false;
  function reset() {
    if (busy) return;
    turns.length = 0;
    const welcome = el("section", "welcome");
    welcome.append(
      createElement(Sparkles),
      el("strong", "", "What are you working on?"),
      el(
        "p",
        "",
        "Paste an error or ask a question. Use Shift + Enter for a new line.",
      ),
    );
    thread.replaceChildren(welcome);
  }
  function bubble(role, text) {
    thread.querySelector(".welcome")?.remove();
    const box = el("article", "bubble " + role);
    const copy = btn(
      "",
      async () => {
        await navigator.clipboard.writeText(text);
        toast("Copied");
      },
      "copy-chat",
    );
    copy.setAttribute("aria-label", "Copy message");
    copy.title = "Copy message";
    copy.append(createElement(Copy));
    box.append(
      bar(el("strong", "", role === "mine" ? "You" : "DevDock"), copy),
    );
    text.split(/\x60{3}/).forEach((part, i) => {
      if (!part) return;
      box.append(
        el(
          i % 2 ? "pre" : "div",
          "chat-text",
          i % 2 ? part.replace(/^[\w+-]*\n/, "") : part,
        ),
      );
    });
    thread.append(box);
    thread.scrollTop = thread.scrollHeight;
    return box;
  }
  function setBusy(value) {
    busy = value;
    mode.disabled = fresh.disabled = clear.disabled = recall.disabled = value;
  }
  const send = btn(
    "Ask assistant",
    async () => {
      const task = mode.value,
        create = task === "Create API";
      const message =
        (task === "Chat" ? "" : task + ": ") + redact(msg.value.trim());
      if (!msg.value.trim() || message.length > 4000)
        throw Error("Use 1 to 4000 characters including the task.");
      const recent = [];
      if (!create)
        for (const turn of turns.slice(-3).reverse()) {
          const pair =
            "User: " +
            turn.message +
            "\nAssistant: " +
            turn.reply.slice(0, 700);
          if (
            pair.length + recent.join("\n").length + message.length + 80 >
            4000
          )
            break;
          recent.unshift(pair);
        }
      const prompt = recent.length
        ? "Previous messages\n" +
          recent.join("\n") +
          "\nCurrent question\n" +
          message
        : message;
      if (
        !approve(
          create ? "groq-create" : "groq-thread-v1",
          create
            ? "Create a private API using Groq?\n" + message
            : "Send messages and up to three recent exchanges from this chat through CronJobs to Groq?\n\n" +
                prompt,
        )
      )
        return;
      const draft = msg.value;
      msg.value = "";
      setBusy(true);
      bubble("mine", message);
      const wait = el(
        "small",
        "chat-wait",
        create ? "Creating API…" : "Thinking…",
      );
      thread.append(wait);
      thread.scrollTop = thread.scrollHeight;
      try {
        const result = await api(
          create ? "ai/create-api" : "ai/chat",
          create
            ? { description: message, authMode: "private" }
            : { message: prompt },
        );
        if (signal.aborted) return;
        wait.remove();
        if (create) {
          bubble("answer", json(result));
          return;
        }
        const reply = redact(result.reply || "No reply received.");
        const box = bubble("answer", reply);
        if (result.aiAvailable === false) return;
        const turn = { message, reply, time: Date.now() };
        turns.push(turn);
        if (mode.selectedIndex === 16) {
          try {
            const req = parse(
              reply.replace(/^\x60{3}(json)?\s*|\s*\x60{3}$/g, ""),
            );
            if (req.url)
              box.append(
                button("Edit generated request", () =>
                  c.go("api", redact(req)),
                ),
              );
          } catch {}
        }
        if (c.state.history)
          try {
            await c.store("chat", [turn, ...(await history())].slice(0, 30));
          } catch {
            toast("Could not save local history.");
          }
      } catch (error) {
        if (!signal.aborted) {
          wait.remove();
          bubble("answer", error.message);
          if (!msg.value) msg.value = draft;
        }
      } finally {
        setBusy(false);
        if (!signal.aborted) msg.focus({ preventScroll: true });
      }
    },
    "primary chat-send",
  );
  send.prepend(createElement(Send));
  msg.onkeydown = (e) => {
    if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      if (!busy) send.click();
    }
  };
  const fresh = button("New chat", () => {
    reset();
    msg.value = "";
    msg.focus();
  });
  const recall = button("Local conversations", async () =>
    c.show(await history()),
  );
  const clear = button("Clear conversations", async () => {
    await c.store("chat", []);
    reset();
    c.view.querySelector(".result")?.remove();
    toast("Local conversations cleared");
  });
  reset();
  composer.append(msg, send);
  c.add(
    bar(mode, fresh),
    thread,
    composer,
    el(
      "small",
      "",
      "Groq receives your prompt and up to three recent exchanges. Leave out secrets.",
    ),
  );
  c.addLocal(bar(recall, clear));
}
