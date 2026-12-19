// @generated:start imports
import { Component, Input, DestroyRef, inject, ChangeDetectionStrategy, signal, Injector, runInInjectionContext, untracked } from "@angular/core";
import { NgClass, NgFor } from "@angular/common";
import { StackComponent } from "../../primitives/index.js";
import { useOTP } from "./useOTP.js";
// @generated:end

// @custom:start imports

// @custom:end

// @generated:start types
export type OTPMode = "numeric" | "alphanumeric";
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

// @generated:start component
@Component({
  selector: "fsds-otp",
  standalone: true,
  imports: [NgClass, NgFor],
  host: { "data-fsds-component": "otp" },
  template: `<div [ngClass]="classes()" role="group" [attr.aria-label]="label" [attr.aria-describedby]="ariaDescribedby" data-fsds-box="">
  <div [ngClass]="'otp__group'">
    <ng-container *ngFor="let _ of arrayFromCount((length ?? 6)); let index = index; trackBy: trackByIndex">
      <input [ngClass]="'otp__field'" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="1" (input)="applySetCharAtValue($event, index)" (keydown)="applySetCharAtValue($event, index)" [disabled]="disabled" [attr.aria-label]="fieldLabel" [attr.aria-readonly]="readOnly" [attr.data-otp-index]="index" [value]="(behavior.value() ?? '').charAt(index).trim()" [readonly]="readOnly" />
    </ng-container>
  </div>
  @for (entry of fsdsFormValues(behavior.value(), 'string', false); track $index) { <input type="hidden" data-fsds-form-value="" [attr.name]="name" [value]="entry" [disabled]="disabled" /> }
</div>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OTPComponent {
  protected readonly fsdsFormValues = fsdsFormValues;
  @Input() length?: number = 6;
  @Input() name?: string;
  private readonly inputValue = signal<string | undefined>(undefined);
  @Input() get value(): string | undefined { return this.inputValue(); }
  set value(value: string | undefined) { this.inputValue.set(value); }
  @Input() defaultValue?: string;
  @Input() onChange?: (value: string) => void;
  @Input() onComplete?: (value: string) => void;
  @Input() mode?: OTPMode = "numeric";
  @Input() disabled?: boolean;
  @Input() readOnly?: boolean;
  @Input({ required: true }) label!: string;
  @Input({ required: true }) fieldLabel!: string;
  @Input() ariaDescribedby?: string;
  @Input() class?: string;

  private destroyRef = inject(DestroyRef);
  private injector = inject(Injector);
  private initializedBehavior?: ReturnType<typeof useOTP>;
  protected get behavior(): ReturnType<typeof useOTP> {
    return this.initializedBehavior ??= untracked(() => runInInjectionContext(this.injector, () => useOTP({
    value: () => this.value,
    defaultValue: this.defaultValue,
    onChange: (v) => this.onChange?.(v),
    destroyRef: this.destroyRef,
  })));
  }

  classes(): string {
    return [
      "otp",
      (this.mode ?? "numeric") ? `otp--${(this.mode ?? "numeric")}` : null,
      this.disabled ? "otp--disabled" : null,
      this.class,
    ].filter(Boolean).join(" ");
  }

  // Materializes an array of length N for *ngFor count-iteration.
  // Memoized by length so re-renders don't churn the iteration source.
  private _arrayFromCountCache = new Map<number, ReadonlyArray<undefined>>();
  protected arrayFromCount(n: number | undefined): ReadonlyArray<undefined> {
    const len = typeof n === "number" && n > 0 ? Math.floor(n) : 0;
    let arr = this._arrayFromCountCache.get(len);
    if (!arr) {
      arr = Array.from({ length: len });
      this._arrayFromCountCache.set(len, arr);
    }
    return arr;
  }

  protected readonly trackByIndex = (index: number): number => index;

  // Set the character at `index` to the last char of the input payload.
  protected applySetCharAtValue(event: Event, index: number): void {
    {
        const nativeEvent = 'nativeEvent' in event ? event.nativeEvent : event;
        if (nativeEvent && typeof nativeEvent === 'object' && 'isComposing' in nativeEvent && nativeEvent.isComposing) return;
        const target = (event.target as HTMLInputElement);
        const fields = Array.from(target.parentElement?.querySelectorAll('input') ?? []);
        const current = String(this.behavior.value() ?? '');
        const key = 'key' in event ? event.key : '';
        if (target.disabled) return;
        if (event.type === 'keydown' && (key === 'ArrowLeft' || key === 'ArrowRight')) {
          event.preventDefault();
          fields[index + (key === 'ArrowLeft' ? -1 : 1)]?.focus();
          return;
        }
        if (target.readOnly) { target.value = current.charAt(index).trim(); return; }
        if (event.type === 'keydown' && key !== 'Backspace') return;
        if (event.type === 'keydown') event.preventDefault();
        const char = event.type === 'keydown' ? '' : target.value.slice(-1);
        target.value = current.charAt(index).trim();
        this.behavior.setValue((current.padEnd(index, ' ').slice(0, index) + (char || ' ') + current.slice(index + 1)).trimEnd());
        if (event.type === 'keydown' || char) fields[index + (event.type === 'keydown' ? -1 : 1)]?.focus();
      };
  }
}

@Component({
  selector: "fsds-otpgroup",
  standalone: true,
  imports: [NgClass, StackComponent],
  template: `<fsds-stack [ngClass]="classes()"><ng-content /></fsds-stack>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OTPGroupComponent {
  @Input() class?: string;
  @Input() dataTestid?: string;

  classes(): string {
    return ["otp__group", this.class].filter(Boolean).join(" ");
  }
}
// @generated:end

// @custom:start trailing

// @custom:end
