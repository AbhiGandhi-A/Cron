import { ui } from "./shared.js";
import { studio } from "./studio.js";
import { website } from "./website.js";
import { tester } from "./tester.js";
import { pages } from "./pages.js";
import { network } from "./network.js";
export function renderTool(id, context) {
  const ctx = ui(context);
  if (["convert", "json", "data", "code"].includes(id)) return studio(id, ctx);
  if (["mail", "ai", "hooks", "issues"].includes(id)) return website(id, ctx);
  if (id === "api") return tester(ctx);
  if (id === "network") return network(ctx);
  return pages(id, ctx);
}
