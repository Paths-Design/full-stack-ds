import { requestInteractionChange } from "../interaction.js";
export interface ControllableStateOptions<T> {
  controlled?: () => T | undefined;
  defaultValue: T;
  onChange?: (value: T) => void;
}

export interface ControllableStateResult<T> {
  readonly value: T;
  set(next: T): void;
  reset(): T;
  getResetTarget(): T;
}

export function createControllableState<T>(
  opts: ControllableStateOptions<T>,
): ControllableStateResult<T> {
  let internal = $state<T>(opts.defaultValue);
  const value = $derived.by(() => {
    const controlled = opts.controlled?.();
    return controlled === undefined ? internal : controlled;
  });

  function set(next: T) {
    requestInteractionChange(opts.controlled?.(), next, value => { internal = value; }, opts.onChange);
  }

  return {
    get value() {
      return value;
    },
    set,
    getResetTarget() {
      const controlled = opts.controlled?.();
      return controlled === undefined ? opts.defaultValue : controlled;
    },
    reset() {
      const controlled = opts.controlled?.();
      if (controlled !== undefined) return controlled;
      internal = opts.defaultValue;
      return internal;
    },
  };
}
