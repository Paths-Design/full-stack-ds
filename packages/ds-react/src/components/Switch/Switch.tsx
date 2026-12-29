// @generated:start imports
import { type LabelHTMLAttributes, type ReactNode } from "react";
import { useNativeFormReset } from "../../primitives/useNativeFormReset";
import { Stack } from "../../primitives";
import { useSwitch } from "./useSwitch";
import { useFieldAssociation } from "../../primitives/hooks";
import "./Switch.css";
// @generated:end

// @custom:start imports

// @custom:end

// @generated:start types
export type SwitchSize = "sm" | "md" | "lg";
// @generated:end

// @custom:start types

// @custom:end

// @generated:start props
export interface SwitchProps extends Omit<LabelHTMLAttributes<HTMLLabelElement>, "checked" | "children" | "className" | "data-testid" | "defaultChecked" | "disabled" | "name" | "onChange" | "size" | "value"> {
  checked?: boolean;
  defaultChecked?: boolean;
  onChange?: (checked: boolean) => void;
  size?: SwitchSize;
  disabled?: boolean;
  name?: string;
  value?: string;
  className?: string;
  "data-testid"?: string;
  children?: ReactNode;
}
// @generated:end

// @generated:start subcomponents

// @generated:end

// @generated:start component
export function Switch({
  checked: controlledChecked,
  defaultChecked,
  onChange,
  size = "md",
  disabled,
  className,
  "data-testid": testId,
  children,
  name,
  value,
  ...rest
}: SwitchProps) {
  const fieldAssociation = useFieldAssociation();
  const { checked, setChecked, resetChecked, getCheckedResetTarget } = useSwitch({
    checked: controlledChecked,
    defaultChecked,
    onChange,
  });

  const observeNativeForm = useNativeFormReset(resetChecked, getCheckedResetTarget);
  const classNames = [
    "switch",
    size && `switch--${size}`,
    checked && "switch--checked",
    disabled && "switch--disabled",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  return (
  <Stack layout="native" as="label" className={`${classNames}`} data-testid={testId} data-fsds-component="switch" data-fsds-box="" {...rest}>
    <input className="switch__input" type="checkbox" role="switch" onChange={(event) => { observeNativeForm(event.currentTarget); const request: (value: typeof event) => void = (e) => setChecked((e.currentTarget as HTMLInputElement).checked); request(event); }} checked={checked} disabled={disabled} name={name ?? fieldAssociation?.name} value={value ?? "on"} id={fieldAssociation?.controlId} aria-describedby={fieldAssociation?.describedBy} />
    <span className="switch__track" aria-hidden="true">
      <span className="switch__thumb" />
    </span>
    {children}
  </Stack>
  );
}
// @generated:end

// @custom:start trailing

// @custom:end
