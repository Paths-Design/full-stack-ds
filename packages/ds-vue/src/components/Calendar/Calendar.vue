<script setup lang="ts">
// @generated:start imports
import { computed } from "vue";
import { useCalendar } from "./useCalendar.js";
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
    <table :class="'calendar__grid'" role="grid" @keydown="dateGrid.keydown" :aria-label="dateGrid.state.caption" :aria-multiselectable="dateGrid.state.multiselectable">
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
    <input v-for="(entry, index) in fsdsFormValues(behavior.value.value, 'date', true)" :key="index" type="hidden" data-fsds-form-value="" :name="props.name" :value="entry" :disabled="props.disabled" />
  </div>
</template>
