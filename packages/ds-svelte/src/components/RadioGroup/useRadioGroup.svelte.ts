// @generated:start imports
import { createControllableState } from "../../primitives/index.js";
// @generated:end

// @custom:start imports

// @custom:end

// @generated:start types
export interface UseRadioGroupOptions {
  value?: () => string | undefined;
  defaultValue?: () => string | undefined;
  onChange?: () => ((value: string) => void) | undefined;
}

export interface UseRadioGroupResult {
  readonly selection: string | undefined;
  setSelection(next: string): void;
  resetSelection(): string | undefined;
  getSelectionResetTarget(): string | undefined;
}
// @generated:end

// @custom:start types

// @custom:end

// @generated:start hook
export function useRadioGroup(opts: UseRadioGroupOptions = {}): UseRadioGroupResult {
  const selectionState = createControllableState<string | undefined>({
    controlled: opts.value,
    defaultValue: opts.defaultValue?.(),
    onChange: (next) => { if (next !== undefined) opts.onChange?.()?.(next); },
  });

  return {
    get selection() { return selectionState.value; },
    setSelection(v) { selectionState.set(v); },
    resetSelection() { return selectionState.reset(); },
    getSelectionResetTarget() { return selectionState.getResetTarget(); },
  };
}
// @generated:end

// @custom:start trailing

// @custom:end
