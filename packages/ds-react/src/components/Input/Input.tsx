// @generated:start imports
import { type InputHTMLAttributes } from "react";
import { useNativeFormReset } from "../../primitives/useNativeFormReset";
import { useNativeTextValue } from "../../primitives/useNativeTextValue";
import { Stack } from "../../primitives";
import { useInput } from "./useInput";
import { fieldControlRoot } from "../../primitives/hooks/useFieldAssociation";
import { useFieldAssociation } from "../../primitives/hooks";
import "./Input.css";
// @generated:end

// @custom:start imports

// @custom:end

// @generated:start types

// @generated:end

// @custom:start types

// @custom:end

// @generated:start props
export interface InputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "ariaLabel" | "ariaLabelledby" | "children" | "className" | "data-testid" | "defaultValue" | "disabled" | "invalid" | "name" | "onChange" | "placeholder" | "required" | "type" | "value"> {
  type?: string;
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  invalid?: boolean;
  required?: boolean;
  name?: string;
  ariaLabel?: string;
  ariaLabelledby?: string;
  className?: string;
  "data-testid"?: string;
}
// @generated:end

// @generated:start subcomponents

// @generated:end

// @generated:start component
export function Input({
  value: controlledValue,
  defaultValue,
  onChange,
  disabled,
  invalid,
  className,
  "data-testid": testId,
  type,
  placeholder,
  required,
  name,
  ariaLabel,
  ariaLabelledby,
  ...rest
}: InputProps) {
  const fieldAssociation = useFieldAssociation(rest.id);
  const { value, setValue, resetValue, getValueResetTarget } = useInput({
    value: controlledValue ?? (defaultValue === undefined ? fieldAssociation?.value : undefined),
    defaultValue: defaultValue ?? fieldAssociation?.defaultValue,
    onChange: next => { const child = onChange; const owner = fieldAssociation?.onChange; child?.(next); if (owner !== child) owner?.(next); },
  });

  const observeNativeForm = useNativeFormReset(resetValue, getValueResetTarget);
  const nativeTextValue = useNativeTextValue(value, setValue);
  const classNames = [
    "input",
    disabled && "input--disabled",
    invalid && "input--invalid",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  return (
  <Stack layout="native" as="input" className={`${classNames}`} onChange={(event) => { observeNativeForm(event.currentTarget); const request: (value: typeof event) => void = nativeTextValue.onChange; request(event); }} type={type} value={nativeTextValue.value} disabled={disabled} aria-invalid={invalid} placeholder={placeholder} name={name ?? fieldAssociation?.name} required={required} aria-label={ariaLabel} aria-labelledby={ariaLabelledby} aria-describedby={fieldAssociation?.describedBy} data-testid={testId} data-fsds-component="input" data-fsds-box="" {...rest} id={rest.id || fieldAssociation?.controlId} />
  );
}
Object.defineProperty(Input, fieldControlRoot, { value: true });
// @generated:end

// @custom:start trailing

// @custom:end
