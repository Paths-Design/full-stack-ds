// @generated:start imports
import { Component, Input, ChangeDetectionStrategy } from "@angular/core";
import { NgClass, NgTemplateOutlet, NgIf } from "@angular/common";
import { injectFsdsMessages } from "../../primitives/messages.js";
import { StackComponent } from "../../primitives/index.js";
import { ButtonComponent } from "../Button/Button.component.js";
// @generated:end

// @custom:start imports

// @custom:end

// @generated:start types
export type AlertIntent = "info" | "success" | "warning" | "danger";
export type AlertLevel = "inline" | "section" | "page";
// @generated:end

// @custom:start types

// @custom:end

// @generated:start component
const AlertMessages = { dismiss: "Dismiss" };

@Component({
  selector: "fsds-alert",
  standalone: true,
  imports: [NgClass, NgTemplateOutlet, NgIf, ButtonComponent],
  host: { "data-fsds-component": "alert" },
  template: `<div [ngClass]="classes()" role="alert" data-fsds-box="">
  <ng-container *ngIf="icon">
    <span [ngClass]="'alert__icon'" aria-hidden="true">
      <ng-container *ngTemplateOutlet="contentTemplate(icon)"></ng-container>{{ contentText(icon) }}
    </span>
  </ng-container>
  <ng-content />
  <ng-container *ngIf="dismissible">
    <fsds-button [ngClass]="'alert__dismiss'" type="button" (click)="onDismiss && onDismiss()" [ariaLabel]="(dismissLabel ?? fsdsMessages().dismiss)"></fsds-button>
  </ng-container>
</div>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AlertComponent {
  protected contentTemplate(value: import('@angular/core').TemplateRef<unknown> | string | number | undefined): import('@angular/core').TemplateRef<unknown> | null { return value != null && typeof value === "object" ? value : null; }
  protected contentText(value: import('@angular/core').TemplateRef<unknown> | string | number | undefined): string | number { return typeof value === "string" || typeof value === "number" ? value : ""; }
  protected readonly fsdsMessages = injectFsdsMessages("Alert", AlertMessages);
  @Input() intent?: AlertIntent;
  @Input() level?: AlertLevel;
  @Input() dismissible?: boolean;
  @Input() onDismiss?: () => void;
  @Input() dismissLabel?: string;
  @Input() icon?: import('@angular/core').TemplateRef<unknown> | string | number;
  @Input() class?: string;

  classes(): string {
    return [
      "alert",
      this.intent ? `alert--${this.intent}` : null,
      this.level ? `alert--${this.level}` : null,
      this.class,
    ].filter(Boolean).join(" ");
  }
}

@Component({
  selector: "fsds-alert-body",
  standalone: true,
  imports: [NgClass, StackComponent],
  template: `<fsds-stack [ngClass]="classes()"><ng-content /></fsds-stack>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AlertBodyComponent {
  @Input() class?: string;
  @Input() dataTestid?: string;

  classes(): string {
    return ["alert__body", this.class].filter(Boolean).join(" ");
  }
}

@Component({
  selector: "fsds-alert-title",
  standalone: true,
  imports: [NgClass, StackComponent],
  template: `<fsds-stack as="h3" [ngClass]="classes()"><ng-content /></fsds-stack>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AlertTitleComponent {
  @Input() class?: string;
  @Input() dataTestid?: string;

  classes(): string {
    return ["alert__title", this.class].filter(Boolean).join(" ");
  }
}
// @generated:end

// @custom:start trailing

// @custom:end
