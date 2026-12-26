// @generated:start imports
import { Component, Input, ChangeDetectionStrategy, ViewChild, type ElementRef } from "@angular/core";
import { NgClass } from "@angular/common";
import { afterNextRender } from "@angular/core";
// @generated:end

// @custom:start imports

// @custom:end

// @generated:start types
export type SpinnerSize = "xs" | "sm" | "md" | "lg";
export type SpinnerThickness = "hairline" | "regular" | "bold";

function fsdsAlignEntry(root: Element | null): void {
  const view = root?.ownerDocument.defaultView;
  if (!view || !root?.isConnected || typeof root.getAnimations !== "function") return;
  const mounted = view.performance.now();
  for (const animation of root.getAnimations()) {
    if ("transitionProperty" in animation && animation.transitionProperty === "visibility" &&
        animation.timeline === root.ownerDocument.timeline && animation.startTime === null &&
        animation.pending && animation.playState === "running" &&
        (animation.effect?.getTiming().delay ?? 0) > 0) {
      animation.startTime = mounted;
    }
  }
}
// @generated:end

// @custom:start types

// @custom:end

// @generated:start component
@Component({
  selector: "fsds-spinner",
  standalone: true,
  imports: [NgClass],
  host: { "data-fsds-component": "spinner" },
  template: `<div [ngClass]="classes()" [attr.aria-label]="label" [attr.aria-hidden]="ariaHidden" [style.--fsds-spinner-delay]="showAfterMs" data-fsds-box="" role="status" #entryRoot>
  <span [ngClass]="'spinner__visual'" aria-hidden="true"></span>
</div>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SpinnerComponent {
  @ViewChild("entryRoot") private entryRoot?: ElementRef<Element>;
  protected readonly entryMount = afterNextRender(() => fsdsAlignEntry(this.entryRoot?.nativeElement ?? null));
  @Input() size?: SpinnerSize;
  @Input() thickness?: SpinnerThickness;
  @Input() ariaHidden?: boolean;
  @Input() label?: string;
  @Input() inline?: boolean;
  @Input() showAfterMs?: number;
  @Input() class?: string;

  classes(): string {
    return [
      "spinner",
      this.size ? `spinner--${this.size}` : null,
      this.thickness ? `spinner--${this.thickness}` : null,
      this.class,
    ].filter(Boolean).join(" ");
  }
}
// @generated:end

// @custom:start trailing

// @custom:end
