// @generated:start imports
import { Component, Input, DestroyRef, inject, ChangeDetectionStrategy, signal, ElementRef, Injector, runInInjectionContext, untracked } from "@angular/core";
import { NgClass } from "@angular/common";
import { useCheckbox } from "./useCheckbox.js";
import { FieldAssociationService } from "../../primitives/index.js";
// @generated:end

// @custom:start imports

// @custom:end

// @generated:start types
export type CheckboxSize = "sm" | "md" | "lg";
// @generated:end

// @custom:start types

// @custom:end

// @generated:start component
@Component({
  selector: "fsds-checkbox",
  standalone: true,
  imports: [NgClass],
  host: { "data-fsds-component": "checkbox" },
  template: `<label [ngClass]="classes()" data-fsds-box="">
  <input [ngClass]="'checkbox__input'" type="checkbox" (change)="handleCheckedChange($event)" [checked]="behavior.checked()" [disabled]="disabled" [attr.name]="name" [attr.value]="value" [attr.aria-label]="ariaLabel" [attr.aria-labelledby]="ariaLabelledby" [attr.aria-checked]="(indeterminate ? 'mixed' : behavior.checked())" [indeterminate]="indeterminate" [attr.id]="fieldAssociation?.current?.controlId" [attr.aria-describedby]="fieldAssociation?.current?.describedBy" />
  <span [ngClass]="'checkbox__indicator'" aria-hidden="true"></span>
</label>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CheckboxComponent {
  @Input() size?: CheckboxSize = "md";
  private readonly inputChecked = signal<boolean | undefined>(undefined);
  @Input() get checked(): boolean | undefined { return this.inputChecked(); }
  set checked(value: boolean | undefined) { this.inputChecked.set(value); }
  @Input() defaultChecked?: boolean;
  @Input() onChange?: (checked: boolean) => void;
  @Input() indeterminate?: boolean;
  @Input() disabled?: boolean;
  @Input() name?: string;
  @Input() value?: string;
  @Input() ariaLabel?: string;
  @Input() ariaLabelledby?: string;
  @Input() class?: string;
  protected fieldAssociation = inject(FieldAssociationService, { optional: true });

  private destroyRef = inject(DestroyRef);
  private injector = inject(Injector);
  private initializedBehavior?: ReturnType<typeof useCheckbox>;
  protected get behavior(): ReturnType<typeof useCheckbox> {
    return this.initializedBehavior ??= untracked(() => runInInjectionContext(this.injector, () => useCheckbox({
    checked: () => this.checked,
    defaultChecked: this.defaultChecked,
    onChange: (v) => this.onChange?.(v),
    destroyRef: this.destroyRef,
  })));
  }
  protected readonly nativeFormReset = (() => {
    const host: HTMLElement = inject(ElementRef).nativeElement;
    const destroy = inject(DestroyRef);
    const doc = host.ownerDocument;
    const reset = (event: Event) => {
      const controls = () => Array.from(host.querySelectorAll<HTMLInputElement>(".checkbox__input"));
      if (!controls().some(input => input.form === event.target)) return;
      const target = this.behavior.getCheckedResetTarget();
      for (const input of controls()) {
        if (input.form !== event.target) continue;
        input.defaultChecked = Boolean(target);
      }
      queueMicrotask(() => {
        if (event.defaultPrevented || destroy.destroyed || !controls().some(input => input.isConnected && input.form === event.target)) return;
        this.behavior.resetChecked();
        for (const input of controls()) { if (input.form === event.target) { input.checked = this.behavior.checked(); } }
      });
    };
    doc.addEventListener("reset", reset, true);
    destroy.onDestroy(() => doc.removeEventListener("reset", reset, true));
    return true;
  })();

  classes(): string {
    return [
      "checkbox",
      (this.size ?? "md") ? `checkbox--${(this.size ?? "md")}` : null,
      this.behavior.checked() ? "checkbox--checked" : null,
      this.disabled ? "checkbox--disabled" : null,
      this.class,
    ].filter(Boolean).join(" ");
  }

  protected handleCheckedChange(event: Event): void {
    this.behavior.setChecked((event.target as HTMLInputElement).checked);
    const target = event.target as HTMLInputElement;
    queueMicrotask(() => { if (target.isConnected) target.checked = this.behavior.checked(); });
  }
}
// @generated:end

// @custom:start trailing

// @custom:end
