<script setup lang="ts">
// @generated:start imports
import { computed, useId, useSlots } from "vue";
import { createFieldScope } from "../../primitives/hooks/useFieldAssociation.js";
import FieldControlScope from "../../primitives/FieldControlScope.vue";
import { useField } from "./useField.js";
// @generated:end

// @custom:start imports

// @custom:end

// @generated:start types
export type FieldStatus = "idle" | "validating" | "valid" | "invalid";
// @generated:end

// @custom:start types

// @custom:end

// @generated:start props
interface Props {
  name: string;
  id?: string;
  required?: boolean;
  disabled?: boolean;
  readOnly?: boolean;
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  validate?: ((value: string, context: { name: string; touched: boolean; dirty: boolean }) => string | string[] | null | Promise<string | string[] | null>);
  status?: FieldStatus;
  validating?: boolean;
  class?: string;
  dataTestid?: string;
}
// @generated:end

// @generated:start defineProps
const props = withDefaults(defineProps<Props>(), {
  required: undefined,
  disabled: undefined,
  readOnly: undefined,
  validating: undefined,
});
// @generated:end

// @generated:start hook
const behavior = useField({
  value: () => props.value,
  defaultValue: props.defaultValue,
  onChange: (...args) => props.onChange?.(...args),
});
// @generated:end

// @generated:start classes
const classNames = computed(() => [
  "field",
  props.status ? `field--${props.status}` : null,
  props.disabled ? "field--disabled" : null,
  props.class,
].filter(Boolean).join(" "));
// @generated:end

// @generated:start fieldAssociation
const instanceId = useId();
const slots = useSlots();
const fieldAssociationValue = computed(() => ({
  controlId: props.id || (props.name ? props.name.replace(/\s+/g, "-") + "-" : "") + `${instanceId}-control`,
  name: props.name,
  value: props.value,
  onChange: props.onChange,
  defaultValue: props.defaultValue,
  describedBy: [slots.help && props.status !== 'invalid' ? `${instanceId}-help` : null, slots.error && props.status === 'invalid' ? `${instanceId}-error` : null].filter(Boolean).join(' ') || undefined,
}));
const { fieldContext, fieldLabelTarget, FieldControlContent } = createFieldScope(fieldAssociationValue, "control");
// @generated:end

// @custom:start trailing

// @custom:end
</script>

<template>
  <div :class="classNames" :aria-labelledby="$slots.label ? `${instanceId}-label` : undefined" role="group" :data-testid="props.dataTestid" data-fsds-component="field" data-fsds-box="">
    <div :class="'field__header'">
      <label :class="'field__label'" :id="`${instanceId}-label`" :for="fieldLabelTarget">
        <slot name="label" />
      </label>
    </div>
    <div :class="'field__control'">
      <FieldControlScope :context="fieldContext"><FieldControlContent /></FieldControlScope>
    </div>
    <div :class="'field__meta'">
      <span :class="'field__help'" :id="`${instanceId}-help`">
        <slot name="help" />
      </span>
      <span :class="'field__error'" :id="`${instanceId}-error`">
        <slot name="error" />
      </span>
      <span v-if="props.validating" :class="'field__validatingIndicator'">
        <slot name="validatingIndicator" />
      </span>
    </div>
  </div>
</template>
