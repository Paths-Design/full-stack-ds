// @generated:start imports
import { useControllableState } from "../../primitives/hooks";
// @generated:end

// @custom:start imports

// @custom:end

// @generated:start types
export interface UseRadioGroupOptions {
  /** Controlled "selection" value. */
  value?: string;
  /** Initial uncontrolled "selection" value. */
  defaultValue?: string;
  /** Called when "selection" changes. */
  onChange?: (value: string) => void;
}

export interface UseRadioGroupResult {
  selection: string | undefined;
  setSelection: (next: string) => void;
  resetSelection: () => string | undefined;
  getSelectionResetTarget: () => string | undefined;
}
// @generated:end

// @custom:start types

// @custom:end

// @generated:start hook
export function useRadioGroup(options: UseRadioGroupOptions = {}): UseRadioGroupResult {
  const [selection, setSelection, resetSelection, getSelectionResetTarget] = useControllableState<string | undefined>({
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
