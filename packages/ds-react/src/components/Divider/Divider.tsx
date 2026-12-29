// @generated:start imports
import { type CSSProperties, type HTMLAttributes } from "react";
import { Stack } from "../../primitives";
import "./Divider.css";
// @generated:end

// @custom:start imports

// @custom:end

// @generated:start types

// @generated:end

// @custom:start types

// @custom:end

// @generated:start props
export interface DividerProps extends Omit<HTMLAttributes<HTMLHRElement>, "children" | "className" | "data-testid" | "decorative" | "orientation" | "thickness" | "title"> {
  orientation?: "horizontal" | "vertical";
  decorative?: boolean;
  thickness?: string;
  title?: string;
  className?: string;
  "data-testid"?: string;
}
// @generated:end

// @generated:start subcomponents

// @generated:end

// @generated:start component
export function Divider({
  orientation,
  className,
  "data-testid": testId,
  decorative,
  thickness,
  title,
  ...rest
}: DividerProps) {
  const classNames = [
    "divider",
    orientation && `divider--${orientation}`,
    className,
  ]
    .filter(Boolean)
    .join(" ");

  return (
  <Stack layout="native" as="hr" className={`${classNames}`} role={(decorative ? "presentation" : "separator")} aria-hidden={(decorative ? "true" : "false")} aria-orientation={orientation} title={title} data-testid={testId} data-fsds-component="divider" data-fsds-box="" {...rest} style={{ "--fsds-divider-size-thickness": thickness, ...rest.style } as CSSProperties} />
  );
}
// @generated:end

// @custom:start trailing

// @custom:end
