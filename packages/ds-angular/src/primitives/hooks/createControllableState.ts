import { requestInteractionChange } from "../interaction.js";
import { signal, computed, type Signal } from '@angular/core';

export interface ControllableStateOptions<T> {
  /** Getter for the controlled value (returns undefined → uncontrolled). */
  controlled?: () => T | undefined;
  defaultValue: T;
  onChange?: (value: T) => void;
}

export interface ControllableStateResult<T> {
  /** Reactive read-only signal (controlled value when supplied, internal state otherwise). */
  value: Signal<T>;
  /** Setter that updates internal state (when uncontrolled) and fires onChange. */
  set(next: T): void;
  reset(): void;
  getResetTarget(): T;
}

/**
 * Angular equivalent of React's useControllableState / Vue's useControllableState.
 *
 * Returns an Angular signal-based value + setter. Mode (controlled vs.
 * uncontrolled) must remain stable across the component lifetime.
 */
export function createControllableState<T>(
  opts: ControllableStateOptions<T>,
): ControllableStateResult<T> {
  const internal = signal<T>(opts.defaultValue);
  const value = computed(() => {
    const controlled = opts.controlled?.();
    return controlled === undefined ? internal() : controlled;
  });

  function set(next: T): void {
    requestInteractionChange(opts.controlled?.(), next, internal.set, opts.onChange);
  }

  function reset(): void {
    if (opts.controlled?.() === undefined) internal.set(opts.defaultValue);
  }

  const getResetTarget = () => {
    const controlled = opts.controlled?.();
    return controlled === undefined ? opts.defaultValue : controlled;
  };
  return { value, set, reset, getResetTarget };
}
