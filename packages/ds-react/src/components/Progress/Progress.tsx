// @generated:start imports
import { type CSSProperties, type HTMLAttributes } from "react";
import { Stack } from "../../primitives";
import "./Progress.css";
// @generated:end

// @custom:start imports

// @custom:end

// @generated:start types
export type ProgressVariant = "linear" | "circular";

export type ProgressSize = "sm" | "md" | "lg";

export type ProgressIntent = "info" | "success" | "warning" | "danger";
// @generated:end

// @custom:start types

// @custom:end

// @generated:start props
export interface ProgressProps extends Omit<HTMLAttributes<HTMLDivElement>, "aria-label" | "aria-valuemax" | "aria-valuemin" | "aria-valuenow" | "children" | "className" | "data-testid" | "formatValue" | "intent" | "label" | "role" | "showValue" | "size" | "value" | "variant"> {
  value?: number;
  variant?: ProgressVariant;
  size?: ProgressSize;
  intent?: ProgressIntent;
  label: string;
  showValue?: boolean;
  formatValue?: (value: number, max: number) => string;
  className?: string;
  "data-testid"?: string;
}
// @generated:end

// @generated:start subcomponents

// @generated:end

// @generated:start component
export function Progress({
  variant = "linear",
  size = "md",
  intent = "info",
  className,
  "data-testid": testId,
  value,
  label,
  showValue = false,
  formatValue,
  ...rest
}: ProgressProps) {
  const classNames = [
    "progress",
    variant && `progress--${variant}`,
    size && `progress--${size}`,
    intent && `progress--${intent}`,
    className,
  ]
    .filter(Boolean)
    .join(" ");

  return (
  <Stack layout="native" {...rest} className={`${classNames}`} role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={100} aria-label={label} data-testid={testId} data-fsds-component="progress" data-fsds-box="">
    <span className="progress__track" aria-hidden="true">
      <span className="progress__fill" style={{ "--fsds-progress-fill-width": value } as CSSProperties} />
    </span>
    {showValue ? (
      <span className="progress__value">
        {(value == null ? '' : (formatValue ? formatValue(value, 100) : '' + value))}
      </span>
    ) : null}
  </Stack>
  );
}
// @generated:end

// @custom:start trailing

// @custom:end
