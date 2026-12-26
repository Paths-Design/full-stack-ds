import { DestroyRef, ElementRef, Injectable, inject, signal } from '@angular/core';

/**
 * Field-association service (FEAT-A11Y-LABEL-ID-ASSOCIATION-01).
 *
 * A field composer (Field) provides this at its component injector
 * (`providers: [FieldAssociationService]`) and connects a getter over its
 * generated ids; a form control projected into the composer's content sits
 * inside the composer's element-injector chain and can therefore inject the
 * SAME instance optionally, binding `id` / `aria-describedby` on its root.
 *
 * The connected source is a GETTER so reads reflect the composer's current
 * state (status switches help↔error) on every change-detection pass.
 * Standalone controls inject `{ optional: true }`, get null, and render no
 * generated ids — unchanged behavior outside a composer.
 */
export interface FieldAssociation {
  name?: string;
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  /** Generated id for the projected control element (the label's `for` target). */
  controlId: string;
  /** Space-joined describedby id list, or undefined when nothing applies. */
  describedBy: string | undefined;
}

@Injectable()
export class FieldAssociationService {
  private source: (() => FieldAssociation) | undefined;

  private composer?: HTMLElement;
  private instanceId?: string;
  private readonly hosts = new Set<HTMLElement>();
  private readonly revision = signal(0);

  connect(source: () => FieldAssociation, instanceId?: string): this {
    this.source = source;
    this.instanceId = instanceId;
    if (instanceId) {
      const composer: HTMLElement = inject(ElementRef).nativeElement;
      this.composer = composer;
      this.observeId(composer, true);
    }
    return this;
  }

  // Angular projects light DOM using the declaration injector. Membership
  // therefore comes from the rendered control region, not injection alone.
  forControl(): { readonly current: FieldAssociation | undefined } {
    const host: HTMLElement = inject(ElementRef).nativeElement;
    const read = () => !this.composer || this.controlHost() === host ? this.current : undefined;
    this.hosts.add(host);
    if (!this.composer) this.observeId(host);
    inject(DestroyRef).onDestroy(() => {
      this.hosts.delete(host);
      this.revision.update(n => n + 1);
    });
    return {
      get current() {
        return read();
      },
    };
  }

  private observeId(host: HTMLElement, subtree = false): void {
    const Observer = host.ownerDocument.defaultView?.MutationObserver;
    if (!Observer) return;
    const observer = new Observer(() => this.revision.update(n => n + 1));
    observer.observe(host, { subtree, attributes: true, attributeFilter: ['id'] });
    inject(DestroyRef).onDestroy(() => observer.disconnect());
  }

  private controlHost(): HTMLElement | undefined {
    this.revision();
    for (const host of this.hosts) {
      const region = host.closest('[data-fsds-field-control-slot]');
      if (region && this.composer?.contains(region)) return host;
    }
    return undefined;
  }

  get current(): FieldAssociation | undefined {
    const field = this.source?.();
    if (!field || !this.composer) return field;
    this.revision();
    // Projection can put caller-owned elements between an injected control
    // and its composer. Reserve their IDs, excluding the generated native
    // control itself so its own ID cannot cause a feedback loop.
    const reserved = (id: string) => {
      if (this.composer?.id === id) return true;
      for (const host of this.hosts) {
        let node: HTMLElement | null = host;
        while (node && node !== this.composer) {
          if (node.id === id) return true;
          node = node.parentElement;
        }
      }
      return false;
    };
    if (!reserved(field.controlId)) return field;
    let controlId = this.instanceId + '-control';
    while (reserved(controlId)) controlId += '-native';
    return { ...field, controlId };
  }
}
