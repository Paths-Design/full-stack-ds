<script module lang="ts">
// @generated:start publicTypes
export type OTPMode = "numeric" | "alphanumeric";
// @generated:end
</script>

<script lang="ts">
// @generated:start imports
import { useOTP } from "./useOTP.svelte.js";
// @generated:end

// @custom:start imports

// @custom:end

// @generated:start types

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
}

let { length = 6, name, value, defaultValue, onChange, onComplete, mode = "numeric", disabled, readOnly, label, fieldLabel, ariaDescribedby, class: className }: Props = $props();
// @generated:end

// @generated:start hook
const behavior = useOTP({
  value: () => value,
  defaultValue: () => defaultValue,
  onChange: () => onChange,
});
// @generated:end

// @generated:start classes
const classes = $derived(
  [
    "otp",
    mode ? `otp--${mode}` : null,
    disabled ? "otp--disabled" : null,
    className,
  ].filter(Boolean).join(" ")
);
// @generated:end

// @custom:start trailing

// @custom:end
</script>

<div class={classes} role="group" aria-label={label} aria-describedby={ariaDescribedby} data-fsds-component="otp" data-fsds-box="">
  <div class={'otp__group'}>
    {#each Array(length) as _, index (index)}
    <input class={'otp__field'} type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="1" oninput={(e) => {
        const nativeEvent = 'nativeEvent' in e ? e.nativeEvent : e;
        if (nativeEvent && typeof nativeEvent === 'object' && 'isComposing' in nativeEvent && nativeEvent.isComposing) return;
        const target = (e.currentTarget as HTMLInputElement);
        const fields = Array.from(target.parentElement?.querySelectorAll('input') ?? []);
        const current = String(behavior.value ?? '');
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
      }} onkeydown={(e) => {
        const nativeEvent = 'nativeEvent' in e ? e.nativeEvent : e;
        if (nativeEvent && typeof nativeEvent === 'object' && 'isComposing' in nativeEvent && nativeEvent.isComposing) return;
        const target = (e.currentTarget as HTMLInputElement);
        const fields = Array.from(target.parentElement?.querySelectorAll('input') ?? []);
        const current = String(behavior.value ?? '');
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
      }} disabled={disabled} aria-label={fieldLabel} aria-readonly={readOnly} data-otp-index={index} value={(behavior.value ?? '').charAt(index).trim()} readonly={readOnly} />
    {/each}
  </div>
  {#each fsdsFormValues(behavior.value, 'string', false) as entry, index (index)}<input type="hidden" data-fsds-form-value="" name={name} value={entry} disabled={disabled} />{/each}
</div>
