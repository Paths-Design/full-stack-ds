// @generated:start imports
import { Component, Input, DestroyRef, inject, ChangeDetectionStrategy, signal, ElementRef, Injector, runInInjectionContext, untracked } from "@angular/core";
import { NgClass, NgFor } from "@angular/common";
import { requestNativeRadioChange } from "../../primitives/interaction.js";
import { useRadioGroup } from "./useRadioGroup.js";
// @generated:end

// @custom:start imports

// @custom:end

// @generated:start types
export type RadioGroupOption = { value: string; label: string; disabled?: boolean; description?: string };
export type RadioGroupOrientation = "vertical" | "horizontal";
// @generated:end

// @custom:start types

// @custom:end

// @generated:start component
@Component({
  selector: "fsds-radio-group",
  standalone: true,
  imports: [NgClass, NgFor],
  host: { "data-fsds-component": "radio-group" },
  template: `<fieldset [ngClass]="classes()" role="radiogroup" [attr.aria-label]="ariaLabel" data-fsds-box="">
  <ng-container *ngFor="let item of ((options ?? [])); let index = index; trackBy: trackByIndex">
    <label [ngClass]="'radio-group__item'" [attr.data-checked]="(item.value === behavior.selection())" [attr.data-disabled]="item.disabled" [attr.title]="item.description">
      <input [ngClass]="'radio-group__option'" type="radio" (change)="requestNativeRadioSelection($event, item.value)" [attr.name]="name" [value]="item.value" [checked]="(item.value === behavior.selection())" [disabled]="item.disabled" [attr.aria-label]="item.label" [attr.aria-checked]="(item.value === behavior.selection())" />
      <span [ngClass]="'radio-group__label'">
        {{ item.label }}
      </span>
    </label>
  </ng-container>
</fieldset>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RadioGroupComponent {
  @Input() options: RadioGroupOption[] = [];
  @Input({ required: true }) name!: string;
  private readonly inputValue = signal<string | undefined>(undefined);
  @Input() get value(): string | undefined { return this.inputValue(); }
  set value(value: string | undefined) { this.inputValue.set(value); }
  @Input() defaultValue?: string;
  @Input() onChange?: (value: string) => void;
  @Input() ariaLabel?: string;
  @Input() orientation?: RadioGroupOrientation = "vertical";
  @Input() class?: string;

  private destroyRef = inject(DestroyRef);
  private injector = inject(Injector);
  private initializedBehavior?: ReturnType<typeof useRadioGroup>;
  protected get behavior(): ReturnType<typeof useRadioGroup> {
    return this.initializedBehavior ??= untracked(() => runInInjectionContext(this.injector, () => useRadioGroup({
    value: () => this.value,
    defaultValue: this.defaultValue,
    onChange: (v) => this.onChange?.(v),
    destroyRef: this.destroyRef,
  })));
  }
  protected readonly nativeFormReset = (() => {
    const host: HTMLElement = inject(ElementRef).nativeElement;
    const destroy = inject(DestroyRef);
    const controls = () => Array.from(host.querySelectorAll<HTMLInputElement>(".radio-group__option"));
    const reset = (event: Event) => {
      const owner = event.target;
      if (!controls().some(input => input.form === owner)) return;
      const target = this.behavior.getSelectionResetTarget();
      for (const input of controls()) {
        if (input.form !== owner) continue;
        input.defaultChecked = input.value === target;
      }
      const finish = () => {
        if (event.defaultPrevented || destroy.destroyed || !controls().some(input => input.isConnected && input.form === owner)) return;
        this.behavior.resetSelection();
        for (const input of controls()) { if (input.form === owner) { input.checked = input.value === this.behavior.selection(); } }
      };
      // A trusted click can reach this microtask while reset is still in capture.
      queueMicrotask(() => {
        if (event.eventPhase === Event.NONE) finish();
        else setTimeout(finish, 0);
      });
    };
    return () => {
      if (typeof host.getRootNode !== "function") return;
      const root = host.getRootNode();
      const moved = (event: Event) => {
        if (!event.composedPath().includes(root)) reset(event);
      };
      for (const form of new Set(controls().map(input => input.form))) {
        if (!form) continue;
        form.addEventListener("reset", moved, true);
        destroy.onDestroy(() => form.removeEventListener("reset", moved, true));
      }
      root.addEventListener("reset", reset, true);
      destroy.onDestroy(() => root.removeEventListener("reset", reset, true));
    };
  })();
  ngAfterViewInit(): void { this.nativeFormReset(); }
  protected requestNativeRadioSelection(event: Event, value: string): void {
    requestNativeRadioChange(event, () => this.behavior.setSelection(value), () => this.behavior.selection());
  }

  classes(): string {
    return [
      "radio-group",
      (this.orientation ?? "vertical") ? `radio-group--${(this.orientation ?? "vertical")}` : null,
      this.class,
    ].filter(Boolean).join(" ");
  }

  protected readonly trackByIndex = (index: number): number => index;
}
// @generated:end

// @custom:start trailing

// @custom:end
