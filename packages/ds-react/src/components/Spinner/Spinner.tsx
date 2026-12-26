// @generated:start imports
import { type CSSProperties, type HTMLAttributes } from "react";
import { Stack } from "../../primitives";
import "./Spinner.css";
// @generated:end

// @custom:start imports

// @custom:end

// @generated:start types
export type SpinnerSize = "xs" | "sm" | "md" | "lg";

export type SpinnerThickness = "hairline" | "regular" | "bold";

function fsdsAlignEntry(root: Element | null): void {
  const view = root?.ownerDocument.defaultView;
  if (!view || !root?.isConnected || typeof root.getAnimations !== "function") return;
  const mounted = view.performance.now();
  for (const animation of root.getAnimations()) {
    if ("transitionProperty" in animation && animation.transitionProperty === "visibility" &&
        animation.timeline === root.ownerDocument.timeline && animation.startTime === null &&
        animation.pending && animation.playState === "running" &&
        (animation.effect?.getTiming().delay ?? 0) > 0) {
      animation.startTime = mounted;
    }
  }
}
// @generated:end

// @custom:start types

// @custom:end

// @generated:start props
export interface SpinnerProps extends Omit<HTMLAttributes<HTMLDivElement>, "ariaHidden" | "children" | "className" | "data-testid" | "inline" | "label" | "showAfterMs" | "size" | "thickness"> {
  size?: SpinnerSize;
  thickness?: SpinnerThickness;
  ariaHidden?: boolean;
  label?: string;
  inline?: boolean;
  showAfterMs?: number;
  className?: string;
  "data-testid"?: string;
}
// @generated:end

// @generated:start subcomponents

// @generated:end

// @generated:start component
export function Spinner({
  size,
  thickness,
  className,
  "data-testid": testId,
  ariaHidden,
  label,
  inline: _inline,
  showAfterMs,
  ...rest
}: SpinnerProps) {
  const classNames = [
    "spinner",
    size && `spinner--${size}`,
    thickness && `spinner--${thickness}`,
    className,
  ]
    .filter(Boolean)
    .join(" ");

  return (
  <Stack layout="native" className={`${classNames}`} aria-label={label} aria-hidden={ariaHidden} role="status" data-testid={testId} data-fsds-component="spinner" data-fsds-box="" ref={fsdsAlignEntry} {...rest} style={{ "--fsds-spinner-delay": showAfterMs, ...rest.style } as CSSProperties}>
    <span className="spinner__visual" aria-hidden="true" />
  </Stack>
  );
}
// @generated:end

// @custom:start trailing

// @custom:end
