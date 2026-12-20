// @generated:start imports
import { type Ref } from "vue";
import { useControllableState } from "../../primitives/index.js";
// @generated:end

// @custom:start imports

// @custom:end

// @generated:start types
export interface UseCheckboxOptions {
  checked?: () => boolean | undefined;
  defaultChecked?: boolean;
  onChange?: (value: boolean) => void;
}

export interface UseCheckboxResult {
  checked: Ref<boolean>;
  setChecked: (next: boolean) => void;
  resetChecked: () => boolean;
  getCheckedResetTarget: () => boolean;
}
// @generated:end

// @custom:start types

// @custom:end

// @generated:start hook
export function useCheckbox(options: UseCheckboxOptions = {}): UseCheckboxResult {
  const { value: checked, set: setChecked, reset: resetChecked, getResetTarget: getCheckedResetTarget } = useControllableState<boolean>({
    controlled: options.checked,
    defaultValue: options.defaultChecked ?? false,
    onChange: options.onChange,
  });

  return {
    checked,
    setChecked,
    resetChecked,
    getCheckedResetTarget,
  };
}
// @generated:end

// @custom:start trailing

// @custom:end
