// @generated:start imports
import type { StyleProp, TextStyle, ViewStyle } from "react-native";
import { Pressable, View } from "react-native";
import { type ReactNode, useMemo } from "react";
import { renderTextChildren } from "../../primitives/text-children";
import { useFsdsTheme } from "../../tokens";
import { createButtonStyles } from "./Button.styles";
import { Spinner } from "../Spinner/Spinner";
// @generated:end

// @generated:start types
export type ButtonSize = "small" | "medium" | "large";
export type ButtonVariant = "primary" | "secondary" | "tertiary" | "ghost" | "destructive" | "outline";
export type ButtonType = "button" | "submit" | "reset";
// @generated:end

// @generated:start props
export interface ButtonProps {
  size?: ButtonSize;
  variant?: ButtonVariant;
  type?: ButtonType;
  loading?: boolean;
  disabled?: boolean;
  ariaLabel?: string;
  ariaExpanded?: boolean;
  ariaPressed?: boolean;
  title?: string;
  onClick?: () => void;
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  accessibilityLabel?: string;
  accessibilityLabelledBy?: string | string[];
}
// @generated:end

// @generated:start component
export function Button({
  size = "medium",
  variant = "primary",
  loading,
  disabled,
  ariaLabel,
  ariaExpanded,
  ariaPressed,
  title,
  onClick,
  children,
  style,
  testID,
  accessibilityLabel,
  accessibilityLabelledBy,
}: ButtonProps) {
  const fsdsTheme = useFsdsTheme();
  const styles = useMemo(() => createButtonStyles(fsdsTheme), [fsdsTheme]);
  const variantStyleForSize = size !== undefined ? ({ "small": styles.root_variant_small, "medium": styles.root_variant_medium, "large": styles.root_variant_large } as Record<string, ViewStyle | undefined>)[size] : undefined;
  const textVariantStyleForSize = size !== undefined ? ({ "small": styles.rootText_variant_small, "medium": styles.rootText_variant_medium, "large": styles.rootText_variant_large } as Record<string, TextStyle | undefined>)[size] : undefined;
  const variantStyleForVariant = variant !== undefined ? ({ "primary": styles.root_variant_primary, "secondary": styles.root_variant_secondary, "tertiary": styles.root_variant_tertiary, "ghost": styles.root_variant_ghost, "destructive": styles.root_variant_destructive, "outline": styles.root_variant_outline } as Record<string, ViewStyle | undefined>)[variant] : undefined;
  const textVariantStyleForVariant = variant !== undefined ? ({ "primary": styles.rootText_variant_primary, "secondary": styles.rootText_variant_secondary, "tertiary": styles.rootText_variant_tertiary, "ghost": styles.rootText_variant_ghost, "destructive": styles.rootText_variant_destructive, "outline": styles.rootText_variant_outline } as Record<string, TextStyle | undefined>)[variant] : undefined;
  const pressedStyleForVariant = variant !== undefined ? ({ "primary": styles.root_variant_primary_pressed, "secondary": styles.root_variant_secondary_pressed, "destructive": styles.root_variant_destructive_pressed } as Record<string, ViewStyle | undefined>)[variant] : undefined;
  const disabledStyleForVariant = variant !== undefined ? ({ "primary": styles.root_variant_primary_disabled, "secondary": styles.root_variant_secondary_disabled, "destructive": styles.root_variant_destructive_disabled } as Record<string, ViewStyle | undefined>)[variant] : undefined;
  return (
    <Pressable
      testID={testID}
      style={({ pressed }) => [styles.root, variantStyleForSize, variantStyleForVariant, pressed ? styles.root_state_pressed : undefined, pressed ? pressedStyleForVariant : undefined, disabled ? styles.root_state_disabled : undefined, disabled ? disabledStyleForVariant : undefined, style]}
      accessibilityHint={title}
      disabled={disabled}
      accessibilityLabel={accessibilityLabel ?? ariaLabel}
      onPress={() => onClick?.()}
      accessibilityLabelledBy={accessibilityLabelledBy}
      accessibilityRole={((ariaPressed) == null ? "button" : "togglebutton")}
      accessibilityState={{ disabled: disabled, ...((ariaExpanded) == null ? {} : { expanded: String(ariaExpanded) === "true" }), ...((ariaPressed) == null ? {} : { checked: String(ariaPressed) === "true" }), busy: String(loading) === "true" }}
    >
      {loading ? (
      <Spinner
        inline={loading}
        ariaHidden={loading}
        size="sm"
      />
      ) : null}
      <View
        style={styles.loadingText}
      >
        {renderTextChildren(children, { style: [styles.rootText, textVariantStyleForSize, textVariantStyleForVariant, (disabled) ? styles.rootText_state_disabled : undefined] })}
      </View>
    </Pressable>
  );
}
// @generated:end
