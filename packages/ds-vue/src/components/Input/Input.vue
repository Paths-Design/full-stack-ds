<script setup lang="ts">
// @generated:start imports
import { computed } from "vue";
import { useFieldAssociation } from "../../primitives/index.js";
import { useInput } from "./useInput.js";
import { createNativeFormReset } from "../../primitives/native-form-reset.js";
import { requestNativeTextChange } from "../../primitives/interaction.js";
// @generated:end

// @custom:start imports

// @custom:end

// @generated:start types

// @generated:end

// @custom:start types

// @custom:end

// @generated:start props
interface Props {
  type?: string;
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  invalid?: boolean;
  required?: boolean;
  name?: string;
  ariaLabel?: string;
  ariaLabelledby?: string;
  class?: string;
  dataTestid?: string;
}
// @generated:end

// @generated:start defineProps
defineOptions({ inheritAttrs: false, fsdsFieldControlRoot: true });

const props = withDefaults(defineProps<Props>(), {
  disabled: undefined,
  invalid: undefined,
  required: undefined,
});
// @generated:end

// @generated:start hook
const fieldAssociation = useFieldAssociation();
const behavior = useInput({
  value: () => props.value ?? (props.defaultValue === undefined ? fieldAssociation?.value?.value : undefined),
  defaultValue: props.defaultValue ?? fieldAssociation?.value?.defaultValue,
  onChange: next => { const child = props.onChange; const owner = fieldAssociation?.value?.onChange; child?.(next); if (owner !== child) owner?.(next); },
});
const vNativeFormReset = createNativeFormReset(() => behavior.resetValue(), () => behavior.value.value, () => behavior.getValueResetTarget());
// @generated:end

// @generated:start classes
const classNames = computed(() => [
  "input",
  props.disabled ? "input--disabled" : null,
  props.invalid ? "input--invalid" : null,
  props.class,
].filter(Boolean).join(" "));
// @generated:end

// @custom:start trailing

// @custom:end
</script>

<template>
  <input :class="classNames" v-native-form-reset @input="(e) => requestNativeTextChange(e, () => behavior.setValue((e.currentTarget as HTMLInputElement).value), () => behavior.value.value)" :type="props.type" :value="behavior.value.value" :disabled="props.disabled" :aria-invalid="props.invalid" :placeholder="props.placeholder" :name="props.name ?? fieldAssociation?.name" :required="props.required" :aria-label="props.ariaLabel" :aria-labelledby="props.ariaLabelledby" v-bind="$attrs" :id="($attrs.id as string | undefined) || fieldAssociation?.controlId" :aria-describedby="[fieldAssociation?.describedBy, $attrs['aria-describedby']].filter(Boolean).join(' ') || undefined" :data-testid="props.dataTestid" data-fsds-component="input" data-fsds-box="" />
</template>
