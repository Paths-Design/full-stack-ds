// @generated:start imports
import { type HTMLAttributes, type OlHTMLAttributes, type ReactNode } from "react";
import { Stack } from "../../primitives";
import "./List.css";
// @generated:end

// @custom:start imports

// @custom:end

// @generated:start types
export type ListElement = "ul" | "ol" | "dl";

export type ListVariant = "default" | "unstyled" | "inline" | "divided" | "spaced";

export type ListMarker = "default" | "none" | "disc" | "circle" | "square" | "decimal" | "alpha" | "roman";

export type ListSpacing = "none" | "sm" | "md" | "lg";

export type ListSize = "sm" | "md" | "lg";
// @generated:end

// @custom:start types

// @custom:end

// @generated:start props
export type ListProps = {
  as?: ListElement;
  variant?: ListVariant;
  marker?: ListMarker;
  spacing?: ListSpacing;
  size?: ListSize;
  className?: string;
  "data-testid"?: string;
  children?: ReactNode;
} & (
  | (Omit<HTMLAttributes<HTMLUListElement>, "as" | "children" | "className" | "data-testid" | "marker" | "size" | "spacing" | "variant"> & { as?: "ul" })
  | (Omit<OlHTMLAttributes<HTMLOListElement>, "as" | "children" | "className" | "data-testid" | "marker" | "size" | "spacing" | "variant"> & { as: "ol" })
  | (Omit<HTMLAttributes<HTMLElement>, "as" | "children" | "className" | "data-testid" | "marker" | "size" | "spacing" | "variant"> & { as: "dl" })
);
// @generated:end

// @generated:start subcomponents

// @generated:end

// @generated:start component
export function List({
  as,
  variant = "default",
  marker = "default",
  spacing,
  size,
  className,
  "data-testid": testId,
  children,
  ...rest
}: ListProps) {
  const classNames = [
    "list",
    as && `list--${as}`,
    variant && `list--variant-${variant}`,
    marker && `list--marker-${marker}`,
    spacing && `list--spacing-${spacing}`,
    size && `list--size-${size}`,
    className,
  ]
    .filter(Boolean)
    .join(" ");

  const As = as ?? "ul";

  return (
  <Stack layout="native" as={As} className={`${classNames}`} data-testid={testId} data-fsds-component="list" data-fsds-box="" {...rest}>
    {children}
  </Stack>
  );
}
// @generated:end

// @custom:start trailing

// @custom:end
