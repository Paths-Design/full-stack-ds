// @generated:start imports
import type { ReactiveControllerHost } from 'lit';
import { ControllableStateController } from '../../primitives/index.js';
// @generated:end

// @custom:start imports

// @custom:end

// @generated:start types
export interface RadioGroupBehaviorOptions {
  value?: () => string | undefined;
  defaultValue?: string;
  onChange?: (value: string) => void;
}
// @generated:end

// @custom:start types

// @custom:end

// @generated:start hook
export class RadioGroupBehavior {
  readonly selectionState: ControllableStateController<string | undefined>;

  constructor(host: ReactiveControllerHost, private opts: RadioGroupBehaviorOptions = {}) {
    this.selectionState = new ControllableStateController<string | undefined>(host, {
      controlled: opts.value,
      defaultValue: opts.defaultValue,
      onChange: (next) => { if (next !== undefined) opts.onChange?.(next); },
    });
  }

  get selection(): string | undefined { return this.selectionState.value; }
  setSelection(value: string) { this.selectionState.set(value); }
}
// @generated:end

// @custom:start trailing

// @custom:end
