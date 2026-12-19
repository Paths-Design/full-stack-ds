// @generated:start imports
import { type HTMLAttributes, type ReactNode } from "react";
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
  onComplete: _onComplete,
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
      {Array.from({ length: length }, (_, index) => (
        <input className="otp__field" type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={1} onInput={(e) => {
          const nativeEvent = 'nativeEvent' in e ? e.nativeEvent : e;
          if (nativeEvent && typeof nativeEvent === 'object' && 'isComposing' in nativeEvent && nativeEvent.isComposing) return;
          const target = e.currentTarget;
          const fields = Array.from(target.parentElement?.querySelectorAll('input') ?? []);
          const current = String(value ?? '');
          const key = 'key' in e ? e.key : '';
          if (target.disabled) return;
          if (e.type === 'keydown' && (key === 'ArrowLeft' || key === 'ArrowRight')) {
            e.preventDefault();
            fields[index + (key === 'ArrowLeft' ? -1 : 1)]?.focus();
            return;
          }
          if (target.readOnly) { target.value = current.charAt(index).trim(); return; }
          if (e.type === 'keydown' && key !== 'Backspace') return;
          if (e.type === 'keydown') e.preventDefault();
          const char = e.type === 'keydown' ? '' : target.value.slice(-1);
          target.value = current.charAt(index).trim();
          setValue((current.padEnd(index, ' ').slice(0, index) + (char || ' ') + current.slice(index + 1)).trimEnd());
          if (e.type === 'keydown' || char) fields[index + (e.type === 'keydown' ? -1 : 1)]?.focus();
        }} onKeyDown={(e) => {
          const nativeEvent = 'nativeEvent' in e ? e.nativeEvent : e;
          if (nativeEvent && typeof nativeEvent === 'object' && 'isComposing' in nativeEvent && nativeEvent.isComposing) return;
          const target = e.currentTarget;
          const fields = Array.from(target.parentElement?.querySelectorAll('input') ?? []);
          const current = String(value ?? '');
          const key = 'key' in e ? e.key : '';
          if (target.disabled) return;
          if (e.type === 'keydown' && (key === 'ArrowLeft' || key === 'ArrowRight')) {
            e.preventDefault();
            fields[index + (key === 'ArrowLeft' ? -1 : 1)]?.focus();
            return;
          }
          if (target.readOnly) { target.value = current.charAt(index).trim(); return; }
          if (e.type === 'keydown' && key !== 'Backspace') return;
          if (e.type === 'keydown') e.preventDefault();
          const char = e.type === 'keydown' ? '' : target.value.slice(-1);
          target.value = current.charAt(index).trim();
          setValue((current.padEnd(index, ' ').slice(0, index) + (char || ' ') + current.slice(index + 1)).trimEnd());
          if (e.type === 'keydown' || char) fields[index + (e.type === 'keydown' ? -1 : 1)]?.focus();
        }} disabled={disabled} aria-label={fieldLabel} aria-readonly={readOnly} data-otp-index={index} value={(value ?? '').charAt(index).trim()} readOnly={readOnly} key={index} />
      ))}
    </div>
    {fsdsFormValues(value, 'string', false).map((entry, index) => <input key={index} type="hidden" data-fsds-form-value="" name={name} value={entry} disabled={disabled} />)}
  </Stack>
  );
}
// @generated:end

// @custom:start trailing

// @custom:end
