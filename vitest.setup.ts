import "@testing-library/jest-dom/vitest";
import { afterEach } from "vitest";
import { cleanup } from "@testing-library/react";

// Sans `globals: true`, RTL ne nettoie pas le DOM tout seul entre les tests.
afterEach(() => {
  cleanup();
});

// jsdom n'implémente pas ResizeObserver (requis par recharts).
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
