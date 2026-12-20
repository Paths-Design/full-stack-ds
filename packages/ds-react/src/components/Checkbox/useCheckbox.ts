// @generated:start imports
import { useControllableState } from "../../primitives/hooks";
// @generated:end

// @custom:start imports

// @custom:end

// @generated:start types
export interface UseCheckboxOptions {
  /** Controlled "checked" value. */
  checked?: boolean;
  /** Initial uncontrolled "checked" value. */
  defaultChecked?: boolean;
  /** Called when "checked" changes. */
  onChange?: (value: boolean) => void;
}

export interface UseCheckboxResult {
  checked: boolean;
  setChecked: (next: boolean) => void;
  resetChecked: () => boolean;
  getCheckedResetTarget: () => boolean;
}
// @generated:end

// @custom:start types

// @custom:end

// @generated:start hook
export function useCheckbox(options: UseCheckboxOptions = {}): UseCheckboxResult {
  const [checked, setChecked, resetChecked, getCheckedResetTarget] = useControllableState<boolean>({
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
