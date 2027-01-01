import { approve } from "./confirmations.js";
import { api } from "./backend.js";

export async function generateRandomApi({
  go,
  signal,
  authMode = "public",
  showPrevious = false,
}) {
  const privateMode = authMode === "bearer";
  if (
    !approve(
      "sample-api-" + (privateMode ? "private" : "public"),
      privateMode
        ? "Create a private bearer-key GET endpoint with five sample products in your account? The generated secret is placed in the Authorization header. This opens a fresh request in API Tester."
        : "Create a public GET endpoint with five sample products in your account? Anyone with the URL can read it. This opens a fresh request in API Tester.",
    )
  )
    return;
  const name = "Products " + crypto.randomUUID().slice(0, 8);
  const products = ["Notebook", "Pen", "Backpack", "Mug", "Lamp"].map(
    (product, index) => ({
      id: index + 1,
      name: product,
      price: Math.floor(Math.random() * 90) + 10,
      inStock: Math.random() > 0.3,
    }),
  );
  const result = await api("generated-apis", {
    name,
    ...(authMode ? { authMode } : {}),
    methods: ["GET"],
    source: { type: "static", body: { products } },
  });
  if (signal.aborted) return;
  const url = result.api?.publicUrl;
  if (!url) throw Error("Check List APIs for the generated URL.");
  go("api", {
    name,
    url,
    method: "GET",
    headers: privateMode
      ? { Authorization: "Bearer " + result.createdSecret }
      : {},
    listApis: showPrevious,
  });
}
