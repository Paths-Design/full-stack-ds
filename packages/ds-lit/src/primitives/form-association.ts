import type { LitElement } from "lit";

type FormChannel = { readonly value: unknown; readonly isControlled: boolean; reset(): void };

type Submission = { name: string | undefined; disabled: boolean | undefined; values: string[] };

/** Native controls inside a shadow root have no outer form owner.
 * Register the host and serialize the successful controls as named entries. */
export class FormAssociation {
  private readonly internals?: ElementInternals;
  disabledByForm = false;

  constructor(
    private readonly host: LitElement,
    private readonly channel: () => FormChannel,
    private readonly submission?: () => Submission,
  ) {
    // DOM emulators may implement attachInternals without the form APIs.
    if (typeof host.attachInternals === "function") {
      const internals = host.attachInternals();
      if (typeof internals.setFormValue === "function") this.internals = internals;
    }
    host.addController(this);
  }

  // The native edit is observable before the application callback. Keep
  // controlled requests out of FormData until the parent accepts them.
  private readonly nativeEdit = (event: Event) => {
    if (!this.submission && (event.target as Element | null)?.localName === "input" && !this.channel().isControlled) this.sync();
  };

  hostConnected() {
    this.host.renderRoot.addEventListener("input", this.nativeEdit, true);
    this.host.renderRoot.addEventListener("change", this.nativeEdit, true);
  }

  hostDisconnected() {
    this.host.renderRoot.removeEventListener("input", this.nativeEdit, true);
    this.host.renderRoot.removeEventListener("change", this.nativeEdit, true);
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
    if (this.submission) {
      // The visible fields are projections of a single accepted value.
      // Native form reset can be observed before Lit renders them again.
      for (const input of this.inputs()) {
        const index = input.dataset.fsdsSegment;
        if (index !== undefined) input.value = String(state.value ?? "").charAt(Number(index)).trim();
      }
      this.sync();
      return;
    }
    // FormData may be read synchronously after form.reset(), before Lit paints.
    for (const input of this.inputs()) {
      if (input.type === "radio") input.checked = input.value === state.value;
      else if (input.type === "checkbox") input.checked = state.value === true;
      else if (input.type === "file") input.value = "";
      else input.value = String(state.value);
    }
    this.sync();
  }

  hostUpdated() {
    this.sync();
  }

  sync() {
    if (!this.internals) return;
    const entries = new FormData();
    if (this.submission) {
      const { name, disabled, values } = this.submission();
      if (name && !disabled && !this.disabledByForm) {
        for (const value of values) entries.append(name, value);
      }
      this.internals.setFormValue(entries);
      return;
    }
    let invalid: HTMLInputElement | undefined;
    for (const input of this.inputs()) {
      if (this.disabledByForm || input.disabled) continue;
      if (input.willValidate && !input.validity.valid) invalid ??= input;
      if (!input.name || ((input.type === "checkbox" || input.type === "radio") && !input.checked)) continue;
      // A button contributes only when it is the submitter. The host
      // contributes successful fields, never a synthetic submitter.
      if (["button", "reset", "submit", "image"].includes(input.type)) continue;
      if (input.type === "file") {
        const files = Array.from(input.files ?? []);
        if (!files.length) files.push(new File([], "", { type: "application/octet-stream" }));
        for (const file of files) entries.append(input.name, file);
      } else entries.append(input.name, input.value);
    }
    this.internals.setFormValue(entries);
    if (invalid) this.internals.setValidity(invalid.validity, invalid.validationMessage, invalid);
    else this.internals.setValidity({});
  }
}
