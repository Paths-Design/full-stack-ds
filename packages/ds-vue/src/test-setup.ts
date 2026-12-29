import "@testing-library/jest-dom/vitest";
import { enableAutoUnmount } from "@vue/test-utils";
import { afterEach, beforeEach, onTestFinished } from "vitest";

// Unmount every wrapper, including teleports and document-level listeners.
enableAutoUnmount(afterEach);

// Vue can render an invalid consumer and still satisfy the interaction assertions.
// Keep the original diagnostic visible and fail the test that produced it.
beforeEach(() => {
  const warn = console.warn;
  const diagnostics: string[] = [];
  // Keep the evidence independent of per-test mock restoration.
  console.warn = (...args: unknown[]) => {
    warn.apply(console, args);
    const message = String(args[0]);
    if (message.startsWith("[Vue warn]")) diagnostics.push(message);
  };
  onTestFinished(() => {
    console.warn = warn;
    if (diagnostics.length) throw new Error(diagnostics.join("\n"));
  });
});
