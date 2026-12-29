<script setup lang="ts">
// @generated:start imports
import { computed } from "vue";
const FsdsNodeContent = (props: { value?: import('vue').VNodeChild }) => props.value;
import Icon from "../Icon/Icon.vue";
// @generated:end

// @custom:start imports

// @custom:end

// @generated:start types
export type BadgeVariant = "default" | "status" | "counter" | "tag";
export type BadgeIntent = "info" | "success" | "warning" | "danger";
export type BadgeSize = "sm" | "md" | "lg";
// @generated:end

// @custom:start types

// @custom:end

// @generated:start props
interface Props {
  variant?: BadgeVariant;
  intent?: BadgeIntent;
  size?: BadgeSize;
  icon?: import('vue').VNodeChild;
  showStatusIcon?: boolean;
  class?: string;
  dataTestid?: string;
}
// @generated:end

// @generated:start defineProps
const props = withDefaults(defineProps<Props>(), {
  showStatusIcon: undefined,
});
// @generated:end

// @generated:start classes
const classNames = computed(() => [
  "badge",
  props.variant ? `badge--${props.variant}` : null,
  props.intent ? `badge--${props.intent}` : null,
  props.size ? `badge--${props.size}` : null,
  props.class,
].filter(Boolean).join(" "));
// @generated:end

// @custom:start trailing

// @custom:end
</script>

<template>
  <span :class="classNames" :data-testid="props.dataTestid" data-fsds-component="badge" data-fsds-box="">
    <span v-if="props.icon !== undefined && props.icon !== null" :class="'badge__icon'" aria-hidden="true">
      <FsdsNodeContent :value="props.icon" />
    </span>
    <span v-if="props.icon === undefined && props.variant === 'status' && props.showStatusIcon !== false" :class="'badge__icon'" aria-hidden="true">
      <Icon name="star" size="sm" />
    </span>
    <span :class="'badge__content'">
      <slot />
    </span>
  </span>
</template>
