import type { ComponentIR } from "./ir.js";

/** Shared web editing semantics. Each emitter supplies access to its own accepted channel. */
export function segmentEditorSource(ir: ComponentIR, deferredReset = false): string {
  if (!ir.compositeControl?.segmentPolicy) return "";
  const revision = deferredReset ? "\n  revision?: number;" : "";
  const advance = deferredReset ? "\n    pending.revision = (pending.revision ?? 0) + 1;" : "";
  return String.raw`

type FsdsSegmentEdit = {${revision}
  current?: { previous: string; next: string; length: number; mode?: string };
};

function fsdsConfirmSegment(
  pending: FsdsSegmentEdit, value: string | undefined, length: number | undefined,
  mode: string | undefined, complete: ((value: string) => void) | undefined,
): void {
  const edit = pending.current;
  if (!edit) return;
  if (length !== edit.length || mode !== edit.mode) {
    pending.current = undefined;
    return;
  }
  if ((value ?? "") === edit.previous) return;
  pending.current = undefined;
  if (value === edit.next) complete?.(value);
}

function fsdsEditSegment(
  event: Event,
  index: number,
  length: number,
  mode: "numeric" | "alphanumeric" | undefined,
  read: () => string | undefined,
  request: (value: string) => void,
  pending: FsdsSegmentEdit,
): void {
  const target = event.target as HTMLInputElement;
  if ("isComposing" in event && event.isComposing) return;
  const fields = Array.from(target.parentElement?.querySelectorAll("input") ?? []);
  const current = read() ?? "";
  const keyboard = event.type === "keydown";
  const paste = event.type === "paste";
  const key = keyboard ? (event as KeyboardEvent).key : "";
  if (target.matches(":disabled")) {
    target.value = current.charAt(index).trim();
    return;
  }
  if (key === "ArrowLeft" || key === "ArrowRight") {
    event.preventDefault();
    fields[index + (key === "ArrowLeft" ? -1 : 1)]?.focus();
    return;
  }
  if (keyboard && key !== "Backspace") return;
  if (keyboard || paste) event.preventDefault();
  const payload = paste ? (event as ClipboardEvent).clipboardData?.getData("text/plain") ?? ""
    : keyboard ? "" : target.value.slice(-1);
  target.value = current.charAt(index).trim();
  if (target.readOnly || (paste && !payload)) return;
  const valid = mode === "alphanumeric" ? /^[\p{L}\p{Nd}]+$/u : /^\p{Nd}+$/u;
  // One position is one input cell (maxlength=1). Reject partial or invalid pastes.
  if (payload && (!valid.test(payload) || payload.length > length - index ||
      Array.from(payload).length !== payload.length)) return;
  const next = (current.padEnd(index, " ").slice(0, index) + (payload || " ") +
    current.slice(index + (payload.length || 1))).trimEnd();
  if (next !== current) {${advance}
    // Observe the committed channel without imposing a deadline on its owner.
    pending.current = next.length === length && valid.test(next)
      ? { previous: current, next, length, mode } : undefined;
    request(next);
  }
  if (keyboard || payload) fields[keyboard ? index - 1 : Math.min(index + payload.length, length - 1)]?.focus();
}`;
}
