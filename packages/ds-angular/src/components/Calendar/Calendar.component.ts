// @generated:start imports
import { Component, Input, DestroyRef, inject, ChangeDetectionStrategy, signal, ViewChild, ElementRef, Injector, runInInjectionContext, untracked } from "@angular/core";
import { NgClass, NgFor } from "@angular/common";
import { createReactiveDateGrid } from "../../primitives/date-grid-signal.js";
import { watchFormReset } from "../../primitives/watch-form-reset.js";
import { StackComponent } from "../../primitives/index.js";
import { useCalendar } from "./useCalendar.js";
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

// @generated:start component
@Component({
  selector: "fsds-calendar",
  standalone: true,
  imports: [NgClass, NgFor],
  host: { "data-fsds-component": "calendar" },
  template: `<div [ngClass]="classes()" role="group" [attr.aria-label]="ariaLabel" [attr.aria-labelledby]="ariaLabelledby" data-fsds-box="">
  <div [ngClass]="'calendar__header'">
    <button [ngClass]="'calendar__nav'" type="button" data-calendar-nav="previous" (click)="dateGrid.previous()" [attr.aria-label]="previousMonthLabel" [attr.aria-disabled]="dateGrid.state.previousDisabled">
      <span aria-hidden="true">
        {{ '‹' }}
      </span>
    </button>
    <span [ngClass]="'calendar__caption'" aria-live="polite">
      {{ dateGrid.state.caption }}
    </span>
    <button [ngClass]="'calendar__nav'" type="button" data-calendar-nav="next" (click)="dateGrid.next()" [attr.aria-label]="nextMonthLabel" [attr.aria-disabled]="dateGrid.state.nextDisabled">
      <span aria-hidden="true">
        {{ '›' }}
      </span>
    </button>
  </div>
  <table [ngClass]="'calendar__grid'" #dateGridElement role="grid" (keydown)="dateGrid.keydown($event)" [attr.aria-label]="dateGrid.state.caption" [attr.aria-multiselectable]="dateGrid.state.multiselectable">
    <thead>
      <tr role="row">
        <ng-container *ngFor="let item of (dateGrid.state.weekdays ?? []); let index = index; trackBy: trackByIndex">
          <th [ngClass]="'calendar__weekday'" role="columnheader" scope="col" [attr.aria-label]="item.long">
            <span>
              {{ item.short }}
            </span>
          </th>
        </ng-container>
      </tr>
    </thead>
    <tbody>
      <ng-container *ngFor="let week of (dateGrid.state.weeks ?? []); let row = index; trackBy: trackByIndex">
        <tr role="row">
          <ng-container *ngFor="let day of (week.days ?? []); let column = index; trackBy: trackByIndex">
            <td [ngClass]="'calendar__day'" role="gridcell" (click)="dateGrid.select(day)" [tabindex]="day.tabIndex" [attr.aria-label]="day.fullLabel" [attr.aria-selected]="day.selected" [attr.aria-current]="day.current" [attr.aria-disabled]="day.disabled" [attr.data-date]="day.key" [attr.data-outside-month]="day.outsideMonth">
              <span>
                {{ day.label }}
              </span>
            </td>
          </ng-container>
        </tr>
      </ng-container>
    </tbody>
  </table>
  <select multiple hidden data-fsds-form-value="" [attr.name]="name" [disabled]="disabled">@for (entry of fsdsFormOptions(fsdsFormValues(behavior.value(), 'date', true), fsdsFormValues(behavior.getValueResetTarget(), 'date', true)); track $index) { <option [value]="entry.value" [selected]="entry.selected" [attr.data-fsds-default]="entry.defaultSelected ? '1' : null"></option> }</select>
</div>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CalendarComponent {
  protected readonly fsdsFormValues = fsdsFormValues;
  protected readonly fsdsFormOptions = fsdsFormOptions;
  private readonly submissionHost: HTMLElement = inject(ElementRef).nativeElement;
  private readonly submissionLifetime = inject(DestroyRef);
  ngAfterViewInit(): void {
    const control = this.submissionHost.querySelector<HTMLSelectElement>("select[data-fsds-form-value]");
    if (control) this.submissionLifetime.onDestroy(fsdsObserveSubmission(control, this.behavior.resetValue));
  }
  private readonly inputCaption = signal<string | undefined>(undefined);
  @Input() get caption(): string | undefined { return this.inputCaption(); }
  set caption(value: string | undefined) { this.inputCaption.set(value); }
  @Input() ariaLabel?: string;
  @Input() ariaLabelledby?: string;
  private readonly inputMonth = signal<Date | undefined>(undefined);
  @Input() get month(): Date | undefined { return this.inputMonth(); }
  set month(value: Date | undefined) { this.inputMonth.set(value); }
  @Input() defaultMonth?: Date;
  @Input() onMonthChange?: (month: Date) => void;
  @Input() name?: string;
  private readonly inputValue = signal<Date | Date[] | null | undefined>(undefined);
  @Input() get value(): Date | Date[] | null | undefined { return this.inputValue(); }
  set value(value: Date | Date[] | null | undefined) { this.inputValue.set(value); }
  @Input() defaultValue?: Date | Date[] | null;
  @Input() onChange?: (value: Date | Date[] | null) => void;
  private readonly inputMode = signal<CalendarMode | undefined>(undefined);
  @Input() get mode(): CalendarMode | undefined { return this.inputMode() ?? "single"; }
  set mode(value: CalendarMode | undefined) { this.inputMode.set(value); }
  private readonly inputDisabled = signal<boolean | undefined>(undefined);
  @Input() get disabled(): boolean | undefined { return this.inputDisabled(); }
  set disabled(value: boolean | undefined) { this.inputDisabled.set(value); }
  private readonly inputMinDate = signal<Date | undefined>(undefined);
  @Input() get minDate(): Date | undefined { return this.inputMinDate(); }
  set minDate(value: Date | undefined) { this.inputMinDate.set(value); }
  private readonly inputMaxDate = signal<Date | undefined>(undefined);
  @Input() get maxDate(): Date | undefined { return this.inputMaxDate(); }
  set maxDate(value: Date | undefined) { this.inputMaxDate.set(value); }
  private readonly inputLocale = signal<string | undefined>(undefined);
  @Input() get locale(): string | undefined { return this.inputLocale(); }
  set locale(value: string | undefined) { this.inputLocale.set(value); }
  @Input() shouldCloseOnSelect?: boolean = true;
  @Input({ required: true }) previousMonthLabel!: string;
  @Input({ required: true }) nextMonthLabel!: string;
  @Input() class?: string;

  private destroyRef = inject(DestroyRef);
  private injector = inject(Injector);
  private initializedBehavior?: ReturnType<typeof useCalendar>;
  protected get behavior(): ReturnType<typeof useCalendar> {
    return this.initializedBehavior ??= untracked(() => runInInjectionContext(this.injector, () => {
      const readDismissalShouldCloseOnSelect = () => this.shouldCloseOnSelect;
      return useCalendar({
    value: () => this.value,
    defaultValue: this.defaultValue,
    onChange: (v) => this.onChange?.(v),
    month: () => this.month,
    defaultMonth: this.defaultMonth,
    onMonthChange: (v) => this.onMonthChange?.(v),
    get shouldCloseOnSelect() { return readDismissalShouldCloseOnSelect(); },
    destroyRef: this.destroyRef,
  });
    }));
  }
  protected dateGrid = createReactiveDateGrid(() => ({ value: this.behavior.value(), month: this.behavior.month(), mode: this.mode, locale: this.locale, minDate: this.minDate, maxDate: this.maxDate, disabled: this.disabled, caption: this.caption, onValueChange: (next) => this.behavior.setValue(next), onMonthChange: (next) => this.behavior.setMonth(next) }));
  private dateGridCleanup = this.destroyRef.onDestroy(() => this.dateGrid.destroy());
  @ViewChild("dateGridElement") set dateGridElement(element: ElementRef<HTMLElement> | undefined) {
    this.dateGrid.bindGrid(element?.nativeElement);
  }
  ngAfterViewChecked(): void { this.dateGrid.afterRender(); }

  classes(): string {
    return [
      "calendar",
      (this.mode ?? "single") ? `calendar--${(this.mode ?? "single")}` : null,
      this.disabled ? "calendar--disabled" : null,
      this.class,
    ].filter(Boolean).join(" ");
  }

  protected readonly trackByIndex = (index: number): number => index;
}

@Component({
  selector: "fsds-calendar-header",
  standalone: true,
  imports: [NgClass, StackComponent],
  template: `<fsds-stack [ngClass]="classes()"><ng-content /></fsds-stack>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CalendarHeaderComponent {
  @Input() class?: string;
  @Input() dataTestid?: string;

  classes(): string {
    return ["calendar__header", this.class].filter(Boolean).join(" ");
  }
}
// @generated:end

// @custom:start trailing

// @custom:end
