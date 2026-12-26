// @generated:start imports
import type { ReactiveControllerHost } from 'lit';
import { ControllableStateController } from '../../primitives/index.js';
// @generated:end

// @custom:start imports

// @custom:end

// @generated:start types
export interface ToastBehaviorOptions {
  open?: () => boolean | undefined;
  onOpenChange?: (value: boolean) => void;
}
// @generated:end

// @custom:start types

// @custom:end

// @generated:start hook
export class ToastBehavior {
  readonly openState: ControllableStateController<boolean>;

  constructor(host: ReactiveControllerHost, private opts: ToastBehaviorOptions = {}) {
    this.openState = new ControllableStateController<boolean>(host, {
      controlled: opts.open,
      defaultValue: false,
      onChange: opts.onOpenChange,
    });
  }

  get open(): boolean { return this.openState.value; }
  setOpen(value: boolean) { this.openState.set(value); }

  handleItemKeydown(event: KeyboardEvent): void {
    if (event.key !== "Escape" || event.defaultPrevented || event.isComposing || event.repeat) return;
    if (!event.currentTarget || !event.composedPath().includes(event.currentTarget)) return;
    const target = event.target;
    if (!(target instanceof Element) || target !== (target.getRootNode() as Document | ShadowRoot).activeElement) return;
    event.preventDefault();
    event.stopPropagation();
    this.setOpen(false);
  }
}
// @generated:end

// @custom:start trailing

// @custom:end
