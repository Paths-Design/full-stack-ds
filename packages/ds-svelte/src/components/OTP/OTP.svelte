<script module lang="ts">
// @generated:start publicTypes
export type OTPMode = "numeric" | "alphanumeric";
// @generated:end
</script>

<script lang="ts">
// @generated:start imports
import { useOTP } from "./useOTP.svelte.js";
// @generated:end

// @custom:start imports

// @custom:end

// @generated:start types

function fsdsFormValues(value: unknown, encoding: "date" | "string", omitEmpty: boolean): string[] {
  const values = Array.isArray(value) ? value : value == null ? [] : [value];
  return values.flatMap((item: unknown) => {
    if (encoding === "date") {
      if (!(item instanceof Date) || !Number.isFinite(item.getTime())) return [];
      const year = String(item.getFullYear()).padStart(4, "0");
      return [year + "-" + String(item.getMonth() + 1).padStart(2, "0") + "-" + String(item.getDate()).padStart(2, "0")];
    }
    if (typeof item !== "string" || (omitEmpty && item === "")) return [];
    return [item];
  });
}


type FsdsSegmentEdit = {
  current?: { previous: string; next: string; length: number; mode?: string };
};

function fsdsConfirmSegment(
  pending: FsdsSegmentEdit, value: string | undefined, length: number | undefined,
  mode: string | undefined, complete?: (value: string) => void,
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
  if (next !== current) {
    // Observe the committed channel without imposing a deadline on its owner.
    pending.current = next.length === length && valid.test(next)
      ? { previous: current, next, length, mode } : undefined;
    request(next);
  }
  if (keyboard || payload) fields[keyboard ? index - 1 : Math.min(index + payload.length, length - 1)]?.focus();
}
// @generated:end

// @custom:start types

// @custom:end

// @generated:start props
interface Props {
  length?: number;
  name?: string;
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  onComplete?: (value: string) => void;
  mode?: OTPMode;
  disabled?: boolean;
  readOnly?: boolean;
  label: string;
  fieldLabel: string;
  ariaDescribedby?: string;
  class?: string;
}

let { length = 6, name, value, defaultValue, onChange, onComplete, mode = "numeric", disabled, readOnly, label, fieldLabel, ariaDescribedby, class: className }: Props = $props();
// @generated:end

// @generated:start hook
const behavior = useOTP({
  value: () => value,
  defaultValue: () => defaultValue,
  onChange: () => onChange,
});
const segmentEdit: FsdsSegmentEdit = {};
$effect(() => fsdsConfirmSegment(segmentEdit, behavior.value, length, mode, onComplete));
// @generated:end

// @generated:start classes
const classes = $derived(
  [
    "otp",
    mode ? `otp--${mode}` : null,
    disabled ? "otp--disabled" : null,
    className,
  ].filter(Boolean).join(" ")
);
// @generated:end

// @custom:start trailing

// @custom:end
</script>

<div class={classes} role="group" aria-label={label} aria-describedby={ariaDescribedby} data-fsds-component="otp" data-fsds-box="">
  <div class={'otp__group'}>
    {#each Array(length) as _, index (index)}
    <input class={'otp__field'} type="text" autocomplete="one-time-code" maxlength="1" onpaste={(e) => fsdsEditSegment(e, index, length ?? 0, mode, () => behavior.value, next => behavior.setValue(next), segmentEdit)} oninput={(e) => fsdsEditSegment(e, index, length ?? 0, mode, () => behavior.value, next => behavior.setValue(next), segmentEdit)} onkeydown={(e) => fsdsEditSegment(e, index, length ?? 0, mode, () => behavior.value, next => behavior.setValue(next), segmentEdit)} inputmode={mode === 'alphanumeric' ? 'text' : 'numeric'} disabled={disabled} aria-label={fieldLabel} aria-readonly={readOnly} data-otp-index={index} value={(behavior.value ?? '').charAt(index).trim()} readonly={readOnly} />
    {/each}
  </div>
  {#each fsdsFormValues(behavior.value, 'string', false) as entry, index (index)}<input type="hidden" data-fsds-form-value="" name={name} value={entry} disabled={disabled} />{/each}
</div>
