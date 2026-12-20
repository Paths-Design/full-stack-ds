// @generated:start imports
import { type HTMLAttributes, type ReactNode, useEffect, useRef } from "react";
import { Stack } from "../../primitives";
import { useOTP } from "./useOTP";
import "./OTP.css";
// @generated:end

// @custom:start imports

// @custom:end

// @generated:start types
export type OTPMode = "numeric" | "alphanumeric";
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
export interface OTPProps extends Omit<HTMLAttributes<HTMLDivElement>, "ariaDescribedby" | "children" | "className" | "data-testid" | "defaultValue" | "disabled" | "fieldLabel" | "label" | "length" | "mode" | "name" | "onChange" | "onComplete" | "readOnly" | "value"> {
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
  className?: string;
  "data-testid"?: string;
}
// @generated:end

// @generated:start subcomponents
export interface OTPGroupProps {
  children?: ReactNode;
  className?: string;
  "data-testid"?: string;
}

export function OTPGroup({
  children,
  className,
  "data-testid": testId,
}: OTPGroupProps) {
  const classNames = ["otp__group", className].filter(Boolean).join(" ");
  return (
    <Stack className={classNames} data-testid={testId}>
      {children}
    </Stack>
  );
}
// @generated:end

// @generated:start component
export function OTP({
  value: controlledValue,
  defaultValue,
  onChange,
  mode = "numeric",
  disabled,
  className,
  "data-testid": testId,
  length = 6,
  name,
  onComplete,
  readOnly,
  label,
  fieldLabel,
  ariaDescribedby,
  ...rest
}: OTPProps) {
  const { value, setValue } = useOTP({
    value: controlledValue,
    defaultValue,
    onChange,
  });

  const segmentEdit = useRef<FsdsSegmentEdit["current"]>(undefined);
  useEffect(() => { fsdsConfirmSegment(segmentEdit, value, length, mode, onComplete); }, [value, length, mode, onComplete]);
  const classNames = [
    "otp",
    mode && `otp--${mode}`,
    disabled && "otp--disabled",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  return (
  <Stack layout="native" className={`${classNames}`} role="group" aria-label={label} aria-describedby={ariaDescribedby} data-testid={testId} data-fsds-component="otp" data-fsds-box="" {...rest}>
    <div className="otp__group">
      {Array.from({ length: length }, (_, index) => <input className="otp__field" type="text" autoComplete="one-time-code" maxLength={1} onPaste={(e) => fsdsEditSegment(e.nativeEvent, index, length ?? 0, mode, () => value, next => setValue(next), segmentEdit)} onInput={(e) => fsdsEditSegment(e.nativeEvent, index, length ?? 0, mode, () => value, next => setValue(next), segmentEdit)} onKeyDown={(e) => fsdsEditSegment(e.nativeEvent, index, length ?? 0, mode, () => value, next => setValue(next), segmentEdit)} inputMode={mode === 'alphanumeric' ? 'text' : 'numeric'} disabled={disabled} aria-label={fieldLabel} aria-readonly={readOnly} data-otp-index={index} value={(value ?? '').charAt(index).trim()} readOnly={readOnly} key={index} />)}
    </div>
    {fsdsFormValues(value, 'string', false).map((entry, index) => <input key={index} type="hidden" data-fsds-form-value="" name={name} value={entry} disabled={disabled} />)}
  </Stack>
  );
}
// @generated:end

// @custom:start trailing

// @custom:end
