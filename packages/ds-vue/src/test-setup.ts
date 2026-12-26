import "@testing-library/jest-dom/vitest";
import { enableAutoUnmount } from "@vue/test-utils";
import { afterEach, beforeEach, vi } from "vitest";

// Unmount every wrapper, including teleports and document-level listeners.
enableAutoUnmount(afterEach);

// Vue can render an invalid consumer and still satisfy the interaction assertions.
// Keep the original diagnostic visible and fail the test that produced it.
beforeEach(() => {
  const warnings = vi.spyOn(console, "warn");
  return () => {
    const diagnostics = warnings.mock.calls
      .map(([message]) => String(message))
      .filter((message) => message.startsWith("[Vue warn]"));
    warnings.mockRestore();
    if (diagnostics.length) throw new Error(diagnostics.join("\n"));
  };
});
