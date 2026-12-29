<script setup lang="ts">
// @generated:start imports
import { computed } from "vue";
import { useCalendar } from "./useCalendar.js";
import { watchFormReset } from "../../primitives/watch-form-reset.js";
import { useDateGrid } from "../../primitives/hooks/useDateGrid.js";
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
interface Props {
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
  class?: string;
  dataTestid?: string;
}
// @generated:end

// @generated:start defineProps
const props = withDefaults(defineProps<Props>(), {
  mode: "single",
  disabled: undefined,
  shouldCloseOnSelect: true,
});
// @generated:end

// @generated:start hook
const behavior = useCalendar({
  value: () => props.value,
  defaultValue: props.defaultValue,
  onChange: (...args) => props.onChange?.(...args),
  month: () => props.month,
  defaultMonth: props.defaultMonth,
  onMonthChange: (...args) => props.onMonthChange?.(...args),
  get shouldCloseOnSelect() { return props.shouldCloseOnSelect; },
});
const dateGrid = useDateGrid(() => ({ value: behavior.value.value, month: behavior.month.value, mode: props.mode, locale: props.locale, minDate: props.minDate, maxDate: props.maxDate, disabled: props.disabled, caption: props.caption, onValueChange: behavior.setValue, onMonthChange: behavior.setMonth }));
let stopSubmission: (() => void) | undefined;
const vSubmission = {
  mounted(element: HTMLSelectElement) {
    stopSubmission = fsdsObserveSubmission(element, behavior.resetValue);
  },
  unmounted() { stopSubmission?.(); },
};
// @generated:end

// @generated:start classes
const classNames = computed(() => [
  "calendar",
  props.mode ? `calendar--${props.mode}` : null,
  props.disabled ? "calendar--disabled" : null,
  props.class,
].filter(Boolean).join(" "));
// @generated:end

// @custom:start trailing

// @custom:end
</script>

<template>
  <div :class="classNames" role="group" :aria-label="props.ariaLabel" :aria-labelledby="props.ariaLabelledby" :data-testid="props.dataTestid" data-fsds-component="calendar" data-fsds-box="">
    <div :class="'calendar__header'">
      <button :class="'calendar__nav'" type="button" data-calendar-nav="previous" @click="dateGrid.previous" :aria-label="props.previousMonthLabel" :aria-disabled="dateGrid.state.previousDisabled">
        <span aria-hidden="true">
          ‹
        </span>
      </button>
      <span :class="'calendar__caption'" aria-live="polite">
        {{ dateGrid.state.caption }}
      </span>
      <button :class="'calendar__nav'" type="button" data-calendar-nav="next" @click="dateGrid.next" :aria-label="props.nextMonthLabel" :aria-disabled="dateGrid.state.nextDisabled">
        <span aria-hidden="true">
          ›
        </span>
      </button>
    </div>
    <table :class="'calendar__grid'" :ref="dateGrid.bindGrid" role="grid" @keydown="dateGrid.keydown" :aria-label="dateGrid.state.caption" :aria-multiselectable="dateGrid.state.multiselectable">
      <thead>
        <tr role="row">
          <th v-for="(item, index) in (dateGrid.state.weekdays ?? [])" :key="index" :class="'calendar__weekday'" role="columnheader" scope="col" :aria-label="item.long">
            <span>
              {{ item.short }}
            </span>
          </th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="(week, row) in (dateGrid.state.weeks ?? [])" :key="row" role="row">
          <td v-for="(day, column) in (week.days ?? [])" :key="column" :class="'calendar__day'" role="gridcell" @click="() => dateGrid.select(day)" :tabindex="day.tabIndex" :aria-label="day.fullLabel" :aria-selected="day.selected" :aria-current="day.current" :aria-disabled="day.disabled" :data-date="day.key" :data-outside-month="day.outsideMonth">
            <span>
              {{ day.label }}
            </span>
          </td>
        </tr>
      </tbody>
    </table>
    <select multiple hidden data-fsds-form-value="" v-submission :name="props.name" :disabled="props.disabled"><option v-for="(entry, index) in fsdsFormOptions(fsdsFormValues(behavior.value.value, 'date', true), fsdsFormValues(behavior.getValueResetTarget(), 'date', true))" :key="index" :value="entry.value" :selected="entry.selected" :data-fsds-default="entry.defaultSelected ? '1' : undefined"></option></select>
  </div>
</template>
