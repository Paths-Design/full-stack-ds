<script lang="ts">
// @generated:start imports
import { createNativeFormReset } from "../../primitives/native-form-reset.js";
import { requestNativeTextChange } from "../../primitives/interaction.js";
import { useInput } from "./useInput.svelte.js";
import { useFieldAssociation } from "../../primitives/index.js";
// @generated:end

// @custom:start imports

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
}

let { type, value, defaultValue, onChange, placeholder, disabled, invalid, required, name, ariaLabel, ariaLabelledby, class: className }: Props = $props();
// @generated:end

// @generated:start hook
const fieldAssociation = useFieldAssociation();
const behavior = useInput({
  value: () => value ?? (defaultValue === undefined ? fieldAssociation?.()?.value : undefined),
  defaultValue: () => defaultValue ?? fieldAssociation?.()?.defaultValue,
  onChange: () => next => { const child = onChange; const owner = fieldAssociation?.()?.onChange; child?.(next); if (owner !== child) owner?.(next); },
});
const nativeFormReset = createNativeFormReset(() => behavior.resetValue(), () => behavior.value, () => behavior.getValueResetTarget());
// @generated:end

// @generated:start classes
const classes = $derived(
  [
    "input",
    disabled ? "input--disabled" : null,
    invalid ? "input--invalid" : null,
    className,
  ].filter(Boolean).join(" ")
);
// @generated:end

// @custom:start trailing

// @custom:end
</script>

<input class={classes} use:nativeFormReset oninput={(e) => requestNativeTextChange(e, () => behavior.setValue((e.currentTarget as HTMLInputElement).value), () => behavior.value)} type={type} value={behavior.value} disabled={disabled} aria-invalid={invalid} placeholder={placeholder} name={name ?? fieldAssociation?.().name} required={required} aria-label={ariaLabel} aria-labelledby={ariaLabelledby} id={fieldAssociation?.().controlId} aria-describedby={fieldAssociation?.().describedBy} data-fsds-component="input" data-fsds-box="" />
