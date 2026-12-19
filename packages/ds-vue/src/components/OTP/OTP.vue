<script setup lang="ts">
// @generated:start imports
import { computed } from "vue";
import { useOTP } from "./useOTP.js";
// @generated:end

// @custom:start imports

// @custom:end

// @generated:start types
export type OTPMode = "numeric" | "alphanumeric";
function fsdsFormValues(value: unknown, encoding: "date" | "string", omitEmpty: boolean): string[] {
  const values = Array.isArray(value) ? value : value == null ? [] : [value];
  return values.flatMap((item: unknown) => {
    if (encoding === "date") {
      if (!(item instanceof Date) || !Number.isFinite(item.getTime())) return [];
      const year = String(item.getFullYear()).padStart(4, "0");
      return [year + "-" + String(item.getMonth() + 1).padStart(2, "0") + "-" + String(item.getDate()).padStart(2, "0")];
    }
    if (typeof item !== "string" || (omitEmpty && item === "")) return [];
    return [item];
  });
}

// @generated:end

// @custom:start types

// @custom:end

// @generated:start props
interface Props {
  length?: number;
  name?: string;
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  onComplete?: (value: string) => void;
  mode?: OTPMode;
  disabled?: boolean;
  readOnly?: boolean;
  label: string;
  fieldLabel: string;
  ariaDescribedby?: string;
  class?: string;
  dataTestid?: string;
}
// @generated:end

// @generated:start defineProps
const props = withDefaults(defineProps<Props>(), {
  length: 6,
  mode: "numeric",
  disabled: undefined,
  readOnly: undefined,
});
// @generated:end

// @generated:start hook
const behavior = useOTP({
  value: () => props.value,
  defaultValue: props.defaultValue,
  onChange: (...args) => props.onChange?.(...args),
});
// @generated:end

// @generated:start classes
const classNames = computed(() => [
  "otp",
  props.mode ? `otp--${props.mode}` : null,
  props.disabled ? "otp--disabled" : null,
  props.class,
].filter(Boolean).join(" "));
// @generated:end

// @custom:start trailing

// @custom:end
</script>

<template>
  <div :class="classNames" role="group" :aria-label="props.label" :aria-describedby="props.ariaDescribedby" :data-testid="props.dataTestid" data-fsds-component="otp" data-fsds-box="">
    <div :class="'otp__group'">
      <input v-for="(_, index) in Array(props.length)" :key="index" :class="'otp__field'" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="1" @input="(e) => {
        const nativeEvent = 'nativeEvent' in e ? e.nativeEvent : e;
        if (nativeEvent && typeof nativeEvent === 'object' && 'isComposing' in nativeEvent && nativeEvent.isComposing) return;
        const target = (e.target as HTMLInputElement);
        const fields = Array.from(target.parentElement?.querySelectorAll('input') ?? []);
        const current = String(behavior.value.value ?? '');
        const key = 'key' in e ? e.key : '';
        if (target.disabled) return;
        if (e.type === 'keydown' && (key === 'ArrowLeft' || key === 'ArrowRight')) {
          e.preventDefault();
          fields[index + (key === 'ArrowLeft' ? -1 : 1)]?.focus();
          return;
        }
        if (target.readOnly) { target.value = current.charAt(index).trim(); return; }
        if (e.type === 'keydown' && key !== 'Backspace') return;
        if (e.type === 'keydown') e.preventDefault();
        const char = e.type === 'keydown' ? '' : target.value.slice(-1);
        target.value = current.charAt(index).trim();
        behavior.setValue((current.padEnd(index, ' ').slice(0, index) + (char || ' ') + current.slice(index + 1)).trimEnd());
        if (e.type === 'keydown' || char) fields[index + (e.type === 'keydown' ? -1 : 1)]?.focus();
      }" @keydown="(e) => {
        const nativeEvent = 'nativeEvent' in e ? e.nativeEvent : e;
        if (nativeEvent && typeof nativeEvent === 'object' && 'isComposing' in nativeEvent && nativeEvent.isComposing) return;
        const target = (e.target as HTMLInputElement);
        const fields = Array.from(target.parentElement?.querySelectorAll('input') ?? []);
        const current = String(behavior.value.value ?? '');
        const key = 'key' in e ? e.key : '';
        if (target.disabled) return;
        if (e.type === 'keydown' && (key === 'ArrowLeft' || key === 'ArrowRight')) {
          e.preventDefault();
          fields[index + (key === 'ArrowLeft' ? -1 : 1)]?.focus();
          return;
        }
        if (target.readOnly) { target.value = current.charAt(index).trim(); return; }
        if (e.type === 'keydown' && key !== 'Backspace') return;
        if (e.type === 'keydown') e.preventDefault();
        const char = e.type === 'keydown' ? '' : target.value.slice(-1);
        target.value = current.charAt(index).trim();
        behavior.setValue((current.padEnd(index, ' ').slice(0, index) + (char || ' ') + current.slice(index + 1)).trimEnd());
        if (e.type === 'keydown' || char) fields[index + (e.type === 'keydown' ? -1 : 1)]?.focus();
      }" :disabled="props.disabled" :aria-label="props.fieldLabel" :aria-readonly="props.readOnly" :data-otp-index="index" :value="(behavior.value.value ?? '').charAt(index).trim()" :readonly="props.readOnly" />
    </div>
    <input v-for="(entry, index) in fsdsFormValues(behavior.value.value, 'string', false)" :key="index" type="hidden" data-fsds-form-value="" :name="props.name" :value="entry" :disabled="props.disabled" />
  </div>
</template>
