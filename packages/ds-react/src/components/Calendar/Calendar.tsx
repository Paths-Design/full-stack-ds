// @generated:start imports
import { type HTMLAttributes, type ReactNode, useEffect, useRef } from "react";
import { watchFormReset } from "../../primitives/watch-form-reset";
import { Stack } from "../../primitives";
import { useCalendar } from "./useCalendar";
import { useDateGrid } from "../../primitives/hooks/useDateGrid.js";
import "./Calendar.css";
// @generated:end

// @custom:start imports

// @custom:end

// @generated:start types
export type CalendarMode = "single" | "range";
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

function fsdsFormOptions(live: string[], defaults: string[]) {
  const same = live.length === defaults.length && live.every((value, index) => value === defaults[index]);
  // Keep reset options at stable indices. Index-tracked renderers can
  // discard trailing edits after a native reset without losing selection.
  const options = defaults.map(value => ({ value, selected: same, defaultSelected: true }));
  if (!same) {
    for (const value of live) options.push({ value, selected: true, defaultSelected: false });
  }
  return options;
}

function fsdsObserveSubmission(
  carrier: HTMLSelectElement, reset: () => void, edit: { current?: unknown; revision?: number } | undefined = undefined,
) {
  let active = true;
  const watcher = watchFormReset(() => [carrier], event => {
    fsdsResetSubmission(event, carrier, () => active, reset, edit);
  });
  return () => {
    active = false;
    watcher.dispose();
  };
}

// The browser applies defaultSelected and defaultValue synchronously after
// reset dispatch. Preserve the live values in case a later listener cancels.
function fsdsResetSubmission(
  event: Event, carrier: HTMLSelectElement, active: () => boolean,
  commit: () => void, edit: { current?: unknown; revision?: number } | undefined = undefined,
) {
  const owner = carrier.form;
  if (!owner || owner !== event.target) return;
  const pending = edit?.current;
  const revision = edit?.revision;
  let initial = "";
  for (const option of Array.from(carrier.options)) {
    const live = option.selected;
    option.defaultSelected = option.dataset.fsdsDefault === "1";
    if (option.defaultSelected) initial = option.value;
    if (option.selected !== live) option.selected = live;
  }
  if (edit) {
    const cells = carrier.parentElement?.querySelectorAll("input");
    cells?.forEach((cell, index) => {
      const live = cell.value;
      cell.defaultValue = initial.charAt(index).trim();
      if (cell.value !== live) cell.value = live;
    });
  }
  const finish = () => {
    if (event.defaultPrevented || !active() || !carrier.isConnected || carrier.form !== owner) return;
    // Confirmation can consume the captured edit without making a request.
    // New partial requests still advance the revision even if both slots are empty.
    if (edit && (edit.revision !== revision || (edit.current !== undefined && edit.current !== pending))) return;
    if (edit) edit.current = undefined;
    commit();
  };
  queueMicrotask(() => {
    if (event.eventPhase === Event.NONE) finish();
    else setTimeout(finish, 0);
  });
}

// @generated:end

// @custom:start types

// @custom:end

// @generated:start props
export interface CalendarProps extends Omit<HTMLAttributes<HTMLDivElement>, "ariaLabel" | "ariaLabelledby" | "caption" | "children" | "className" | "data-testid" | "defaultMonth" | "defaultValue" | "disabled" | "locale" | "maxDate" | "minDate" | "mode" | "month" | "name" | "nextMonthLabel" | "onChange" | "onMonthChange" | "previousMonthLabel" | "shouldCloseOnSelect" | "value"> {
  caption?: string;
  ariaLabel?: string;
  ariaLabelledby?: string;
  month?: Date;
  defaultMonth?: Date;
  onMonthChange?: (month: Date) => void;
  name?: string;
  value?: Date | Date[] | null;
  defaultValue?: Date | Date[] | null;
  onChange?: (value: Date | Date[] | null) => void;
  mode?: CalendarMode;
  disabled?: boolean;
  minDate?: Date;
  maxDate?: Date;
  locale?: string;
  shouldCloseOnSelect?: boolean;
  previousMonthLabel: string;
  nextMonthLabel: string;
  className?: string;
  "data-testid"?: string;
}
// @generated:end

