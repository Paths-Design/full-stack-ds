// @generated:start imports
import { Component, Input, DestroyRef, inject, ChangeDetectionStrategy, signal, Injector, runInInjectionContext, untracked } from "@angular/core";
import { NgClass, NgIf } from "@angular/common";
import { StackComponent } from "../../primitives/index.js";
import { useField } from "./useField.js";
import { FieldAssociationService } from "../../primitives/index.js";
// @generated:end

// @custom:start imports

// @custom:end

// @generated:start types
export type FieldStatus = "idle" | "validating" | "valid" | "invalid";
// @generated:end

// @custom:start types

// @custom:end

// @generated:start component
let nextInstanceId = 0;

@Component({
  selector: "fsds-field",
  standalone: true,
  imports: [NgClass, NgIf],
  providers: [FieldAssociationService],
  host: { "data-fsds-component": "field", "[attr.id]": "null" },
  template: `<div [ngClass]="classes()" [attr.aria-labelledby]="instanceId + '-label'" data-fsds-box="" role="group">
  <div [ngClass]="'field__header'">
    <label [ngClass]="'field__label'" [attr.id]="instanceId + '-label'" [attr.for]="fieldAssociation.current?.controlId">
      <ng-content select="[slot=label]" />
    </label>
  </div>
  <div [ngClass]="'field__control'" data-fsds-field-control-slot="">
    <ng-content select="[slot=control]" />
  </div>
  <div [ngClass]="'field__meta'">
    <span [ngClass]="'field__help'" [attr.id]="instanceId + '-help'">
      <ng-content select="[slot=help]" />
    </span>
    <span [ngClass]="'field__error'" [attr.id]="instanceId + '-error'">
      <ng-content select="[slot=error]" />
    </span>
    <ng-container *ngIf="validating">
      <span [ngClass]="'field__validatingIndicator'">
        <ng-content select="[slot=validatingIndicator]" />
      </span>
    </ng-container>
  </div>
</div>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FieldComponent {
  private readonly inputName = signal<string>("");
  @Input({ required: true }) get name(): string { return this.inputName(); }
  set name(value: string) { this.inputName.set(value); }
  private readonly inputId = signal<string | undefined>(undefined);
  @Input() get id(): string | undefined { return this.inputId(); }
  set id(value: string | undefined) { this.inputId.set(value); }
  @Input() required?: boolean;
  @Input() disabled?: boolean;
  @Input() readOnly?: boolean;
  private readonly inputValue = signal<string | undefined>(undefined);
  @Input() get value(): string | undefined { return this.inputValue(); }
  set value(value: string | undefined) { this.inputValue.set(value); }
  @Input() defaultValue?: string;
  @Input() onChange?: (value: string) => void;
  @Input() validate?: ((value: string, context: { name: string; touched: boolean; dirty: boolean }) => string | string[] | null | Promise<string | string[] | null>);
  private readonly inputStatus = signal<FieldStatus | undefined>(undefined);
  @Input() get status(): FieldStatus | undefined { return this.inputStatus(); }
  set status(value: FieldStatus | undefined) { this.inputStatus.set(value); }
  @Input() validating?: boolean;
  @Input() class?: string;

  protected readonly instanceId = `fsds-field-${nextInstanceId++}`;
  protected fieldAssociation = inject(FieldAssociationService).connect(() => ({
    controlId: this.id || (this.name ? this.name.replace(/\s+/g, "-") + "-" : "") + `${this.instanceId}-control`,
    name: this.name,
    value: this.value,
    onChange: this.onChange,
    defaultValue: this.defaultValue,
    describedBy: [this.status !== 'invalid' ? `${this.instanceId}-help` : null, this.status === 'invalid' ? `${this.instanceId}-error` : null].filter(Boolean).join(" ") || undefined,
  }), this.instanceId);

  private destroyRef = inject(DestroyRef);
  private injector = inject(Injector);
  private initializedBehavior?: ReturnType<typeof useField>;
  protected get behavior(): ReturnType<typeof useField> {
    return this.initializedBehavior ??= untracked(() => runInInjectionContext(this.injector, () => useField({
    value: () => this.value,
    defaultValue: this.defaultValue,
    onChange: (v) => this.onChange?.(v),
    destroyRef: this.destroyRef,
  })));
  }

  classes(): string {
    return [
      "field",
      this.status ? `field--${this.status}` : null,
      this.disabled ? "field--disabled" : null,
      this.class,
    ].filter(Boolean).join(" ");
  }
}

@Component({
  selector: "fsds-field-header",
  standalone: true,
  imports: [NgClass, StackComponent],
  template: `<fsds-stack [ngClass]="classes()"><ng-content /></fsds-stack>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FieldHeaderComponent {
  @Input() class?: string;
  @Input() dataTestid?: string;

  classes(): string {
    return ["field__header", this.class].filter(Boolean).join(" ");
  }
}
// @generated:end

// @custom:start trailing

// @custom:end
