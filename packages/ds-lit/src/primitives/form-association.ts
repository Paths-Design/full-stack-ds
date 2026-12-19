import type { LitElement } from "lit";

type FormChannel = { readonly value: string | boolean; reset(): void };

/** Native controls inside a shadow root have no outer form owner.
 * Register the host and serialize the successful controls as named entries. */
export class FormAssociation {
  private readonly internals?: ElementInternals;
  disabledByForm = false;

  constructor(private readonly host: LitElement, private readonly channel: () => FormChannel) {
    // DOM emulators may implement attachInternals without the form APIs.
    if (typeof host.attachInternals === "function") {
      const internals = host.attachInternals();
      if (typeof internals.setFormValue === "function") this.internals = internals;
    }
    host.addController(this);
  }

  private inputs() {
    return Array.from(this.host.renderRoot?.querySelectorAll<HTMLInputElement>("input") ?? []);
  }

  disable(disabled: boolean) {
    this.disabledByForm = disabled;
    this.host.requestUpdate();
  }

  reset() {
    const state = this.channel();
    state.reset();
    // FormData may be read synchronously after form.reset(), before Lit paints.
    for (const input of this.inputs()) {
      if (input.type === "radio") input.checked = input.value === state.value;
      else if (input.type === "checkbox") input.checked = state.value === true;
      else input.value = String(state.value);
    }
    this.sync();
  }

  hostUpdated() {
    this.sync();
  }

  private sync() {
    if (!this.internals) return;
    const entries = new FormData();
    let invalid: HTMLInputElement | undefined;
    for (const input of this.inputs()) {
      if (this.disabledByForm || input.disabled) continue;
      if (input.willValidate && !input.validity.valid) invalid ??= input;
      if (!input.name || ((input.type === "checkbox" || input.type === "radio") && !input.checked)) continue;
      entries.append(input.name, input.value);
    }
    this.internals.setFormValue(entries);
    if (invalid) this.internals.setValidity(invalid.validity, invalid.validationMessage, invalid);
    else this.internals.setValidity({});
  }
}
