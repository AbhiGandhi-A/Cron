import { onCLS, onINP, onLCP } from "web-vitals";
if (!globalThis.toolboxVitals) {
  const metrics = (globalThis.toolboxVitals = {});
  for (const observe of [onCLS, onINP, onLCP]) {
    observe(
      ({ name, value, rating }) => {
        metrics[name] = { value, rating };
      },
      { reportAllChanges: true },
    );
  }
}
