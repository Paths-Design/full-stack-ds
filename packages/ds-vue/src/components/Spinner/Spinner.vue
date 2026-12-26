<script setup lang="ts">
// @generated:start imports
import { computed } from "vue";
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
interface Props {
  size?: SpinnerSize;
  thickness?: SpinnerThickness;
  ariaHidden?: boolean;
  label?: string;
  inline?: boolean;
  showAfterMs?: number;
  class?: string;
  dataTestid?: string;
}
// @generated:end

// @generated:start defineProps
const props = withDefaults(defineProps<Props>(), {
  ariaHidden: undefined,
  inline: undefined,
});
// @generated:end

// @generated:start hook
const vAlignEntry = { mounted: fsdsAlignEntry };
// @generated:end

// @generated:start classes
const classNames = computed(() => [
  "spinner",
  props.size ? `spinner--${props.size}` : null,
  props.thickness ? `spinner--${props.thickness}` : null,
  props.class,
].filter(Boolean).join(" "));
// @generated:end

// @custom:start trailing

// @custom:end
</script>

<template>
  <div :class="classNames" :aria-label="props.label" :aria-hidden="props.ariaHidden" :style="{ '--fsds-spinner-delay': props.showAfterMs }" role="status" :data-testid="props.dataTestid" data-fsds-component="spinner" data-fsds-box="" v-align-entry>
    <span :class="'spinner__visual'" aria-hidden="true"></span>
  </div>
</template>
