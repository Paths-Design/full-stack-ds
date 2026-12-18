<script module lang="ts">
// @generated:start publicTypes
export type SelectOption = { value: string; label: string; disabled?: boolean };
export type SelectSize = "sm" | "md" | "lg";
// @generated:end
</script>

<script lang="ts">
// @generated:start imports
import { useSelect } from "./useSelect.svelte.js";
// @generated:end

// @custom:start imports

// @custom:end

// @generated:start types

// @generated:end

// @custom:start types

// @custom:end

// @generated:start props
interface Props {
  "id"?: string;
  "aria-label"?: string;
  "aria-labelledby"?: string;
  "aria-describedby"?: string;
  options: SelectOption[];
  value?: string | string[];
  defaultValue?: string | string[];
  onChange?: (value: string | string[]) => void;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  multiple?: boolean;
  disabled?: boolean;
  triggerLabel: string;
  size?: SelectSize;
  filterFn?: (option: SelectOption, searchTerm: string) => boolean;
  searchable?: boolean;
  empty?: boolean;
  placeholder?: string;
  searchLabel: string;
  ariaDescribedby?: string;
  position?: string;
  class?: string;
}

let { options, value, defaultValue, onChange, open, defaultOpen = true, onOpenChange, multiple, disabled, triggerLabel, size = "md", filterFn, searchable, empty, placeholder, searchLabel, ariaDescribedby, position, id: controlId, "aria-label": controlLabel, "aria-labelledby": controlLabelledBy, "aria-describedby": controlDescribedBy, class: className }: Props = $props();
// @generated:end

// @generated:start hook
const behavior = useSelect({
  value: () => value,
  defaultValue: () => defaultValue,
  onChange: () => onChange,
  open: () => open,
  defaultOpen: () => defaultOpen,
  onOpenChange: () => onOpenChange,
  multiple: () => multiple,
});
let collectionQuery = $state("");
const visibleItems = $derived((!searchable || !collectionQuery.trim() ? options : (options ?? []).filter(item => filterFn ? filterFn(item, collectionQuery) : item.label.toLocaleLowerCase().includes(collectionQuery.trim().toLocaleLowerCase()))));
// @generated:end

// @generated:start classes
const classes = $derived(
  [
    "select",
    size ? `select--${size}` : null,
    position ? `select--${position}` : null,
    behavior.open ? "select--open" : null,
    disabled ? "select--disabled" : null,
    className,
  ].filter(Boolean).join(" ")
);
// @generated:end

// @generated:start fieldAssociation
const instanceId = $props.id();
// @generated:end

// @custom:start trailing

// @custom:end
</script>

<div class={classes} data-fsds-component="select" data-fsds-box="">
  <button class={'select__trigger'} bind:this={behavior.anchorRef.el} type="button" role="combobox" aria-haspopup="listbox" onclick={() => behavior.setOpen(!behavior.open)} onkeydown={behavior.handleTriggerKeydown} id={controlId} aria-labelledby={controlLabelledBy} disabled={disabled} aria-label={controlLabel ?? triggerLabel} aria-describedby={controlDescribedBy ?? ariaDescribedby} aria-expanded={behavior.open} aria-controls={behavior.open ? `${instanceId}-content` : undefined}>
    <span class={'select__text'}>{((options || []).filter(option => (Array.isArray(behavior.selection) ? behavior.selection : [behavior.selection]).includes(option.value)).map(option => option.label).join(', ') || placeholder)}</span>
  </button>
  {#if behavior.open}
  <div class={'select__content'} bind:this={behavior.panelRef.el} role="listbox" onkeydown={behavior.handleContentKeydown} tabindex="-1" id={`${instanceId}-content`}>
    {#if searchable}
    <div class={'select__search'}>
      <input class={'select__searchInput'} bind:value={collectionQuery} type="text" aria-label={searchLabel} disabled={disabled} />
    </div>
    {/if}
    <div class={'select__options'}>
      {#each (visibleItems ?? []) as item, index (index)}
      <button class={'select__option'} role="option" type="button" onclick={() => behavior.setSelection(multiple ? ((Array.isArray(behavior.selection) ? behavior.selection : behavior.selection == null ? [] : [behavior.selection]).includes(item.value) ? (Array.isArray(behavior.selection) ? behavior.selection : behavior.selection == null ? [] : [behavior.selection]).filter((v) => v !== item.value) : [...(Array.isArray(behavior.selection) ? behavior.selection : behavior.selection == null ? [] : [behavior.selection]), item.value]) : item.value)} onkeydown={(e) => behavior.handleOptionKeydown(e, item.value)} tabindex="-1" aria-selected={(Array.isArray(behavior.selection) ? behavior.selection.includes(item.value) : item.value === behavior.selection)} data-value={item.value} disabled={item.disabled} aria-disabled={item.disabled}>
        <span>{item.label}</span>
      </button>
      {/each}
    </div>
    {#if empty}
    <div class={'select__emptyState'}></div>
    {/if}
  </div>
  {/if}
</div>