// @generated:start subcomponents
export interface CalendarHeaderProps {
  children?: ReactNode;
  className?: string;
  "data-testid"?: string;
}

export function CalendarHeader({
  children,
  className,
  "data-testid": testId,
}: CalendarHeaderProps) {
  const classNames = ["calendar__header", className].filter(Boolean).join(" ");
  return (
    <Stack className={classNames} data-testid={testId}>
      {children}
    </Stack>
  );
}
// @generated:end

// @generated:start component
export function Calendar({
  value: controlledValue,
  defaultValue,
  onChange,
  month: controlledMonth,
  defaultMonth,
  onMonthChange,
  mode = "single",
  disabled,
  className,
  "data-testid": testId,
  caption,
  ariaLabel,
  ariaLabelledby,
  name,
  minDate,
  maxDate,
  locale,
  shouldCloseOnSelect = true,
  previousMonthLabel,
  nextMonthLabel,
  ...rest
}: CalendarProps) {
  const { value, setValue, resetValue, getValueResetTarget, month, setMonth } = useCalendar({
    value: controlledValue,
    defaultValue,
    onChange,
    month: controlledMonth,
    defaultMonth,
    onMonthChange,
    shouldCloseOnSelect,
  });

  const submission = useRef<HTMLSelectElement>(null);
  useEffect(() => {
    const element = submission.current;
    if (element) return fsdsObserveSubmission(element, resetValue);
  }, [resetValue]);
  const dateGrid = useDateGrid({ value: value, month: month, mode: mode, locale: locale, minDate: minDate, maxDate: maxDate, disabled: disabled, caption: caption, onValueChange: setValue, onMonthChange: setMonth });
  const classNames = [
    "calendar",
    mode && `calendar--${mode}`,
    disabled && "calendar--disabled",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  return (
  <div className={`${classNames}`} role="group" aria-label={ariaLabel} aria-labelledby={ariaLabelledby} data-testid={testId} data-fsds-component="calendar" data-fsds-box="" {...rest}>
    <div className="calendar__header">
      <button className="calendar__nav" type="button" data-calendar-nav="previous" onClick={dateGrid.previous} aria-label={previousMonthLabel} aria-disabled={dateGrid.state.previousDisabled}>
        <span aria-hidden="true">
          {"‹"}
        </span>
      </button>
      <span className="calendar__caption" aria-live="polite">
        {dateGrid.state.caption}
      </span>
      <button className="calendar__nav" type="button" data-calendar-nav="next" onClick={dateGrid.next} aria-label={nextMonthLabel} aria-disabled={dateGrid.state.nextDisabled}>
        <span aria-hidden="true">
          {"›"}
        </span>
      </button>
    </div>
    <table className="calendar__grid" role="grid" onKeyDown={dateGrid.keydown} aria-label={dateGrid.state.caption} aria-multiselectable={dateGrid.state.multiselectable} ref={dateGrid.bindGrid}>
      <thead>
        <tr role="row">
          {(dateGrid.state.weekdays ?? []).map((item, index) => (
            <th className="calendar__weekday" role="columnheader" scope="col" aria-label={item.long} key={index}>
              <span>
                {item.short}
              </span>
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {(dateGrid.state.weeks ?? []).map((week, row) => (
          <tr role="row" key={row}>
            {(week.days ?? []).map((day, column) => (
              <td className="calendar__day" role="gridcell" onClick={() => dateGrid.select(day)} tabIndex={day.tabIndex} aria-label={day.fullLabel} aria-selected={day.selected} aria-current={day.current} aria-disabled={day.disabled} data-date={day.key} data-outside-month={day.outsideMonth} key={column}>
                <span>
                  {day.label}
                </span>
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
    <select multiple hidden data-fsds-form-value="" ref={submission} name={name} disabled={disabled}>{fsdsFormOptions(fsdsFormValues(value, 'date', true), fsdsFormValues(getValueResetTarget(), 'date', true)).map((entry, index) => <option key={index} value={entry.value} data-fsds-default={entry.defaultSelected ? "1" : undefined} ref={option => { if (option) { option.defaultSelected = entry.defaultSelected; option.selected = entry.selected; } }} />)}</select>
  </div>
  );
}
// @generated:end

// @custom:start trailing

// @custom:end
