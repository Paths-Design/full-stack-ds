// @generated:start imports
import { useControllableState } from "../../primitives/hooks";
// @generated:end

// @custom:start imports

// @custom:end

// @generated:start types
export interface UseTextFieldOptions {
  /** Controlled "value" value. */
  value?: string;
  /** Initial uncontrolled "value" value. */
  defaultValue?: string;
  /** Called when "value" changes. */
  onChange?: (value: string) => void;
}

export interface UseTextFieldResult {
  value: string;
  setValue: (next: string) => void;
  resetValue: () => string;
  getValueResetTarget: () => string;
}
// @generated:end

// @custom:start types

// @custom:end

// @generated:start hook
export function useTextField(options: UseTextFieldOptions = {}): UseTextFieldResult {
  const [value, setValue, resetValue, getValueResetTarget] = useControllableState<string>({
    controlled: options.value,
    defaultValue: options.defaultValue ?? "",
    onChange: options.onChange,
  });

  return {
    value,
    setValue,
    resetValue,
    getValueResetTarget,
  };
}
// @generated:end

// @custom:start trailing

// @custom:end
