// @generated:start imports
import { Component, Input, DestroyRef, inject, ChangeDetectionStrategy, signal, ElementRef, Injector, runInInjectionContext, untracked } from "@angular/core";
import { NgClass } from "@angular/common";
import { requestNativeTextChange } from "../../primitives/interaction.js";
import { afterNextRender } from "@angular/core";
import { useInput } from "./useInput.js";
import { FieldAssociationService } from "../../primitives/index.js";
// @generated:end

// @custom:start imports

// @custom:end

// @generated:start types

// @generated:end

// @custom:start types

// @custom:end

// @generated:start component
@Component({
  selector: "fsds-input",
  standalone: true,
  imports: [NgClass],
  host: { "data-fsds-component": "input" },
  template: `<input [ngClass]="classes()" (input)="requestNativeTextValue($event)" [attr.type]="type" [value]="behavior.value()" [disabled]="disabled" [attr.aria-invalid]="invalid" [attr.placeholder]="placeholder" [attr.name]="name" [required]="required" [attr.aria-label]="ariaLabel" [attr.aria-labelledby]="ariaLabelledby" [attr.id]="fieldAssociation?.current?.controlId" [attr.aria-describedby]="fieldAssociation?.current?.describedBy" data-fsds-box="" />`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InputComponent {
  @Input() type?: string;
  private readonly inputValue = signal<string | undefined>(undefined);
  @Input() get value(): string | undefined { return this.inputValue(); }
  set value(value: string | undefined) { this.inputValue.set(value); }
  @Input() defaultValue?: string;
  @Input() onChange?: (value: string) => void;
  @Input() placeholder?: string;
  @Input() disabled?: boolean;
  @Input() invalid?: boolean;
  @Input() required?: boolean;
  @Input() name?: string;
  @Input() ariaLabel?: string;
  @Input() ariaLabelledby?: string;
  @Input() class?: string;
  protected fieldAssociation = inject(FieldAssociationService, { optional: true });

  private destroyRef = inject(DestroyRef);
  private injector = inject(Injector);
  private initializedBehavior?: ReturnType<typeof useInput>;
  protected get behavior(): ReturnType<typeof useInput> {
    return this.initializedBehavior ??= untracked(() => runInInjectionContext(this.injector, () => useInput({
    value: () => this.value,
    defaultValue: this.defaultValue,
    onChange: (v) => this.onChange?.(v),
    destroyRef: this.destroyRef,
  })));
  }
  protected readonly nativeFormReset = (() => {
    const host: HTMLElement = inject(ElementRef).nativeElement;
    const destroy = inject(DestroyRef);
    const controls = () => Array.from(host.querySelectorAll<HTMLInputElement>(".input"));
    const reset = (event: Event) => {
      const owner = event.target;
      if (!controls().some(input => input.form === owner)) return;
      const target = this.behavior.getValueResetTarget();
      for (const input of controls()) {
        if (input.form !== owner) continue;
        input.defaultValue = String(target ?? "");
      }
      const finish = () => {
        if (event.defaultPrevented || destroy.destroyed || !controls().some(input => input.isConnected && input.form === owner)) return;
        this.behavior.resetValue();
        for (const input of controls()) { if (input.form === owner) { input.value = this.behavior.value() ?? ""; } }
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
  protected requestNativeTextValue(event: Event): void {
    requestNativeTextChange(event, () => this.behavior.setValue((event.currentTarget as HTMLInputElement).value), () => this.behavior.value(), restore => { if (!this.destroyRef.destroyed) afterNextRender(restore, { injector: this.injector }); });
  }

  classes(): string {
    return [
      "input",
      this.disabled ? "input--disabled" : null,
      this.invalid ? "input--invalid" : null,
      this.class,
    ].filter(Boolean).join(" ");
  }

  protected handleValueChange(event: Event): void {
    this.behavior.setValue((event.target as HTMLInputElement).value);
  }
}
// @generated:end

// @custom:start trailing

// @custom:end
