<script setup lang="ts">
// @generated:start imports
import { computed, useId } from "vue";
import { useToast } from "./useToast.js";
import { useAutoDismiss } from "../../primitives/index.js";
import Icon from "../Icon/Icon.vue";
// @generated:end

// @custom:start imports

// @custom:end

// @generated:start types
export type ToastVariant = "info" | "success" | "warning" | "error";
export type ToastPoliteness = "polite" | "assertive";
// @generated:end

// @custom:start types

// @custom:end

// @generated:start props
interface Props {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  title?: string;
  variant?: ToastVariant;
  politeness?: ToastPoliteness;
  duration?: number | null;
  regionLabel: string;
  dismissLabel: string;
  class?: string;
  dataTestid?: string;
}
// @generated:end

// @generated:start defineProps
const props = withDefaults(defineProps<Props>(), {
  open: undefined,
  variant: "info",
  politeness: "polite",
});
// @generated:end

// @generated:start hook
const behavior = useToast({
  open: () => props.open,
  onOpenChange: (...args) => props.onOpenChange?.(...args),
});

const autoDismiss = useAutoDismiss({
  open: () => Boolean(behavior.open.value),
  durationMs: () => props.duration === undefined ? 6000 : props.duration,
    reducedMotionSteps: 10,
  onDismiss: () => behavior.setOpen(false),
});
// @generated:end

// @generated:start classes
const classNames = computed(() => [
  "toast",
  props.variant ? `toast--${props.variant}` : null,
  props.politeness ? `toast--${props.politeness}` : null,
  props.class,
].filter(Boolean).join(" "));
// @generated:end

// @generated:start fieldAssociation
const instanceId = useId();
// @generated:end

// @custom:start trailing

// @custom:end
</script>

<template>
  <Teleport to="body">
    <div :class="classNames" :aria-label="props.regionLabel" :aria-live="props.politeness" role="region" :data-testid="props.dataTestid" data-fsds-component="toast" data-fsds-box="" v-on="autoDismiss.pauseListeners">
      <div v-if="behavior.open.value" :class="'toast__item'" role="status" @keydown="behavior.handleItemKeydown" tabindex="-1" :aria-labelledby="props.title ? `${instanceId}-title` : undefined">
        <div :class="'toast__row'">
          <div v-if="props.title" :class="'toast__title'" :id="`${instanceId}-title`">
            {{ props.title }}
          </div>
          <div :class="'toast__description'">
            <slot />
          </div>
          <div v-if="$slots.action" :class="'toast__action'">
            <slot name="action" />
          </div>
          <button :class="'toast__close'" type="button" @click="() => behavior.setOpen(!behavior.open.value)" :aria-label="props.dismissLabel">
            <Icon name="x" size="sm" />
          </button>
        </div>
        <div :class="'toast__progress'" hidden :ref="autoDismiss.bindProgress" aria-hidden="true"></div>
      </div>
    </div>
  </Teleport>
</template>
