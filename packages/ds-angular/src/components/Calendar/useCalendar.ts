// @generated:start imports
import { type DestroyRef, type Signal } from "@angular/core";
import { createControllableState, createDismissal } from "../../primitives/index.js";
// @generated:end

// @custom:start imports

// @custom:end

// @generated:start types
export interface UseCalendarOptions {
  value?: () => Date | Date[] | null | undefined;
  defaultValue?: Date | Date[] | null;
  onChange?: (value: Date | Date[] | null) => void;
  month?: () => Date | undefined;
  defaultMonth?: Date;
  onMonthChange?: (value: Date) => void;
  shouldCloseOnSelect?: boolean;
  destroyRef: DestroyRef;
}

export interface UseCalendarResult {
  value: Signal<Date | Date[] | null>;
  setValue: (next: Date | Date[] | null) => void;
  resetValue: () => void;
  getValueResetTarget: () => Date | Date[] | null;
  month: Signal<Date>;
  setMonth: (next: Date) => void;
  panelRef: { nativeElement: HTMLElement | null };
}
// @generated:end

// @custom:start types

// @custom:end

// @generated:start hook
export function useCalendar(options: UseCalendarOptions): UseCalendarResult {
  const { value: value, set: setValue, reset: resetValue, getResetTarget: getValueResetTarget } = createControllableState<Date | Date[] | null>({
    controlled: options.value,
    defaultValue: options.defaultValue ?? undefined as never,
    onChange: options.onChange,
  });

  const { value: month, set: setMonth } = createControllableState<Date>({
    controlled: options.month,
    defaultValue: options.defaultMonth ?? undefined as never,
    onChange: options.onMonthChange,
  });

  const panelRef: { nativeElement: HTMLElement | null } = { nativeElement: null };
  createDismissal({
    open: () => true,
    closeOnEscape: () => true,
    onDismiss: () => { void 0; },
    destroyRef: options.destroyRef,
  });

  return {
    value,
    setValue,
    resetValue,
    getValueResetTarget,
    month,
    setMonth,
    panelRef,
  };
}
// @generated:end

// @custom:start trailing

// @custom:end
