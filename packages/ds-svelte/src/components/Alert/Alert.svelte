<script module lang="ts">
// @generated:start publicTypes
export type AlertIntent = "info" | "success" | "warning" | "danger";
export type AlertLevel = "inline" | "section" | "page";
// @generated:end
</script>

<script lang="ts">
// @generated:start imports
import Button from "../Button/Button.svelte";
// @generated:end

// @custom:start imports

// @custom:end

// @generated:start types

// @generated:end

// @custom:start types

// @custom:end

// @generated:start props
interface Props {
  intent?: AlertIntent;
  level?: AlertLevel;
  dismissible?: boolean;
  onDismiss?: () => void;
  dismissLabel: string;
  icon?: import('svelte').Snippet | string | number | boolean | null;
  class?: string;
  children?: import('svelte').Snippet;
}

let { intent, level, dismissible, onDismiss, dismissLabel, icon, class: className, children }: Props = $props();
// @generated:end

// @generated:start classes
const classes = $derived(
  [
    "alert",
    intent ? `alert--${intent}` : null,
    level ? `alert--${level}` : null,
    className,
  ].filter(Boolean).join(" ")
);
// @generated:end

// @custom:start trailing

// @custom:end
</script>

<div class={classes} role="alert" data-fsds-component="alert" data-fsds-box="">
  {#if icon}
  <span class={'alert__icon'} aria-hidden="true">{#if typeof icon === "function"}{@render icon()}{:else}{icon}{/if}</span>
  {/if}
  {@render children?.()}
  {#if dismissible}
  <Button class={'alert__dismiss'} type="button" variant="ghost" onClick={onDismiss} ariaLabel={dismissLabel}>
    <span aria-hidden="true">×</span>
  </Button>
  {/if}
</div>
