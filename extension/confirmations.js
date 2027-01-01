// Store only action identifiers and optional site origins in this browser profile.
const prefix = "devdock.approval.v1:";
const riskKey = "devdock.rememberChanges";
export function rememberChanges() {
  return localStorage.getItem(riskKey) === "yes";
}
export function resetApprovals(changesOnly = false) {
  for (const key of Object.keys(localStorage)) {
    if (key.startsWith(prefix + (changesOnly ? "change:" : "")))
      localStorage.removeItem(key);
  }
  localStorage.removeItem(riskKey);
}
export function toggleChanges() {
  if (rememberChanges()) resetApprovals(true);
  else localStorage.setItem(riskKey, "yes");
}
export function approve(action, message, origin = "", change = false) {
  if (change && !rememberChanges()) return confirm(message);
  const scope = origin ? new URL(origin).origin : "";
  const key =
    prefix +
    (change ? "change:" : "regular:") +
    JSON.stringify([action, scope]);
  if (localStorage.getItem(key) === "yes") return true;
  const notice =
    "OK allows this action now and remembers it in this browser" +
    (scope ? " for " + scope : "") +
    ". Reset in Privacy. Cancel stops this action.";
  if (!confirm(notice + "\n\n" + message)) return false;
  localStorage.setItem(key, "yes");
  return true;
}
