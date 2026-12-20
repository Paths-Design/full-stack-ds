// @generated:start imports
import { type Ref } from "vue";
import { useControllableState } from "../../primitives/index.js";
// @generated:end

// @custom:start imports

// @custom:end

// @generated:start types
export interface UseRadioGroupOptions {
  value?: () => string | undefined;
  defaultValue?: string;
  onChange?: (value: string) => void;
}

export interface UseRadioGroupResult {
  selection: Ref<string | undefined>;
  setSelection: (next: string) => void;
  resetSelection: () => string | undefined;
  getSelectionResetTarget: () => string | undefined;
}
// @generated:end

// @custom:start types

// @custom:end

// @generated:start hook
export function useRadioGroup(options: UseRadioGroupOptions = {}): UseRadioGroupResult {
  const { value: selection, set: setSelection, reset: resetSelection, getResetTarget: getSelectionResetTarget } = useControllableState<string | undefined>({
    controlled: options.value,
    defaultValue: options.defaultValue,
    onChange: (next) => { if (next !== undefined) options.onChange?.(next); },
  });

  return {
    selection,
    setSelection,
    resetSelection,
    getSelectionResetTarget,
  };
}
// @generated:end

// @custom:start trailing

// @custom:end
