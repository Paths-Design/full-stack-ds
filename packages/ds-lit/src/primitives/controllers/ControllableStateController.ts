import { requestInteractionChange } from "../interaction.js";
import type { ReactiveControllerHost } from 'lit';

export interface ControllableStateOptions<T> {
  /** Getter for the controlled value (returns undefined → uncontrolled). */
  controlled?: () => T | undefined;
  defaultValue: T;
  onChange?: (value: T) => void;
}

/**
 * ReactiveController that mirrors the controlled/uncontrolled state
 * pattern used by the React and Vue primitives.
 *
 * Attach this controller in the host element's constructor. Read
 * `controller.value` in `render()` and call `controller.set(next)`
 * from event handlers. The controller automatically calls
 * `host.requestUpdate()` when uncontrolled state changes.
 */
export class ControllableStateController<T> {
  private _internal: T;
  private host: ReactiveControllerHost;
  private opts: ControllableStateOptions<T>;

  constructor(host: ReactiveControllerHost, opts: ControllableStateOptions<T>) {
    this._internal = opts.defaultValue;
    this.opts = opts;
    this.host = host;
    host.addController(this);
  }

  get isControlled(): boolean {
    return this.opts.controlled?.() !== undefined;
  }

  get value(): T {
    const current = this.opts.controlled?.();
    return current === undefined ? this._internal : current;
  }

  /** Restore the initial uncontrolled value without firing a user change. */
  reset() {
    this._internal = this.opts.defaultValue;
    this.host.requestUpdate();
  }

  set(next: T) {
    requestInteractionChange(this.opts.controlled?.(), next, value => {
      this._internal = value;
      this.host.requestUpdate();
    }, this.opts.onChange);
  }

  hostConnected() {}
  hostDisconnected() {}
}
