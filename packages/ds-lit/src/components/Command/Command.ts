// @generated:start imports
import { LitElement, html, css, nothing } from 'lit';
import { ref } from 'lit/directives/ref.js';
import { requestNativeTextChange } from "../../primitives/interaction.js";
import { property } from 'lit/decorators.js';
import '../Icon/Icon.js';
import { CommandBehavior } from './CommandBehavior.js';
import { ifDefined } from 'lit/directives/if-defined.js';
// @generated:end

// @custom:start imports

// @custom:end

// @generated:start types

function fsdsFilterResults(input: HTMLElement | null, query: string, enabled: boolean | undefined, predicate: ((value: string, search: string) => number) | undefined, selector: string, valueAttribute: string, readQuery: (() => string) | undefined = undefined, readValue: ((item: HTMLElement) => string | null) | undefined = undefined, itemHost: string | undefined = undefined): () => void {
  if (!input) return () => {};
  const root = input.getRootNode() as ParentNode;
  const list = Array.from(root.querySelectorAll<HTMLElement>('[id]')).find(node => node.id === input.getAttribute('aria-controls'));
  if (!list) return () => {};
  const owned = new Map<HTMLElement, [string, string]>();
  let disposed = false;
  const restore = (item: HTMLElement) => {
    const previous = owned.get(item);
    if (!previous) return;
    if (item.style.getPropertyValue('display') === 'none' && item.style.getPropertyPriority('display') === 'important') {
      if (previous[0]) item.style.setProperty('display', previous[0], previous[1]);
      else item.style.removeProperty('display');
    }
    owned.delete(item);
  };
  const nextAncestor = (node: Element): Element | null => node.assignedSlot ?? node.parentElement ?? (node.getRootNode() as ShadowRoot).host ?? null;
  const authoredHidden = (item: Element): boolean => {
    for (let node: Element | null = item; node; node = nextAncestor(node)) {
      const hidden = node.getAttribute('hidden');
      if (hidden !== null && hidden.toLowerCase() !== 'until-found') return true;
    }
    return false;
  };
  const observer = new MutationObserver(() => apply());
  const apply = () => {
    if (disposed) return;
    observer.disconnect();
    const acceptedQuery = readQuery ? readQuery() : query;
    const items = new Set<HTMLElement>();
    const roots = new Set<Node>([list]);
    const visit = (node: Element) => {
      if (node.matches(selector)) items.add(node as HTMLElement);
      if (node instanceof HTMLSlotElement) for (const child of node.assignedElements({flatten:true})) { roots.add(child); visit(child); }
      for (const child of node.children) visit(child);
      if (node.shadowRoot) { roots.add(node.shadowRoot); for (const child of node.shadowRoot.children) visit(child); }
    };
    visit(list);
    for (const item of owned.keys()) if (!items.has(item)) restore(item);
    for (const item of items) {
      const value = item.getAttribute(valueAttribute) ?? readValue?.(item) ?? item.textContent ?? '';
      const include = !authoredHidden(item) && (enabled === false || !acceptedQuery.trim() || (predicate ? predicate(value, acceptedQuery) >= 1 : value.toLocaleLowerCase().includes(acceptedQuery.trim().toLocaleLowerCase())));
      if (include) restore(item);
      else {
        if (!owned.has(item) || item.style.getPropertyValue('display') !== 'none' || item.style.getPropertyPriority('display') !== 'important') owned.set(item, [item.style.getPropertyValue('display'), item.style.getPropertyPriority('display')]);
        item.style.setProperty('display', 'none', 'important');
      }
    }
    const active = input.getAttribute('aria-activedescendant');
    if (active && Array.from(owned.keys()).some(item => item.id === active)) input.removeAttribute('aria-activedescendant');
    for (const node of roots) observer.observe(node, {childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['class','role','slot','hidden','style',valueAttribute]});
    const ancestors = new Set<Element>();
    for (const item of items) for (let node = nextAncestor(item); node; node = nextAncestor(node)) ancestors.add(node);
    for (const node of ancestors) if (!roots.has(node)) observer.observe(node, {attributes:true,attributeFilter:['hidden']});
  };
  const click = (event: Event) => {
    apply();
    const path = event.composedPath();
    const option = path.find((node): node is HTMLElement =>
      node instanceof HTMLElement && node.matches(selector));
    // A projected host can itself receive a click without its inner option
    // appearing in the event path. Resolve only a declared item host.
    const host = !option && itemHost && path.find((node): node is HTMLElement =>
      node instanceof HTMLElement && node.matches(itemHost));
    const item = option ?? (host ? host.querySelector<HTMLElement>(selector) : null);
    if (!item) return;
    const { visibility } = getComputedStyle(item);
    for (let node: Element | null = item; node; node = nextAncestor(node)) {
      if (owned.has(item) || visibility === "hidden" || visibility === "collapse" ||
          getComputedStyle(node).display === "none" ||
          node.matches('[aria-disabled="true"], [disabled], [inert]')) {
        event.preventDefault();
        event.stopImmediatePropagation();
        return;
      }
    }
  };
  input.addEventListener('keydown',apply,true);
  list.addEventListener('click',click,true);
  list.addEventListener('slotchange',apply);
  apply();
  return () => { disposed = true; observer.disconnect(); input.removeEventListener('keydown',apply,true); list.removeEventListener('click',click,true); list.removeEventListener('slotchange',apply); for (const item of owned.keys()) restore(item); };
}

// @generated:end

// @custom:start types

// @custom:end

// @generated:start component
export class CommandElement extends LitElement {
  private resultFilterDispose?: () => void;
  protected readonly resultFilterObserver = (() => { this.addController({hostUpdated: () => { this.resultFilterDispose?.(); this.resultFilterDispose = fsdsFilterResults(this.renderRoot.querySelector<HTMLElement>('.command__input'), this.behavior.search, this.shouldFilter, this.filter, ".command__item[role=\"option\"]", "data-value", () => this.behavior.search); }, hostDisconnected: () => this.resultFilterDispose?.()}); return true; })();
  static override styles = css`
    :host { display: contents; }
    /* @generated by ds-codegen from the box-model primitive */
    @layer components {
      @layer primitive, defaults, box, axes, sides;
      :where([data-fsds-component]), :host([data-fsds-component]) {
        --fsds-box-model-padding: initial;
        --fsds-box-model-padding-block: initial;
        --fsds-box-model-padding-block-start: initial;
        --fsds-box-model-padding-block-end: initial;
        --fsds-box-model-padding-inline: initial;
        --fsds-box-model-padding-inline-start: initial;
        --fsds-box-model-padding-inline-end: initial;
        --fsds-box-model-gap: initial;
        --fsds-box-model-width: initial;
        --fsds-box-model-min-width: initial;
        --fsds-box-model-max-width: initial;
        --fsds-box-model-height: initial;
        --fsds-box-model-min-height: initial;
        --fsds-box-model-max-height: initial;
      }
      @layer box {
        :where([data-fsds-box]) {
          padding: var(--fsds-box-model-padding, revert-layer);
          gap: var(--fsds-box-model-gap, revert-layer);
          width: var(--fsds-box-model-width, revert-layer);
          min-width: var(--fsds-box-model-min-width, revert-layer);
          max-width: var(--fsds-box-model-max-width, revert-layer);
          height: var(--fsds-box-model-height, revert-layer);
          min-height: var(--fsds-box-model-min-height, revert-layer);
          max-height: var(--fsds-box-model-max-height, revert-layer);
        }
      }
      @layer axes {
        :where([data-fsds-box]) {
          padding-block: var(--fsds-box-model-padding-block, revert-layer);
          padding-inline: var(--fsds-box-model-padding-inline, revert-layer);
        }
      }
      @layer sides {
        :where([data-fsds-box]) {
          padding-block-start: var(--fsds-box-model-padding-block-start, revert-layer);
          padding-block-end: var(--fsds-box-model-padding-block-end, revert-layer);
          padding-inline-start: var(--fsds-box-model-padding-inline-start, revert-layer);
          padding-inline-end: var(--fsds-box-model-padding-inline-end, revert-layer);
        }
      }
    }


    .command {
      --_fsds-command-color-overlay: var(--fsds-semantic-overlay-scrim-strong, rgba(0,0,0,0.64));
      --_fsds-command-color-background: var(--fsds-semantic-color-background-primary, #ffffff);
      --_fsds-command-color-border: var(--fsds-semantic-surface-border-subtle, #d0d0d0);
      --_fsds-command-color-border-light: var(--fsds-semantic-color-border-subtle, #d0d0d0);
      --_fsds-command-color-text: var(--fsds-semantic-color-foreground-primary, #141414);
      --_fsds-command-color-text-muted: var(--fsds-semantic-color-foreground-tertiary, #727272);
      --_fsds-command-border-width: var(--fsds-semantic-shape-control-border-default-width, 1px);
      --_fsds-command-border-radius: var(--fsds-semantic-shape-control-radius-default, 6px);
      --_fsds-command-size-max-width: 640px;
      --_fsds-command-size-max-height: 400px;
      --_fsds-command-size-top-offset: 10vh;
      --_fsds-command-size-icon: var(--fsds-core-spacing-size-04, 8px);
      --_fsds-command-spacing-dialog-padding: var(--fsds-core-spacing-size-04, 8px);
      --_fsds-command-text-size: var(--fsds-semantic-typography-body-02, 16px);
      --_fsds-command-text-size-small: var(--fsds-semantic-typography-body-04, 12px);
      --_fsds-command-shadow: var(--fsds-semantic-elevation-surface-floating, 0px 2px 4px #0000000f, 0px 4px 8px #0000001a);
      --_fsds-command-opacity-disabled: var(--fsds-semantic-interaction-disabled-opacity, 0.5);
      --_fsds-command-color-background-hover: var(--fsds-semantic-interaction-background-hover, #f7f7f7);
    }

    @layer components.defaults {
    .command {
      padding-block-start: var(--fsds-box-model-padding-block-start, 0);
      padding-block-end: var(--fsds-box-model-padding-block-end, 0);
      padding-inline-start: var(--fsds-box-model-padding-inline-start, 0);
      padding-inline-end: var(--fsds-box-model-padding-inline-end, 0);
      gap: var(--fsds-box-model-gap, var(--fsds-semantic-structure-size-gap, 16px));
      width: var(--fsds-box-model-width, auto);
      min-width: var(--fsds-box-model-min-width, 0);
      max-width: var(--fsds-box-model-max-width, none);
      height: var(--fsds-box-model-height, auto);
      min-height: var(--fsds-box-model-min-height, 0);
      max-height: var(--fsds-box-model-max-height, none);
      position: fixed;
      inset: 0;
      z-index: 1000;
      display: flex;
      align-items: flex-start;
      justify-content: center;
      padding-top: var(--fsds-command-size-top-offset, var(--_fsds-command-size-top-offset, 10vh));
      pointer-events: none;

      &[aria-disabled="true"] {
        opacity: var(--fsds-command-design-disabled-appearance-opacity, var(--fsds-command-opacity-disabled, var(--_fsds-command-opacity-disabled, 0.5)));
      }
    }

    .command__overlay {
      position: absolute;
      inset: 0;
      background-color: var(--fsds-command-design-overlay-background-fill, var(--fsds-command-color-overlay, var(--_fsds-command-color-overlay, rgba(0,0,0,0.64))));
      pointer-events: auto;
    }

    .command__dialog {
      position: relative;
      display: flex;
      flex-direction: column;
      width: 100%;
      max-width: var(--fsds-command-design-dialog-sizing-max-width, var(--fsds-command-size-max-width, var(--_fsds-command-size-max-width, 640px)));
      max-height: var(--fsds-command-design-dialog-sizing-max-height, var(--fsds-command-size-max-height, var(--_fsds-command-size-max-height, 400px)));
      background-color: var(--fsds-command-design-dialog-background-fill, var(--fsds-command-color-background, var(--_fsds-command-color-background, #ffffff)));
      color: var(--fsds-command-design-dialog-foreground-color, var(--fsds-command-color-text, var(--_fsds-command-color-text, #141414)));
      border-color: var(--fsds-command-design-dialog-border-color, var(--fsds-command-color-border, var(--_fsds-command-color-border, #d0d0d0)));
      border-style: var(--fsds-command-design-dialog-border-style, solid);
      border-width: var(--fsds-command-design-dialog-border-width, var(--fsds-command-border-width, var(--_fsds-command-border-width, 1px)));
      border-radius: var(--fsds-command-design-dialog-shape-radius, var(--fsds-command-border-radius, var(--_fsds-command-border-radius, 6px)));
      box-shadow: var(--fsds-command-design-dialog-elevation-shadow, var(--fsds-command-shadow, var(--_fsds-command-shadow, 0px 2px 4px #0000000f, 0px 4px 8px #0000001a)));
      overflow: hidden;
      pointer-events: auto;
      box-sizing: border-box;
    }

    .command__inputWrapper {
      display: flex;
      align-items: center;
      gap: var(--fsds-command-design-input-wrapper-spacing-gap, 8px);
      padding: var(--fsds-command-design-input-wrapper-spacing-padding, var(--fsds-command-spacing-dialog-padding, var(--_fsds-command-spacing-dialog-padding, 8px)));
      border-bottom-color: var(--fsds-command-design-input-wrapper-border-bottom-color, var(--fsds-command-color-border-light, var(--_fsds-command-color-border-light, #d0d0d0)));
      border-bottom-style: var(--fsds-command-design-input-wrapper-border-bottom-style, solid);
      border-bottom-width: var(--fsds-command-design-input-wrapper-border-bottom-width, 1px);
    }

    .command__searchIcon {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      width: var(--fsds-command-design-search-icon-sizing-width, var(--fsds-command-size-icon, var(--_fsds-command-size-icon, 8px)));
      height: var(--fsds-command-design-search-icon-sizing-height, var(--fsds-command-size-icon, var(--_fsds-command-size-icon, 8px)));
      color: var(--fsds-command-design-search-icon-foreground-color, var(--fsds-command-color-text-muted, var(--_fsds-command-color-text-muted, #727272)));
    }

    .command__input {
      flex: 1 1 auto;
      background: transparent;
      border: 0;
      outline: none;
      padding: var(--fsds-command-design-input-spacing-padding, 0);
      color: var(--fsds-command-design-input-foreground-color, var(--fsds-command-color-text, var(--_fsds-command-color-text, #141414)));
      font-size: var(--fsds-command-design-input-typography-size, var(--fsds-command-text-size, var(--_fsds-command-text-size, 16px)));
      font-family: var(--fsds-command-design-input-typography-family, inherit);
    }

    .command__list {
      flex: 1 1 auto;
      overflow-y: auto;
      padding: var(--fsds-command-design-list-spacing-padding, 4px 0);
      margin: 0;
      list-style: none;
    }

    .command__empty {
      display: block;
      padding: var(--fsds-command-design-empty-spacing-padding, var(--fsds-command-spacing-dialog-padding, var(--_fsds-command-spacing-dialog-padding, 8px)));
      text-align: var(--fsds-command-design-empty-typography-alignment, center);
      color: var(--fsds-command-design-empty-foreground-color, var(--fsds-command-color-text-muted, var(--_fsds-command-color-text-muted, #727272)));
      font-size: var(--fsds-command-design-empty-typography-size, var(--fsds-command-text-size-small, var(--_fsds-command-text-size-small, 12px)));
    }

    .command__group {
      display: block;
    }

    .command__groupHeading {
      display: block;
      padding: var(--fsds-command-design-group-heading-spacing-padding, 8px 12px 4px);
      color: var(--fsds-command-design-group-heading-foreground-color, var(--fsds-command-color-text-muted, var(--_fsds-command-color-text-muted, #727272)));
      font-size: var(--fsds-command-design-group-heading-typography-size, var(--fsds-command-text-size-small, var(--_fsds-command-text-size-small, 12px)));
      font-weight: var(--fsds-command-design-group-heading-typography-weight, 600);
      text-transform: uppercase;
      letter-spacing: var(--fsds-command-design-group-heading-typography-tracking, 0.04em);
    }

    .command__groupItems {
      display: flex;
      flex-direction: column;
    }

    .command__item {
      display: flex;
      align-items: center;
      gap: var(--fsds-command-design-item-spacing-gap, 8px);
      padding: var(--fsds-command-design-item-spacing-padding, 8px 12px);
      color: var(--fsds-command-design-item-foreground-color, var(--fsds-command-color-text, var(--_fsds-command-color-text, #141414)));
      cursor: pointer;
      border-radius: var(--fsds-command-design-item-shape-radius, var(--fsds-command-border-radius, var(--_fsds-command-border-radius, 6px)));
    }

    .command__item:hover:not([aria-disabled="true"]) {
      background-color: var(--fsds-command-design-condition-a27a1da9c734-background-fill, var(--fsds-command-color-background-hover, var(--_fsds-command-color-background-hover, #f7f7f7)));
    }

    .command__item[aria-selected="true"] {
      background-color: var(--fsds-command-design-condition-7f281ded35b0-background-fill, var(--fsds-command-color-background-hover, var(--_fsds-command-color-background-hover, #f7f7f7)));
      color: var(--fsds-command-design-condition-7f281ded35b0-foreground-color, var(--fsds-command-color-text, var(--_fsds-command-color-text, #141414)));
    }

    .command__itemIcon {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      width: var(--fsds-command-design-item-icon-sizing-width, var(--fsds-command-size-icon, var(--_fsds-command-size-icon, 8px)));
      height: var(--fsds-command-design-item-icon-sizing-height, var(--fsds-command-size-icon, var(--_fsds-command-size-icon, 8px)));
      color: var(--fsds-command-design-item-icon-foreground-color, var(--fsds-command-color-text-muted, var(--_fsds-command-color-text-muted, #727272)));
    }

    .command__itemContent {
      flex: 1 1 auto;
      display: flex;
      flex-direction: column;
      min-width: 0;
    }

    .command__itemLabel {
      display: block;
      color: var(--fsds-command-design-item-label-foreground-color, var(--fsds-command-color-text, var(--_fsds-command-color-text, #141414)));
      font-size: var(--fsds-command-design-item-label-typography-size, var(--fsds-command-text-size, var(--_fsds-command-text-size, 16px)));
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .command__itemDescription {
      display: block;
      color: var(--fsds-command-design-item-description-foreground-color, var(--fsds-command-color-text-muted, var(--_fsds-command-color-text-muted, #727272)));
      font-size: var(--fsds-command-design-item-description-typography-size, var(--fsds-command-text-size-small, var(--_fsds-command-text-size-small, 12px)));
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .command__separator {
      display: block;
      height: 1px;
      margin: 4px 8px;
      background-color: var(--fsds-command-design-separator-background-fill, var(--fsds-command-color-border-light, var(--_fsds-command-color-border-light, #d0d0d0)));
    }
    }
  `;

  @property({ type: Boolean }) open?: boolean;
  @property({ type: Boolean }) defaultOpen?: boolean;
  @property({ attribute: false }) onOpenChange?: (open: boolean) => void;
  @property({ type: String }) search?: string;
  @property({ type: String }) defaultSearch?: string;
  @property({ attribute: false }) onSearchChange?: (value: string) => void;
  @property({ type: String }) placeholder!: string;
  @property({ type: String }) searchLabel!: string;
  @property({ type: Boolean }) noResults?: boolean = false;
  @property({ type: String }) emptyMessage!: string;
  @property({ type: String }) label!: string;
  @property({ type: Boolean }) shouldFilter?: boolean = true;
  @property({ attribute: false }) filter?: ((value: string, search: string) => number) | undefined;
  private interactionPanel?: HTMLElement;

  private initializedBehavior?: CommandBehavior;
  private get behavior(): CommandBehavior {
    const host = this;
    return this.initializedBehavior ??= new CommandBehavior(this, {
    get containerEl() { return host.interactionPanel; },
    open: () => this.open,
    defaultOpen: this.defaultOpen,
    onOpenChange: (v) => this.onOpenChange?.(v),
    search: () => this.search,
    defaultSearch: this.defaultSearch,
    onSearchChange: (v) => this.onSearchChange?.(v),
  });
  }

  private _handleOverlayClick = (): void => {
    this.behavior.setOpen(false);
  };

  private _moving = false;
  private _portaled = false;
  private _portalOriginParent: Node | null = null;
  private _portalOriginNext: Node | null = null;

  override connectedCallback(): void {
    super.connectedCallback();
    this.setAttribute("data-fsds-component", "command");
    this.addEventListener('click', this._handleOverlayClick);
    if (!this._portaled && typeof document !== "undefined" && this.parentNode && this.parentNode !== document.body) {
      this._portalOriginParent = this.parentNode;
      this._portalOriginNext = this.nextSibling;
      this._portaled = true;
      this._moving = true;
      document.body.appendChild(this);
      this._moving = false;
    }
  }

  override disconnectedCallback(): void {
    this.removeEventListener('click', this._handleOverlayClick);
    if (!this._moving) {
      if (this._portalOriginParent && this._portalOriginParent.isConnected) {
        this._portalOriginParent.insertBefore(this, this._portalOriginNext);
      }
      this._portaled = false;
      this._portalOriginParent = null;
      this._portalOriginNext = null;
    }
    super.disconnectedCallback();
  }

  private computeClasses(): string {
    return [
      "command",
    ].filter(Boolean).join(" ");
  }

  override render() {
    return html`<div class="${this.computeClasses()}" data-fsds-box="">
  ${this.behavior.open ? html`
  <div class=${'command__overlay'} aria-hidden="true" data-fsds-channel-renders="open"></div>
  ` : nothing}
  ${this.behavior.open ? html`
  <div class=${'command__dialog'} ${ref(element => { this.interactionPanel = element instanceof HTMLElement ? element : undefined; })} role="dialog" aria-modal="true" aria-label=${ifDefined(this.label)} data-fsds-channel-renders="open" @click=${(e: Event) => e.stopPropagation()}>
    <label class=${'command__inputWrapper'} for="command-input">
      <fsds-icon class=${'command__searchIcon'} .name=${"search"} .size=${"sm"}></fsds-icon>
      <input class=${'command__input'} type="search" role="combobox" aria-autocomplete="list" @input=${(e: Event) => requestNativeTextChange(e, () => this.behavior.setSearch((e.currentTarget as HTMLInputElement).value), () => this.behavior.search)} @keydown=${(e: KeyboardEvent) => this.behavior.handleInputKeydown(e)} aria-expanded=${this.behavior.open ? 'true' : 'false'} aria-label=${ifDefined(this.searchLabel)} placeholder=${ifDefined(this.placeholder)} .value=${this.behavior.search} id="command-input" aria-controls="command-list" />
    </label>
    <div class=${'command__list'} role="listbox" aria-label=${ifDefined(this.searchLabel)} id="command-list">
      ${this.noResults ? html`
      <div class=${'command__empty'}>${this.emptyMessage}</div>
      ` : nothing}
      <slot name="items"></slot>
      <div class=${'command__separator'} role="separator" aria-hidden="true"></div>
    </div>
  </div>
  ` : nothing}
</div>`;
  }
}

customElements.define('fsds-command', CommandElement);


export class CommandListElement extends LitElement {
  static override styles = css`
    :host { display: contents; }
    /* @generated by ds-codegen from the box-model primitive */
    @layer components {
      @layer primitive, defaults, box, axes, sides;
      :where([data-fsds-component]), :host([data-fsds-component]) {
        --fsds-box-model-padding: initial;
        --fsds-box-model-padding-block: initial;
        --fsds-box-model-padding-block-start: initial;
        --fsds-box-model-padding-block-end: initial;
        --fsds-box-model-padding-inline: initial;
        --fsds-box-model-padding-inline-start: initial;
        --fsds-box-model-padding-inline-end: initial;
        --fsds-box-model-gap: initial;
        --fsds-box-model-width: initial;
        --fsds-box-model-min-width: initial;
        --fsds-box-model-max-width: initial;
        --fsds-box-model-height: initial;
        --fsds-box-model-min-height: initial;
        --fsds-box-model-max-height: initial;
      }
      @layer box {
        :where([data-fsds-box]) {
          padding: var(--fsds-box-model-padding, revert-layer);
          gap: var(--fsds-box-model-gap, revert-layer);
          width: var(--fsds-box-model-width, revert-layer);
          min-width: var(--fsds-box-model-min-width, revert-layer);
          max-width: var(--fsds-box-model-max-width, revert-layer);
          height: var(--fsds-box-model-height, revert-layer);
          min-height: var(--fsds-box-model-min-height, revert-layer);
          max-height: var(--fsds-box-model-max-height, revert-layer);
        }
      }
      @layer axes {
        :where([data-fsds-box]) {
          padding-block: var(--fsds-box-model-padding-block, revert-layer);
          padding-inline: var(--fsds-box-model-padding-inline, revert-layer);
        }
      }
      @layer sides {
        :where([data-fsds-box]) {
          padding-block-start: var(--fsds-box-model-padding-block-start, revert-layer);
          padding-block-end: var(--fsds-box-model-padding-block-end, revert-layer);
          padding-inline-start: var(--fsds-box-model-padding-inline-start, revert-layer);
          padding-inline-end: var(--fsds-box-model-padding-inline-end, revert-layer);
        }
      }
    }


    .command {
      --_fsds-command-color-overlay: var(--fsds-semantic-overlay-scrim-strong, rgba(0,0,0,0.64));
      --_fsds-command-color-background: var(--fsds-semantic-color-background-primary, #ffffff);
      --_fsds-command-color-border: var(--fsds-semantic-surface-border-subtle, #d0d0d0);
      --_fsds-command-color-border-light: var(--fsds-semantic-color-border-subtle, #d0d0d0);
      --_fsds-command-color-text: var(--fsds-semantic-color-foreground-primary, #141414);
      --_fsds-command-color-text-muted: var(--fsds-semantic-color-foreground-tertiary, #727272);
      --_fsds-command-border-width: var(--fsds-semantic-shape-control-border-default-width, 1px);
      --_fsds-command-border-radius: var(--fsds-semantic-shape-control-radius-default, 6px);
      --_fsds-command-size-max-width: 640px;
      --_fsds-command-size-max-height: 400px;
      --_fsds-command-size-top-offset: 10vh;
      --_fsds-command-size-icon: var(--fsds-core-spacing-size-04, 8px);
      --_fsds-command-spacing-dialog-padding: var(--fsds-core-spacing-size-04, 8px);
      --_fsds-command-text-size: var(--fsds-semantic-typography-body-02, 16px);
      --_fsds-command-text-size-small: var(--fsds-semantic-typography-body-04, 12px);
      --_fsds-command-shadow: var(--fsds-semantic-elevation-surface-floating, 0px 2px 4px #0000000f, 0px 4px 8px #0000001a);
      --_fsds-command-opacity-disabled: var(--fsds-semantic-interaction-disabled-opacity, 0.5);
      --_fsds-command-color-background-hover: var(--fsds-semantic-interaction-background-hover, #f7f7f7);
    }

    @layer components.defaults {
    .command {
      padding-block-start: var(--fsds-box-model-padding-block-start, 0);
      padding-block-end: var(--fsds-box-model-padding-block-end, 0);
      padding-inline-start: var(--fsds-box-model-padding-inline-start, 0);
      padding-inline-end: var(--fsds-box-model-padding-inline-end, 0);
      gap: var(--fsds-box-model-gap, var(--fsds-semantic-structure-size-gap, 16px));
      width: var(--fsds-box-model-width, auto);
      min-width: var(--fsds-box-model-min-width, 0);
      max-width: var(--fsds-box-model-max-width, none);
      height: var(--fsds-box-model-height, auto);
      min-height: var(--fsds-box-model-min-height, 0);
      max-height: var(--fsds-box-model-max-height, none);
      position: fixed;
      inset: 0;
      z-index: 1000;
      display: flex;
      align-items: flex-start;
      justify-content: center;
      padding-top: var(--fsds-command-size-top-offset, var(--_fsds-command-size-top-offset, 10vh));
      pointer-events: none;

      &[aria-disabled="true"] {
        opacity: var(--fsds-command-design-disabled-appearance-opacity, var(--fsds-command-opacity-disabled, var(--_fsds-command-opacity-disabled, 0.5)));
      }
    }

    .command__overlay {
      position: absolute;
      inset: 0;
      background-color: var(--fsds-command-design-overlay-background-fill, var(--fsds-command-color-overlay, var(--_fsds-command-color-overlay, rgba(0,0,0,0.64))));
      pointer-events: auto;
    }

    .command__dialog {
      position: relative;
      display: flex;
      flex-direction: column;
      width: 100%;
      max-width: var(--fsds-command-design-dialog-sizing-max-width, var(--fsds-command-size-max-width, var(--_fsds-command-size-max-width, 640px)));
      max-height: var(--fsds-command-design-dialog-sizing-max-height, var(--fsds-command-size-max-height, var(--_fsds-command-size-max-height, 400px)));
      background-color: var(--fsds-command-design-dialog-background-fill, var(--fsds-command-color-background, var(--_fsds-command-color-background, #ffffff)));
      color: var(--fsds-command-design-dialog-foreground-color, var(--fsds-command-color-text, var(--_fsds-command-color-text, #141414)));
      border-color: var(--fsds-command-design-dialog-border-color, var(--fsds-command-color-border, var(--_fsds-command-color-border, #d0d0d0)));
      border-style: var(--fsds-command-design-dialog-border-style, solid);
      border-width: var(--fsds-command-design-dialog-border-width, var(--fsds-command-border-width, var(--_fsds-command-border-width, 1px)));
      border-radius: var(--fsds-command-design-dialog-shape-radius, var(--fsds-command-border-radius, var(--_fsds-command-border-radius, 6px)));
      box-shadow: var(--fsds-command-design-dialog-elevation-shadow, var(--fsds-command-shadow, var(--_fsds-command-shadow, 0px 2px 4px #0000000f, 0px 4px 8px #0000001a)));
      overflow: hidden;
      pointer-events: auto;
      box-sizing: border-box;
    }

    .command__inputWrapper {
      display: flex;
      align-items: center;
      gap: var(--fsds-command-design-input-wrapper-spacing-gap, 8px);
      padding: var(--fsds-command-design-input-wrapper-spacing-padding, var(--fsds-command-spacing-dialog-padding, var(--_fsds-command-spacing-dialog-padding, 8px)));
      border-bottom-color: var(--fsds-command-design-input-wrapper-border-bottom-color, var(--fsds-command-color-border-light, var(--_fsds-command-color-border-light, #d0d0d0)));
      border-bottom-style: var(--fsds-command-design-input-wrapper-border-bottom-style, solid);
      border-bottom-width: var(--fsds-command-design-input-wrapper-border-bottom-width, 1px);
    }

    .command__searchIcon {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      width: var(--fsds-command-design-search-icon-sizing-width, var(--fsds-command-size-icon, var(--_fsds-command-size-icon, 8px)));
      height: var(--fsds-command-design-search-icon-sizing-height, var(--fsds-command-size-icon, var(--_fsds-command-size-icon, 8px)));
      color: var(--fsds-command-design-search-icon-foreground-color, var(--fsds-command-color-text-muted, var(--_fsds-command-color-text-muted, #727272)));
    }

    .command__input {
      flex: 1 1 auto;
      background: transparent;
      border: 0;
      outline: none;
      padding: var(--fsds-command-design-input-spacing-padding, 0);
      color: var(--fsds-command-design-input-foreground-color, var(--fsds-command-color-text, var(--_fsds-command-color-text, #141414)));
      font-size: var(--fsds-command-design-input-typography-size, var(--fsds-command-text-size, var(--_fsds-command-text-size, 16px)));
      font-family: var(--fsds-command-design-input-typography-family, inherit);
    }

    .command__list {
      flex: 1 1 auto;
      overflow-y: auto;
      padding: var(--fsds-command-design-list-spacing-padding, 4px 0);
      margin: 0;
      list-style: none;
    }

    .command__empty {
      display: block;
      padding: var(--fsds-command-design-empty-spacing-padding, var(--fsds-command-spacing-dialog-padding, var(--_fsds-command-spacing-dialog-padding, 8px)));
      text-align: var(--fsds-command-design-empty-typography-alignment, center);
      color: var(--fsds-command-design-empty-foreground-color, var(--fsds-command-color-text-muted, var(--_fsds-command-color-text-muted, #727272)));
      font-size: var(--fsds-command-design-empty-typography-size, var(--fsds-command-text-size-small, var(--_fsds-command-text-size-small, 12px)));
    }

    .command__group {
      display: block;
    }

    .command__groupHeading {
      display: block;
      padding: var(--fsds-command-design-group-heading-spacing-padding, 8px 12px 4px);
      color: var(--fsds-command-design-group-heading-foreground-color, var(--fsds-command-color-text-muted, var(--_fsds-command-color-text-muted, #727272)));
      font-size: var(--fsds-command-design-group-heading-typography-size, var(--fsds-command-text-size-small, var(--_fsds-command-text-size-small, 12px)));
      font-weight: var(--fsds-command-design-group-heading-typography-weight, 600);
      text-transform: uppercase;
      letter-spacing: var(--fsds-command-design-group-heading-typography-tracking, 0.04em);
    }

    .command__groupItems {
      display: flex;
      flex-direction: column;
    }

    .command__item {
      display: flex;
      align-items: center;
      gap: var(--fsds-command-design-item-spacing-gap, 8px);
      padding: var(--fsds-command-design-item-spacing-padding, 8px 12px);
      color: var(--fsds-command-design-item-foreground-color, var(--fsds-command-color-text, var(--_fsds-command-color-text, #141414)));
      cursor: pointer;
      border-radius: var(--fsds-command-design-item-shape-radius, var(--fsds-command-border-radius, var(--_fsds-command-border-radius, 6px)));
    }

    .command__item:hover:not([aria-disabled="true"]) {
      background-color: var(--fsds-command-design-condition-a27a1da9c734-background-fill, var(--fsds-command-color-background-hover, var(--_fsds-command-color-background-hover, #f7f7f7)));
    }

    .command__item[aria-selected="true"] {
      background-color: var(--fsds-command-design-condition-7f281ded35b0-background-fill, var(--fsds-command-color-background-hover, var(--_fsds-command-color-background-hover, #f7f7f7)));
      color: var(--fsds-command-design-condition-7f281ded35b0-foreground-color, var(--fsds-command-color-text, var(--_fsds-command-color-text, #141414)));
    }

    .command__itemIcon {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      width: var(--fsds-command-design-item-icon-sizing-width, var(--fsds-command-size-icon, var(--_fsds-command-size-icon, 8px)));
      height: var(--fsds-command-design-item-icon-sizing-height, var(--fsds-command-size-icon, var(--_fsds-command-size-icon, 8px)));
      color: var(--fsds-command-design-item-icon-foreground-color, var(--fsds-command-color-text-muted, var(--_fsds-command-color-text-muted, #727272)));
    }

    .command__itemContent {
      flex: 1 1 auto;
      display: flex;
      flex-direction: column;
      min-width: 0;
    }

    .command__itemLabel {
      display: block;
      color: var(--fsds-command-design-item-label-foreground-color, var(--fsds-command-color-text, var(--_fsds-command-color-text, #141414)));
      font-size: var(--fsds-command-design-item-label-typography-size, var(--fsds-command-text-size, var(--_fsds-command-text-size, 16px)));
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .command__itemDescription {
      display: block;
      color: var(--fsds-command-design-item-description-foreground-color, var(--fsds-command-color-text-muted, var(--_fsds-command-color-text-muted, #727272)));
      font-size: var(--fsds-command-design-item-description-typography-size, var(--fsds-command-text-size-small, var(--_fsds-command-text-size-small, 12px)));
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .command__separator {
      display: block;
      height: 1px;
      margin: 4px 8px;
      background-color: var(--fsds-command-design-separator-background-fill, var(--fsds-command-color-border-light, var(--_fsds-command-color-border-light, #d0d0d0)));
    }
    }
  `;

  override render() {
    return html`<fsds-stack as="ul" variant="horizontal" role="listbox" class="command__list"><slot></slot></fsds-stack>`;
  }
}

customElements.define('fsds-command-list', CommandListElement);

export class CommandGroupElement extends LitElement {
  static override styles = css`
    :host { display: contents; }
    /* @generated by ds-codegen from the box-model primitive */
    @layer components {
      @layer primitive, defaults, box, axes, sides;
      :where([data-fsds-component]), :host([data-fsds-component]) {
        --fsds-box-model-padding: initial;
        --fsds-box-model-padding-block: initial;
        --fsds-box-model-padding-block-start: initial;
        --fsds-box-model-padding-block-end: initial;
        --fsds-box-model-padding-inline: initial;
        --fsds-box-model-padding-inline-start: initial;
        --fsds-box-model-padding-inline-end: initial;
        --fsds-box-model-gap: initial;
        --fsds-box-model-width: initial;
        --fsds-box-model-min-width: initial;
        --fsds-box-model-max-width: initial;
        --fsds-box-model-height: initial;
        --fsds-box-model-min-height: initial;
        --fsds-box-model-max-height: initial;
      }
      @layer box {
        :where([data-fsds-box]) {
          padding: var(--fsds-box-model-padding, revert-layer);
          gap: var(--fsds-box-model-gap, revert-layer);
          width: var(--fsds-box-model-width, revert-layer);
          min-width: var(--fsds-box-model-min-width, revert-layer);
          max-width: var(--fsds-box-model-max-width, revert-layer);
          height: var(--fsds-box-model-height, revert-layer);
          min-height: var(--fsds-box-model-min-height, revert-layer);
          max-height: var(--fsds-box-model-max-height, revert-layer);
        }
      }
      @layer axes {
        :where([data-fsds-box]) {
          padding-block: var(--fsds-box-model-padding-block, revert-layer);
          padding-inline: var(--fsds-box-model-padding-inline, revert-layer);
        }
      }
      @layer sides {
        :where([data-fsds-box]) {
          padding-block-start: var(--fsds-box-model-padding-block-start, revert-layer);
          padding-block-end: var(--fsds-box-model-padding-block-end, revert-layer);
          padding-inline-start: var(--fsds-box-model-padding-inline-start, revert-layer);
          padding-inline-end: var(--fsds-box-model-padding-inline-end, revert-layer);
        }
      }
    }


    .command {
      --_fsds-command-color-overlay: var(--fsds-semantic-overlay-scrim-strong, rgba(0,0,0,0.64));
      --_fsds-command-color-background: var(--fsds-semantic-color-background-primary, #ffffff);
      --_fsds-command-color-border: var(--fsds-semantic-surface-border-subtle, #d0d0d0);
      --_fsds-command-color-border-light: var(--fsds-semantic-color-border-subtle, #d0d0d0);
      --_fsds-command-color-text: var(--fsds-semantic-color-foreground-primary, #141414);
      --_fsds-command-color-text-muted: var(--fsds-semantic-color-foreground-tertiary, #727272);
      --_fsds-command-border-width: var(--fsds-semantic-shape-control-border-default-width, 1px);
      --_fsds-command-border-radius: var(--fsds-semantic-shape-control-radius-default, 6px);
      --_fsds-command-size-max-width: 640px;
      --_fsds-command-size-max-height: 400px;
      --_fsds-command-size-top-offset: 10vh;
      --_fsds-command-size-icon: var(--fsds-core-spacing-size-04, 8px);
      --_fsds-command-spacing-dialog-padding: var(--fsds-core-spacing-size-04, 8px);
      --_fsds-command-text-size: var(--fsds-semantic-typography-body-02, 16px);
      --_fsds-command-text-size-small: var(--fsds-semantic-typography-body-04, 12px);
      --_fsds-command-shadow: var(--fsds-semantic-elevation-surface-floating, 0px 2px 4px #0000000f, 0px 4px 8px #0000001a);
      --_fsds-command-opacity-disabled: var(--fsds-semantic-interaction-disabled-opacity, 0.5);
      --_fsds-command-color-background-hover: var(--fsds-semantic-interaction-background-hover, #f7f7f7);
    }

    @layer components.defaults {
    .command {
      padding-block-start: var(--fsds-box-model-padding-block-start, 0);
      padding-block-end: var(--fsds-box-model-padding-block-end, 0);
      padding-inline-start: var(--fsds-box-model-padding-inline-start, 0);
      padding-inline-end: var(--fsds-box-model-padding-inline-end, 0);
      gap: var(--fsds-box-model-gap, var(--fsds-semantic-structure-size-gap, 16px));
      width: var(--fsds-box-model-width, auto);
      min-width: var(--fsds-box-model-min-width, 0);
      max-width: var(--fsds-box-model-max-width, none);
      height: var(--fsds-box-model-height, auto);
      min-height: var(--fsds-box-model-min-height, 0);
      max-height: var(--fsds-box-model-max-height, none);
      position: fixed;
      inset: 0;
      z-index: 1000;
      display: flex;
      align-items: flex-start;
      justify-content: center;
      padding-top: var(--fsds-command-size-top-offset, var(--_fsds-command-size-top-offset, 10vh));
      pointer-events: none;

      &[aria-disabled="true"] {
        opacity: var(--fsds-command-design-disabled-appearance-opacity, var(--fsds-command-opacity-disabled, var(--_fsds-command-opacity-disabled, 0.5)));
      }
    }

    .command__overlay {
      position: absolute;
      inset: 0;
      background-color: var(--fsds-command-design-overlay-background-fill, var(--fsds-command-color-overlay, var(--_fsds-command-color-overlay, rgba(0,0,0,0.64))));
      pointer-events: auto;
    }

    .command__dialog {
      position: relative;
      display: flex;
      flex-direction: column;
      width: 100%;
      max-width: var(--fsds-command-design-dialog-sizing-max-width, var(--fsds-command-size-max-width, var(--_fsds-command-size-max-width, 640px)));
      max-height: var(--fsds-command-design-dialog-sizing-max-height, var(--fsds-command-size-max-height, var(--_fsds-command-size-max-height, 400px)));
      background-color: var(--fsds-command-design-dialog-background-fill, var(--fsds-command-color-background, var(--_fsds-command-color-background, #ffffff)));
      color: var(--fsds-command-design-dialog-foreground-color, var(--fsds-command-color-text, var(--_fsds-command-color-text, #141414)));
      border-color: var(--fsds-command-design-dialog-border-color, var(--fsds-command-color-border, var(--_fsds-command-color-border, #d0d0d0)));
      border-style: var(--fsds-command-design-dialog-border-style, solid);
      border-width: var(--fsds-command-design-dialog-border-width, var(--fsds-command-border-width, var(--_fsds-command-border-width, 1px)));
      border-radius: var(--fsds-command-design-dialog-shape-radius, var(--fsds-command-border-radius, var(--_fsds-command-border-radius, 6px)));
      box-shadow: var(--fsds-command-design-dialog-elevation-shadow, var(--fsds-command-shadow, var(--_fsds-command-shadow, 0px 2px 4px #0000000f, 0px 4px 8px #0000001a)));
      overflow: hidden;
      pointer-events: auto;
      box-sizing: border-box;
    }

    .command__inputWrapper {
      display: flex;
      align-items: center;
      gap: var(--fsds-command-design-input-wrapper-spacing-gap, 8px);
      padding: var(--fsds-command-design-input-wrapper-spacing-padding, var(--fsds-command-spacing-dialog-padding, var(--_fsds-command-spacing-dialog-padding, 8px)));
      border-bottom-color: var(--fsds-command-design-input-wrapper-border-bottom-color, var(--fsds-command-color-border-light, var(--_fsds-command-color-border-light, #d0d0d0)));
      border-bottom-style: var(--fsds-command-design-input-wrapper-border-bottom-style, solid);
      border-bottom-width: var(--fsds-command-design-input-wrapper-border-bottom-width, 1px);
    }

    .command__searchIcon {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      width: var(--fsds-command-design-search-icon-sizing-width, var(--fsds-command-size-icon, var(--_fsds-command-size-icon, 8px)));
      height: var(--fsds-command-design-search-icon-sizing-height, var(--fsds-command-size-icon, var(--_fsds-command-size-icon, 8px)));
      color: var(--fsds-command-design-search-icon-foreground-color, var(--fsds-command-color-text-muted, var(--_fsds-command-color-text-muted, #727272)));
    }

    .command__input {
      flex: 1 1 auto;
      background: transparent;
      border: 0;
      outline: none;
      padding: var(--fsds-command-design-input-spacing-padding, 0);
      color: var(--fsds-command-design-input-foreground-color, var(--fsds-command-color-text, var(--_fsds-command-color-text, #141414)));
      font-size: var(--fsds-command-design-input-typography-size, var(--fsds-command-text-size, var(--_fsds-command-text-size, 16px)));
      font-family: var(--fsds-command-design-input-typography-family, inherit);
    }

    .command__list {
      flex: 1 1 auto;
      overflow-y: auto;
      padding: var(--fsds-command-design-list-spacing-padding, 4px 0);
      margin: 0;
      list-style: none;
    }

    .command__empty {
      display: block;
      padding: var(--fsds-command-design-empty-spacing-padding, var(--fsds-command-spacing-dialog-padding, var(--_fsds-command-spacing-dialog-padding, 8px)));
      text-align: var(--fsds-command-design-empty-typography-alignment, center);
      color: var(--fsds-command-design-empty-foreground-color, var(--fsds-command-color-text-muted, var(--_fsds-command-color-text-muted, #727272)));
      font-size: var(--fsds-command-design-empty-typography-size, var(--fsds-command-text-size-small, var(--_fsds-command-text-size-small, 12px)));
    }

    .command__group {
      display: block;
    }

    .command__groupHeading {
      display: block;
      padding: var(--fsds-command-design-group-heading-spacing-padding, 8px 12px 4px);
      color: var(--fsds-command-design-group-heading-foreground-color, var(--fsds-command-color-text-muted, var(--_fsds-command-color-text-muted, #727272)));
      font-size: var(--fsds-command-design-group-heading-typography-size, var(--fsds-command-text-size-small, var(--_fsds-command-text-size-small, 12px)));
      font-weight: var(--fsds-command-design-group-heading-typography-weight, 600);
      text-transform: uppercase;
      letter-spacing: var(--fsds-command-design-group-heading-typography-tracking, 0.04em);
    }

    .command__groupItems {
      display: flex;
      flex-direction: column;
    }

    .command__item {
      display: flex;
      align-items: center;
      gap: var(--fsds-command-design-item-spacing-gap, 8px);
      padding: var(--fsds-command-design-item-spacing-padding, 8px 12px);
      color: var(--fsds-command-design-item-foreground-color, var(--fsds-command-color-text, var(--_fsds-command-color-text, #141414)));
      cursor: pointer;
      border-radius: var(--fsds-command-design-item-shape-radius, var(--fsds-command-border-radius, var(--_fsds-command-border-radius, 6px)));
    }

    .command__item:hover:not([aria-disabled="true"]) {
      background-color: var(--fsds-command-design-condition-a27a1da9c734-background-fill, var(--fsds-command-color-background-hover, var(--_fsds-command-color-background-hover, #f7f7f7)));
    }

    .command__item[aria-selected="true"] {
      background-color: var(--fsds-command-design-condition-7f281ded35b0-background-fill, var(--fsds-command-color-background-hover, var(--_fsds-command-color-background-hover, #f7f7f7)));
      color: var(--fsds-command-design-condition-7f281ded35b0-foreground-color, var(--fsds-command-color-text, var(--_fsds-command-color-text, #141414)));
    }

    .command__itemIcon {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      width: var(--fsds-command-design-item-icon-sizing-width, var(--fsds-command-size-icon, var(--_fsds-command-size-icon, 8px)));
      height: var(--fsds-command-design-item-icon-sizing-height, var(--fsds-command-size-icon, var(--_fsds-command-size-icon, 8px)));
      color: var(--fsds-command-design-item-icon-foreground-color, var(--fsds-command-color-text-muted, var(--_fsds-command-color-text-muted, #727272)));
    }

    .command__itemContent {
      flex: 1 1 auto;
      display: flex;
      flex-direction: column;
      min-width: 0;
    }

    .command__itemLabel {
      display: block;
      color: var(--fsds-command-design-item-label-foreground-color, var(--fsds-command-color-text, var(--_fsds-command-color-text, #141414)));
      font-size: var(--fsds-command-design-item-label-typography-size, var(--fsds-command-text-size, var(--_fsds-command-text-size, 16px)));
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .command__itemDescription {
      display: block;
      color: var(--fsds-command-design-item-description-foreground-color, var(--fsds-command-color-text-muted, var(--_fsds-command-color-text-muted, #727272)));
      font-size: var(--fsds-command-design-item-description-typography-size, var(--fsds-command-text-size-small, var(--_fsds-command-text-size-small, 12px)));
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .command__separator {
      display: block;
      height: 1px;
      margin: 4px 8px;
      background-color: var(--fsds-command-design-separator-background-fill, var(--fsds-command-color-border-light, var(--_fsds-command-color-border-light, #d0d0d0)));
    }
    }
  `;

  override render() {
    return html`<fsds-stack class="command__group"><slot></slot></fsds-stack>`;
  }
}

customElements.define('fsds-command-group', CommandGroupElement);

export class CommandGroupHeadingElement extends LitElement {
  static override styles = css`
    :host { display: contents; }
    /* @generated by ds-codegen from the box-model primitive */
    @layer components {
      @layer primitive, defaults, box, axes, sides;
      :where([data-fsds-component]), :host([data-fsds-component]) {
        --fsds-box-model-padding: initial;
        --fsds-box-model-padding-block: initial;
        --fsds-box-model-padding-block-start: initial;
        --fsds-box-model-padding-block-end: initial;
        --fsds-box-model-padding-inline: initial;
        --fsds-box-model-padding-inline-start: initial;
        --fsds-box-model-padding-inline-end: initial;
        --fsds-box-model-gap: initial;
        --fsds-box-model-width: initial;
        --fsds-box-model-min-width: initial;
        --fsds-box-model-max-width: initial;
        --fsds-box-model-height: initial;
        --fsds-box-model-min-height: initial;
        --fsds-box-model-max-height: initial;
      }
      @layer box {
        :where([data-fsds-box]) {
          padding: var(--fsds-box-model-padding, revert-layer);
          gap: var(--fsds-box-model-gap, revert-layer);
          width: var(--fsds-box-model-width, revert-layer);
          min-width: var(--fsds-box-model-min-width, revert-layer);
          max-width: var(--fsds-box-model-max-width, revert-layer);
          height: var(--fsds-box-model-height, revert-layer);
          min-height: var(--fsds-box-model-min-height, revert-layer);
          max-height: var(--fsds-box-model-max-height, revert-layer);
        }
      }
      @layer axes {
        :where([data-fsds-box]) {
          padding-block: var(--fsds-box-model-padding-block, revert-layer);
          padding-inline: var(--fsds-box-model-padding-inline, revert-layer);
        }
      }
      @layer sides {
        :where([data-fsds-box]) {
          padding-block-start: var(--fsds-box-model-padding-block-start, revert-layer);
          padding-block-end: var(--fsds-box-model-padding-block-end, revert-layer);
          padding-inline-start: var(--fsds-box-model-padding-inline-start, revert-layer);
          padding-inline-end: var(--fsds-box-model-padding-inline-end, revert-layer);
        }
      }
    }


    .command {
      --_fsds-command-color-overlay: var(--fsds-semantic-overlay-scrim-strong, rgba(0,0,0,0.64));
      --_fsds-command-color-background: var(--fsds-semantic-color-background-primary, #ffffff);
      --_fsds-command-color-border: var(--fsds-semantic-surface-border-subtle, #d0d0d0);
      --_fsds-command-color-border-light: var(--fsds-semantic-color-border-subtle, #d0d0d0);
      --_fsds-command-color-text: var(--fsds-semantic-color-foreground-primary, #141414);
      --_fsds-command-color-text-muted: var(--fsds-semantic-color-foreground-tertiary, #727272);
      --_fsds-command-border-width: var(--fsds-semantic-shape-control-border-default-width, 1px);
      --_fsds-command-border-radius: var(--fsds-semantic-shape-control-radius-default, 6px);
      --_fsds-command-size-max-width: 640px;
      --_fsds-command-size-max-height: 400px;
      --_fsds-command-size-top-offset: 10vh;
      --_fsds-command-size-icon: var(--fsds-core-spacing-size-04, 8px);
      --_fsds-command-spacing-dialog-padding: var(--fsds-core-spacing-size-04, 8px);
      --_fsds-command-text-size: var(--fsds-semantic-typography-body-02, 16px);
      --_fsds-command-text-size-small: var(--fsds-semantic-typography-body-04, 12px);
      --_fsds-command-shadow: var(--fsds-semantic-elevation-surface-floating, 0px 2px 4px #0000000f, 0px 4px 8px #0000001a);
      --_fsds-command-opacity-disabled: var(--fsds-semantic-interaction-disabled-opacity, 0.5);
      --_fsds-command-color-background-hover: var(--fsds-semantic-interaction-background-hover, #f7f7f7);
    }

    @layer components.defaults {
    .command {
      padding-block-start: var(--fsds-box-model-padding-block-start, 0);
      padding-block-end: var(--fsds-box-model-padding-block-end, 0);
      padding-inline-start: var(--fsds-box-model-padding-inline-start, 0);
      padding-inline-end: var(--fsds-box-model-padding-inline-end, 0);
      gap: var(--fsds-box-model-gap, var(--fsds-semantic-structure-size-gap, 16px));
      width: var(--fsds-box-model-width, auto);
      min-width: var(--fsds-box-model-min-width, 0);
      max-width: var(--fsds-box-model-max-width, none);
      height: var(--fsds-box-model-height, auto);
      min-height: var(--fsds-box-model-min-height, 0);
      max-height: var(--fsds-box-model-max-height, none);
      position: fixed;
      inset: 0;
      z-index: 1000;
      display: flex;
      align-items: flex-start;
      justify-content: center;
      padding-top: var(--fsds-command-size-top-offset, var(--_fsds-command-size-top-offset, 10vh));
      pointer-events: none;

      &[aria-disabled="true"] {
        opacity: var(--fsds-command-design-disabled-appearance-opacity, var(--fsds-command-opacity-disabled, var(--_fsds-command-opacity-disabled, 0.5)));
      }
    }

    .command__overlay {
      position: absolute;
      inset: 0;
      background-color: var(--fsds-command-design-overlay-background-fill, var(--fsds-command-color-overlay, var(--_fsds-command-color-overlay, rgba(0,0,0,0.64))));
      pointer-events: auto;
    }

    .command__dialog {
      position: relative;
      display: flex;
      flex-direction: column;
      width: 100%;
      max-width: var(--fsds-command-design-dialog-sizing-max-width, var(--fsds-command-size-max-width, var(--_fsds-command-size-max-width, 640px)));
      max-height: var(--fsds-command-design-dialog-sizing-max-height, var(--fsds-command-size-max-height, var(--_fsds-command-size-max-height, 400px)));
      background-color: var(--fsds-command-design-dialog-background-fill, var(--fsds-command-color-background, var(--_fsds-command-color-background, #ffffff)));
      color: var(--fsds-command-design-dialog-foreground-color, var(--fsds-command-color-text, var(--_fsds-command-color-text, #141414)));
      border-color: var(--fsds-command-design-dialog-border-color, var(--fsds-command-color-border, var(--_fsds-command-color-border, #d0d0d0)));
      border-style: var(--fsds-command-design-dialog-border-style, solid);
      border-width: var(--fsds-command-design-dialog-border-width, var(--fsds-command-border-width, var(--_fsds-command-border-width, 1px)));
      border-radius: var(--fsds-command-design-dialog-shape-radius, var(--fsds-command-border-radius, var(--_fsds-command-border-radius, 6px)));
      box-shadow: var(--fsds-command-design-dialog-elevation-shadow, var(--fsds-command-shadow, var(--_fsds-command-shadow, 0px 2px 4px #0000000f, 0px 4px 8px #0000001a)));
      overflow: hidden;
      pointer-events: auto;
      box-sizing: border-box;
    }

    .command__inputWrapper {
      display: flex;
      align-items: center;
      gap: var(--fsds-command-design-input-wrapper-spacing-gap, 8px);
      padding: var(--fsds-command-design-input-wrapper-spacing-padding, var(--fsds-command-spacing-dialog-padding, var(--_fsds-command-spacing-dialog-padding, 8px)));
      border-bottom-color: var(--fsds-command-design-input-wrapper-border-bottom-color, var(--fsds-command-color-border-light, var(--_fsds-command-color-border-light, #d0d0d0)));
      border-bottom-style: var(--fsds-command-design-input-wrapper-border-bottom-style, solid);
      border-bottom-width: var(--fsds-command-design-input-wrapper-border-bottom-width, 1px);
    }

    .command__searchIcon {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      width: var(--fsds-command-design-search-icon-sizing-width, var(--fsds-command-size-icon, var(--_fsds-command-size-icon, 8px)));
      height: var(--fsds-command-design-search-icon-sizing-height, var(--fsds-command-size-icon, var(--_fsds-command-size-icon, 8px)));
      color: var(--fsds-command-design-search-icon-foreground-color, var(--fsds-command-color-text-muted, var(--_fsds-command-color-text-muted, #727272)));
    }

    .command__input {
      flex: 1 1 auto;
      background: transparent;
      border: 0;
      outline: none;
      padding: var(--fsds-command-design-input-spacing-padding, 0);
      color: var(--fsds-command-design-input-foreground-color, var(--fsds-command-color-text, var(--_fsds-command-color-text, #141414)));
      font-size: var(--fsds-command-design-input-typography-size, var(--fsds-command-text-size, var(--_fsds-command-text-size, 16px)));
      font-family: var(--fsds-command-design-input-typography-family, inherit);
    }

    .command__list {
      flex: 1 1 auto;
      overflow-y: auto;
      padding: var(--fsds-command-design-list-spacing-padding, 4px 0);
      margin: 0;
      list-style: none;
    }

    .command__empty {
      display: block;
      padding: var(--fsds-command-design-empty-spacing-padding, var(--fsds-command-spacing-dialog-padding, var(--_fsds-command-spacing-dialog-padding, 8px)));
      text-align: var(--fsds-command-design-empty-typography-alignment, center);
      color: var(--fsds-command-design-empty-foreground-color, var(--fsds-command-color-text-muted, var(--_fsds-command-color-text-muted, #727272)));
      font-size: var(--fsds-command-design-empty-typography-size, var(--fsds-command-text-size-small, var(--_fsds-command-text-size-small, 12px)));
    }

    .command__group {
      display: block;
    }

    .command__groupHeading {
      display: block;
      padding: var(--fsds-command-design-group-heading-spacing-padding, 8px 12px 4px);
      color: var(--fsds-command-design-group-heading-foreground-color, var(--fsds-command-color-text-muted, var(--_fsds-command-color-text-muted, #727272)));
      font-size: var(--fsds-command-design-group-heading-typography-size, var(--fsds-command-text-size-small, var(--_fsds-command-text-size-small, 12px)));
      font-weight: var(--fsds-command-design-group-heading-typography-weight, 600);
      text-transform: uppercase;
      letter-spacing: var(--fsds-command-design-group-heading-typography-tracking, 0.04em);
    }

    .command__groupItems {
      display: flex;
      flex-direction: column;
    }

    .command__item {
      display: flex;
      align-items: center;
      gap: var(--fsds-command-design-item-spacing-gap, 8px);
      padding: var(--fsds-command-design-item-spacing-padding, 8px 12px);
      color: var(--fsds-command-design-item-foreground-color, var(--fsds-command-color-text, var(--_fsds-command-color-text, #141414)));
      cursor: pointer;
      border-radius: var(--fsds-command-design-item-shape-radius, var(--fsds-command-border-radius, var(--_fsds-command-border-radius, 6px)));
    }

    .command__item:hover:not([aria-disabled="true"]) {
      background-color: var(--fsds-command-design-condition-a27a1da9c734-background-fill, var(--fsds-command-color-background-hover, var(--_fsds-command-color-background-hover, #f7f7f7)));
    }

    .command__item[aria-selected="true"] {
      background-color: var(--fsds-command-design-condition-7f281ded35b0-background-fill, var(--fsds-command-color-background-hover, var(--_fsds-command-color-background-hover, #f7f7f7)));
      color: var(--fsds-command-design-condition-7f281ded35b0-foreground-color, var(--fsds-command-color-text, var(--_fsds-command-color-text, #141414)));
    }

    .command__itemIcon {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      width: var(--fsds-command-design-item-icon-sizing-width, var(--fsds-command-size-icon, var(--_fsds-command-size-icon, 8px)));
      height: var(--fsds-command-design-item-icon-sizing-height, var(--fsds-command-size-icon, var(--_fsds-command-size-icon, 8px)));
      color: var(--fsds-command-design-item-icon-foreground-color, var(--fsds-command-color-text-muted, var(--_fsds-command-color-text-muted, #727272)));
    }

    .command__itemContent {
      flex: 1 1 auto;
      display: flex;
      flex-direction: column;
      min-width: 0;
    }

    .command__itemLabel {
      display: block;
      color: var(--fsds-command-design-item-label-foreground-color, var(--fsds-command-color-text, var(--_fsds-command-color-text, #141414)));
      font-size: var(--fsds-command-design-item-label-typography-size, var(--fsds-command-text-size, var(--_fsds-command-text-size, 16px)));
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .command__itemDescription {
      display: block;
      color: var(--fsds-command-design-item-description-foreground-color, var(--fsds-command-color-text-muted, var(--_fsds-command-color-text-muted, #727272)));
      font-size: var(--fsds-command-design-item-description-typography-size, var(--fsds-command-text-size-small, var(--_fsds-command-text-size-small, 12px)));
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .command__separator {
      display: block;
      height: 1px;
      margin: 4px 8px;
      background-color: var(--fsds-command-design-separator-background-fill, var(--fsds-command-color-border-light, var(--_fsds-command-color-border-light, #d0d0d0)));
    }
    }
  `;

  override render() {
    return html`<fsds-stack class="command__groupHeading"><slot></slot></fsds-stack>`;
  }
}

customElements.define('fsds-command-group-heading', CommandGroupHeadingElement);

export class CommandGroupItemsElement extends LitElement {
  static override styles = css`
    :host { display: contents; }
    /* @generated by ds-codegen from the box-model primitive */
    @layer components {
      @layer primitive, defaults, box, axes, sides;
      :where([data-fsds-component]), :host([data-fsds-component]) {
        --fsds-box-model-padding: initial;
        --fsds-box-model-padding-block: initial;
        --fsds-box-model-padding-block-start: initial;
        --fsds-box-model-padding-block-end: initial;
        --fsds-box-model-padding-inline: initial;
        --fsds-box-model-padding-inline-start: initial;
        --fsds-box-model-padding-inline-end: initial;
        --fsds-box-model-gap: initial;
        --fsds-box-model-width: initial;
        --fsds-box-model-min-width: initial;
        --fsds-box-model-max-width: initial;
        --fsds-box-model-height: initial;
        --fsds-box-model-min-height: initial;
        --fsds-box-model-max-height: initial;
      }
      @layer box {
        :where([data-fsds-box]) {
          padding: var(--fsds-box-model-padding, revert-layer);
          gap: var(--fsds-box-model-gap, revert-layer);
          width: var(--fsds-box-model-width, revert-layer);
          min-width: var(--fsds-box-model-min-width, revert-layer);
          max-width: var(--fsds-box-model-max-width, revert-layer);
          height: var(--fsds-box-model-height, revert-layer);
          min-height: var(--fsds-box-model-min-height, revert-layer);
          max-height: var(--fsds-box-model-max-height, revert-layer);
        }
      }
      @layer axes {
        :where([data-fsds-box]) {
          padding-block: var(--fsds-box-model-padding-block, revert-layer);
          padding-inline: var(--fsds-box-model-padding-inline, revert-layer);
        }
      }
      @layer sides {
        :where([data-fsds-box]) {
          padding-block-start: var(--fsds-box-model-padding-block-start, revert-layer);
          padding-block-end: var(--fsds-box-model-padding-block-end, revert-layer);
          padding-inline-start: var(--fsds-box-model-padding-inline-start, revert-layer);
          padding-inline-end: var(--fsds-box-model-padding-inline-end, revert-layer);
        }
      }
    }


    .command {
      --_fsds-command-color-overlay: var(--fsds-semantic-overlay-scrim-strong, rgba(0,0,0,0.64));
      --_fsds-command-color-background: var(--fsds-semantic-color-background-primary, #ffffff);
      --_fsds-command-color-border: var(--fsds-semantic-surface-border-subtle, #d0d0d0);
      --_fsds-command-color-border-light: var(--fsds-semantic-color-border-subtle, #d0d0d0);
      --_fsds-command-color-text: var(--fsds-semantic-color-foreground-primary, #141414);
      --_fsds-command-color-text-muted: var(--fsds-semantic-color-foreground-tertiary, #727272);
      --_fsds-command-border-width: var(--fsds-semantic-shape-control-border-default-width, 1px);
      --_fsds-command-border-radius: var(--fsds-semantic-shape-control-radius-default, 6px);
      --_fsds-command-size-max-width: 640px;
      --_fsds-command-size-max-height: 400px;
      --_fsds-command-size-top-offset: 10vh;
      --_fsds-command-size-icon: var(--fsds-core-spacing-size-04, 8px);
      --_fsds-command-spacing-dialog-padding: var(--fsds-core-spacing-size-04, 8px);
      --_fsds-command-text-size: var(--fsds-semantic-typography-body-02, 16px);
      --_fsds-command-text-size-small: var(--fsds-semantic-typography-body-04, 12px);
      --_fsds-command-shadow: var(--fsds-semantic-elevation-surface-floating, 0px 2px 4px #0000000f, 0px 4px 8px #0000001a);
      --_fsds-command-opacity-disabled: var(--fsds-semantic-interaction-disabled-opacity, 0.5);
      --_fsds-command-color-background-hover: var(--fsds-semantic-interaction-background-hover, #f7f7f7);
    }

    @layer components.defaults {
    .command {
      padding-block-start: var(--fsds-box-model-padding-block-start, 0);
      padding-block-end: var(--fsds-box-model-padding-block-end, 0);
      padding-inline-start: var(--fsds-box-model-padding-inline-start, 0);
      padding-inline-end: var(--fsds-box-model-padding-inline-end, 0);
      gap: var(--fsds-box-model-gap, var(--fsds-semantic-structure-size-gap, 16px));
      width: var(--fsds-box-model-width, auto);
      min-width: var(--fsds-box-model-min-width, 0);
      max-width: var(--fsds-box-model-max-width, none);
      height: var(--fsds-box-model-height, auto);
      min-height: var(--fsds-box-model-min-height, 0);
      max-height: var(--fsds-box-model-max-height, none);
      position: fixed;
      inset: 0;
      z-index: 1000;
      display: flex;
      align-items: flex-start;
      justify-content: center;
      padding-top: var(--fsds-command-size-top-offset, var(--_fsds-command-size-top-offset, 10vh));
      pointer-events: none;

      &[aria-disabled="true"] {
        opacity: var(--fsds-command-design-disabled-appearance-opacity, var(--fsds-command-opacity-disabled, var(--_fsds-command-opacity-disabled, 0.5)));
      }
    }

    .command__overlay {
      position: absolute;
      inset: 0;
      background-color: var(--fsds-command-design-overlay-background-fill, var(--fsds-command-color-overlay, var(--_fsds-command-color-overlay, rgba(0,0,0,0.64))));
      pointer-events: auto;
    }

    .command__dialog {
      position: relative;
      display: flex;
      flex-direction: column;
      width: 100%;
      max-width: var(--fsds-command-design-dialog-sizing-max-width, var(--fsds-command-size-max-width, var(--_fsds-command-size-max-width, 640px)));
      max-height: var(--fsds-command-design-dialog-sizing-max-height, var(--fsds-command-size-max-height, var(--_fsds-command-size-max-height, 400px)));
      background-color: var(--fsds-command-design-dialog-background-fill, var(--fsds-command-color-background, var(--_fsds-command-color-background, #ffffff)));
      color: var(--fsds-command-design-dialog-foreground-color, var(--fsds-command-color-text, var(--_fsds-command-color-text, #141414)));
      border-color: var(--fsds-command-design-dialog-border-color, var(--fsds-command-color-border, var(--_fsds-command-color-border, #d0d0d0)));
      border-style: var(--fsds-command-design-dialog-border-style, solid);
      border-width: var(--fsds-command-design-dialog-border-width, var(--fsds-command-border-width, var(--_fsds-command-border-width, 1px)));
      border-radius: var(--fsds-command-design-dialog-shape-radius, var(--fsds-command-border-radius, var(--_fsds-command-border-radius, 6px)));
      box-shadow: var(--fsds-command-design-dialog-elevation-shadow, var(--fsds-command-shadow, var(--_fsds-command-shadow, 0px 2px 4px #0000000f, 0px 4px 8px #0000001a)));
      overflow: hidden;
      pointer-events: auto;
      box-sizing: border-box;
    }

    .command__inputWrapper {
      display: flex;
      align-items: center;
      gap: var(--fsds-command-design-input-wrapper-spacing-gap, 8px);
      padding: var(--fsds-command-design-input-wrapper-spacing-padding, var(--fsds-command-spacing-dialog-padding, var(--_fsds-command-spacing-dialog-padding, 8px)));
      border-bottom-color: var(--fsds-command-design-input-wrapper-border-bottom-color, var(--fsds-command-color-border-light, var(--_fsds-command-color-border-light, #d0d0d0)));
      border-bottom-style: var(--fsds-command-design-input-wrapper-border-bottom-style, solid);
      border-bottom-width: var(--fsds-command-design-input-wrapper-border-bottom-width, 1px);
    }

    .command__searchIcon {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      width: var(--fsds-command-design-search-icon-sizing-width, var(--fsds-command-size-icon, var(--_fsds-command-size-icon, 8px)));
      height: var(--fsds-command-design-search-icon-sizing-height, var(--fsds-command-size-icon, var(--_fsds-command-size-icon, 8px)));
      color: var(--fsds-command-design-search-icon-foreground-color, var(--fsds-command-color-text-muted, var(--_fsds-command-color-text-muted, #727272)));
    }

    .command__input {
      flex: 1 1 auto;
      background: transparent;
      border: 0;
      outline: none;
      padding: var(--fsds-command-design-input-spacing-padding, 0);
      color: var(--fsds-command-design-input-foreground-color, var(--fsds-command-color-text, var(--_fsds-command-color-text, #141414)));
      font-size: var(--fsds-command-design-input-typography-size, var(--fsds-command-text-size, var(--_fsds-command-text-size, 16px)));
      font-family: var(--fsds-command-design-input-typography-family, inherit);
    }

    .command__list {
      flex: 1 1 auto;
      overflow-y: auto;
      padding: var(--fsds-command-design-list-spacing-padding, 4px 0);
      margin: 0;
      list-style: none;
    }

    .command__empty {
      display: block;
      padding: var(--fsds-command-design-empty-spacing-padding, var(--fsds-command-spacing-dialog-padding, var(--_fsds-command-spacing-dialog-padding, 8px)));
      text-align: var(--fsds-command-design-empty-typography-alignment, center);
      color: var(--fsds-command-design-empty-foreground-color, var(--fsds-command-color-text-muted, var(--_fsds-command-color-text-muted, #727272)));
      font-size: var(--fsds-command-design-empty-typography-size, var(--fsds-command-text-size-small, var(--_fsds-command-text-size-small, 12px)));
    }

    .command__group {
      display: block;
    }

    .command__groupHeading {
      display: block;
      padding: var(--fsds-command-design-group-heading-spacing-padding, 8px 12px 4px);
      color: var(--fsds-command-design-group-heading-foreground-color, var(--fsds-command-color-text-muted, var(--_fsds-command-color-text-muted, #727272)));
      font-size: var(--fsds-command-design-group-heading-typography-size, var(--fsds-command-text-size-small, var(--_fsds-command-text-size-small, 12px)));
      font-weight: var(--fsds-command-design-group-heading-typography-weight, 600);
      text-transform: uppercase;
      letter-spacing: var(--fsds-command-design-group-heading-typography-tracking, 0.04em);
    }

    .command__groupItems {
      display: flex;
      flex-direction: column;
    }

    .command__item {
      display: flex;
      align-items: center;
      gap: var(--fsds-command-design-item-spacing-gap, 8px);
      padding: var(--fsds-command-design-item-spacing-padding, 8px 12px);
      color: var(--fsds-command-design-item-foreground-color, var(--fsds-command-color-text, var(--_fsds-command-color-text, #141414)));
      cursor: pointer;
      border-radius: var(--fsds-command-design-item-shape-radius, var(--fsds-command-border-radius, var(--_fsds-command-border-radius, 6px)));
    }

    .command__item:hover:not([aria-disabled="true"]) {
      background-color: var(--fsds-command-design-condition-a27a1da9c734-background-fill, var(--fsds-command-color-background-hover, var(--_fsds-command-color-background-hover, #f7f7f7)));
    }

    .command__item[aria-selected="true"] {
      background-color: var(--fsds-command-design-condition-7f281ded35b0-background-fill, var(--fsds-command-color-background-hover, var(--_fsds-command-color-background-hover, #f7f7f7)));
      color: var(--fsds-command-design-condition-7f281ded35b0-foreground-color, var(--fsds-command-color-text, var(--_fsds-command-color-text, #141414)));
    }

    .command__itemIcon {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      width: var(--fsds-command-design-item-icon-sizing-width, var(--fsds-command-size-icon, var(--_fsds-command-size-icon, 8px)));
      height: var(--fsds-command-design-item-icon-sizing-height, var(--fsds-command-size-icon, var(--_fsds-command-size-icon, 8px)));
      color: var(--fsds-command-design-item-icon-foreground-color, var(--fsds-command-color-text-muted, var(--_fsds-command-color-text-muted, #727272)));
    }

    .command__itemContent {
      flex: 1 1 auto;
      display: flex;
      flex-direction: column;
      min-width: 0;
    }

    .command__itemLabel {
      display: block;
      color: var(--fsds-command-design-item-label-foreground-color, var(--fsds-command-color-text, var(--_fsds-command-color-text, #141414)));
      font-size: var(--fsds-command-design-item-label-typography-size, var(--fsds-command-text-size, var(--_fsds-command-text-size, 16px)));
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .command__itemDescription {
      display: block;
      color: var(--fsds-command-design-item-description-foreground-color, var(--fsds-command-color-text-muted, var(--_fsds-command-color-text-muted, #727272)));
      font-size: var(--fsds-command-design-item-description-typography-size, var(--fsds-command-text-size-small, var(--_fsds-command-text-size-small, 12px)));
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .command__separator {
      display: block;
      height: 1px;
      margin: 4px 8px;
      background-color: var(--fsds-command-design-separator-background-fill, var(--fsds-command-color-border-light, var(--_fsds-command-color-border-light, #d0d0d0)));
    }
    }
  `;

  override render() {
    return html`<fsds-stack class="command__groupItems"><slot></slot></fsds-stack>`;
  }
}

customElements.define('fsds-command-group-items', CommandGroupItemsElement);

export class CommandItemElement extends LitElement {
  static override styles = css`
    :host { display: contents; }
    /* @generated by ds-codegen from the box-model primitive */
    @layer components {
      @layer primitive, defaults, box, axes, sides;
      :where([data-fsds-component]), :host([data-fsds-component]) {
        --fsds-box-model-padding: initial;
        --fsds-box-model-padding-block: initial;
        --fsds-box-model-padding-block-start: initial;
        --fsds-box-model-padding-block-end: initial;
        --fsds-box-model-padding-inline: initial;
        --fsds-box-model-padding-inline-start: initial;
        --fsds-box-model-padding-inline-end: initial;
        --fsds-box-model-gap: initial;
        --fsds-box-model-width: initial;
        --fsds-box-model-min-width: initial;
        --fsds-box-model-max-width: initial;
        --fsds-box-model-height: initial;
        --fsds-box-model-min-height: initial;
        --fsds-box-model-max-height: initial;
      }
      @layer box {
        :where([data-fsds-box]) {
          padding: var(--fsds-box-model-padding, revert-layer);
          gap: var(--fsds-box-model-gap, revert-layer);
          width: var(--fsds-box-model-width, revert-layer);
          min-width: var(--fsds-box-model-min-width, revert-layer);
          max-width: var(--fsds-box-model-max-width, revert-layer);
          height: var(--fsds-box-model-height, revert-layer);
          min-height: var(--fsds-box-model-min-height, revert-layer);
          max-height: var(--fsds-box-model-max-height, revert-layer);
        }
      }
      @layer axes {
        :where([data-fsds-box]) {
          padding-block: var(--fsds-box-model-padding-block, revert-layer);
          padding-inline: var(--fsds-box-model-padding-inline, revert-layer);
        }
      }
      @layer sides {
        :where([data-fsds-box]) {
          padding-block-start: var(--fsds-box-model-padding-block-start, revert-layer);
          padding-block-end: var(--fsds-box-model-padding-block-end, revert-layer);
          padding-inline-start: var(--fsds-box-model-padding-inline-start, revert-layer);
          padding-inline-end: var(--fsds-box-model-padding-inline-end, revert-layer);
        }
      }
    }


    .command {
      --_fsds-command-color-overlay: var(--fsds-semantic-overlay-scrim-strong, rgba(0,0,0,0.64));
      --_fsds-command-color-background: var(--fsds-semantic-color-background-primary, #ffffff);
      --_fsds-command-color-border: var(--fsds-semantic-surface-border-subtle, #d0d0d0);
      --_fsds-command-color-border-light: var(--fsds-semantic-color-border-subtle, #d0d0d0);
      --_fsds-command-color-text: var(--fsds-semantic-color-foreground-primary, #141414);
      --_fsds-command-color-text-muted: var(--fsds-semantic-color-foreground-tertiary, #727272);
      --_fsds-command-border-width: var(--fsds-semantic-shape-control-border-default-width, 1px);
      --_fsds-command-border-radius: var(--fsds-semantic-shape-control-radius-default, 6px);
      --_fsds-command-size-max-width: 640px;
      --_fsds-command-size-max-height: 400px;
      --_fsds-command-size-top-offset: 10vh;
      --_fsds-command-size-icon: var(--fsds-core-spacing-size-04, 8px);
      --_fsds-command-spacing-dialog-padding: var(--fsds-core-spacing-size-04, 8px);
      --_fsds-command-text-size: var(--fsds-semantic-typography-body-02, 16px);
      --_fsds-command-text-size-small: var(--fsds-semantic-typography-body-04, 12px);
      --_fsds-command-shadow: var(--fsds-semantic-elevation-surface-floating, 0px 2px 4px #0000000f, 0px 4px 8px #0000001a);
      --_fsds-command-opacity-disabled: var(--fsds-semantic-interaction-disabled-opacity, 0.5);
      --_fsds-command-color-background-hover: var(--fsds-semantic-interaction-background-hover, #f7f7f7);
    }

    @layer components.defaults {
    .command {
      padding-block-start: var(--fsds-box-model-padding-block-start, 0);
      padding-block-end: var(--fsds-box-model-padding-block-end, 0);
      padding-inline-start: var(--fsds-box-model-padding-inline-start, 0);
      padding-inline-end: var(--fsds-box-model-padding-inline-end, 0);
      gap: var(--fsds-box-model-gap, var(--fsds-semantic-structure-size-gap, 16px));
      width: var(--fsds-box-model-width, auto);
      min-width: var(--fsds-box-model-min-width, 0);
      max-width: var(--fsds-box-model-max-width, none);
      height: var(--fsds-box-model-height, auto);
      min-height: var(--fsds-box-model-min-height, 0);
      max-height: var(--fsds-box-model-max-height, none);
      position: fixed;
      inset: 0;
      z-index: 1000;
      display: flex;
      align-items: flex-start;
      justify-content: center;
      padding-top: var(--fsds-command-size-top-offset, var(--_fsds-command-size-top-offset, 10vh));
      pointer-events: none;

      &[aria-disabled="true"] {
        opacity: var(--fsds-command-design-disabled-appearance-opacity, var(--fsds-command-opacity-disabled, var(--_fsds-command-opacity-disabled, 0.5)));
      }
    }

    .command__overlay {
      position: absolute;
      inset: 0;
      background-color: var(--fsds-command-design-overlay-background-fill, var(--fsds-command-color-overlay, var(--_fsds-command-color-overlay, rgba(0,0,0,0.64))));
      pointer-events: auto;
    }

    .command__dialog {
      position: relative;
      display: flex;
      flex-direction: column;
      width: 100%;
      max-width: var(--fsds-command-design-dialog-sizing-max-width, var(--fsds-command-size-max-width, var(--_fsds-command-size-max-width, 640px)));
      max-height: var(--fsds-command-design-dialog-sizing-max-height, var(--fsds-command-size-max-height, var(--_fsds-command-size-max-height, 400px)));
      background-color: var(--fsds-command-design-dialog-background-fill, var(--fsds-command-color-background, var(--_fsds-command-color-background, #ffffff)));
      color: var(--fsds-command-design-dialog-foreground-color, var(--fsds-command-color-text, var(--_fsds-command-color-text, #141414)));
      border-color: var(--fsds-command-design-dialog-border-color, var(--fsds-command-color-border, var(--_fsds-command-color-border, #d0d0d0)));
      border-style: var(--fsds-command-design-dialog-border-style, solid);
      border-width: var(--fsds-command-design-dialog-border-width, var(--fsds-command-border-width, var(--_fsds-command-border-width, 1px)));
      border-radius: var(--fsds-command-design-dialog-shape-radius, var(--fsds-command-border-radius, var(--_fsds-command-border-radius, 6px)));
      box-shadow: var(--fsds-command-design-dialog-elevation-shadow, var(--fsds-command-shadow, var(--_fsds-command-shadow, 0px 2px 4px #0000000f, 0px 4px 8px #0000001a)));
      overflow: hidden;
      pointer-events: auto;
      box-sizing: border-box;
    }

    .command__inputWrapper {
      display: flex;
      align-items: center;
      gap: var(--fsds-command-design-input-wrapper-spacing-gap, 8px);
      padding: var(--fsds-command-design-input-wrapper-spacing-padding, var(--fsds-command-spacing-dialog-padding, var(--_fsds-command-spacing-dialog-padding, 8px)));
      border-bottom-color: var(--fsds-command-design-input-wrapper-border-bottom-color, var(--fsds-command-color-border-light, var(--_fsds-command-color-border-light, #d0d0d0)));
      border-bottom-style: var(--fsds-command-design-input-wrapper-border-bottom-style, solid);
      border-bottom-width: var(--fsds-command-design-input-wrapper-border-bottom-width, 1px);
    }

    .command__searchIcon {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      width: var(--fsds-command-design-search-icon-sizing-width, var(--fsds-command-size-icon, var(--_fsds-command-size-icon, 8px)));
      height: var(--fsds-command-design-search-icon-sizing-height, var(--fsds-command-size-icon, var(--_fsds-command-size-icon, 8px)));
      color: var(--fsds-command-design-search-icon-foreground-color, var(--fsds-command-color-text-muted, var(--_fsds-command-color-text-muted, #727272)));
    }

    .command__input {
      flex: 1 1 auto;
      background: transparent;
      border: 0;
      outline: none;
      padding: var(--fsds-command-design-input-spacing-padding, 0);
      color: var(--fsds-command-design-input-foreground-color, var(--fsds-command-color-text, var(--_fsds-command-color-text, #141414)));
      font-size: var(--fsds-command-design-input-typography-size, var(--fsds-command-text-size, var(--_fsds-command-text-size, 16px)));
      font-family: var(--fsds-command-design-input-typography-family, inherit);
    }

    .command__list {
      flex: 1 1 auto;
      overflow-y: auto;
      padding: var(--fsds-command-design-list-spacing-padding, 4px 0);
      margin: 0;
      list-style: none;
    }

    .command__empty {
      display: block;
      padding: var(--fsds-command-design-empty-spacing-padding, var(--fsds-command-spacing-dialog-padding, var(--_fsds-command-spacing-dialog-padding, 8px)));
      text-align: var(--fsds-command-design-empty-typography-alignment, center);
      color: var(--fsds-command-design-empty-foreground-color, var(--fsds-command-color-text-muted, var(--_fsds-command-color-text-muted, #727272)));
      font-size: var(--fsds-command-design-empty-typography-size, var(--fsds-command-text-size-small, var(--_fsds-command-text-size-small, 12px)));
    }

    .command__group {
      display: block;
    }

    .command__groupHeading {
      display: block;
      padding: var(--fsds-command-design-group-heading-spacing-padding, 8px 12px 4px);
      color: var(--fsds-command-design-group-heading-foreground-color, var(--fsds-command-color-text-muted, var(--_fsds-command-color-text-muted, #727272)));
      font-size: var(--fsds-command-design-group-heading-typography-size, var(--fsds-command-text-size-small, var(--_fsds-command-text-size-small, 12px)));
      font-weight: var(--fsds-command-design-group-heading-typography-weight, 600);
      text-transform: uppercase;
      letter-spacing: var(--fsds-command-design-group-heading-typography-tracking, 0.04em);
    }

    .command__groupItems {
      display: flex;
      flex-direction: column;
    }

    .command__item {
      display: flex;
      align-items: center;
      gap: var(--fsds-command-design-item-spacing-gap, 8px);
      padding: var(--fsds-command-design-item-spacing-padding, 8px 12px);
      color: var(--fsds-command-design-item-foreground-color, var(--fsds-command-color-text, var(--_fsds-command-color-text, #141414)));
      cursor: pointer;
      border-radius: var(--fsds-command-design-item-shape-radius, var(--fsds-command-border-radius, var(--_fsds-command-border-radius, 6px)));
    }

    .command__item:hover:not([aria-disabled="true"]) {
      background-color: var(--fsds-command-design-condition-a27a1da9c734-background-fill, var(--fsds-command-color-background-hover, var(--_fsds-command-color-background-hover, #f7f7f7)));
    }

    .command__item[aria-selected="true"] {
      background-color: var(--fsds-command-design-condition-7f281ded35b0-background-fill, var(--fsds-command-color-background-hover, var(--_fsds-command-color-background-hover, #f7f7f7)));
      color: var(--fsds-command-design-condition-7f281ded35b0-foreground-color, var(--fsds-command-color-text, var(--_fsds-command-color-text, #141414)));
    }

    .command__itemIcon {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      width: var(--fsds-command-design-item-icon-sizing-width, var(--fsds-command-size-icon, var(--_fsds-command-size-icon, 8px)));
      height: var(--fsds-command-design-item-icon-sizing-height, var(--fsds-command-size-icon, var(--_fsds-command-size-icon, 8px)));
      color: var(--fsds-command-design-item-icon-foreground-color, var(--fsds-command-color-text-muted, var(--_fsds-command-color-text-muted, #727272)));
    }

    .command__itemContent {
      flex: 1 1 auto;
      display: flex;
      flex-direction: column;
      min-width: 0;
    }

    .command__itemLabel {
      display: block;
      color: var(--fsds-command-design-item-label-foreground-color, var(--fsds-command-color-text, var(--_fsds-command-color-text, #141414)));
      font-size: var(--fsds-command-design-item-label-typography-size, var(--fsds-command-text-size, var(--_fsds-command-text-size, 16px)));
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .command__itemDescription {
      display: block;
      color: var(--fsds-command-design-item-description-foreground-color, var(--fsds-command-color-text-muted, var(--_fsds-command-color-text-muted, #727272)));
      font-size: var(--fsds-command-design-item-description-typography-size, var(--fsds-command-text-size-small, var(--_fsds-command-text-size-small, 12px)));
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .command__separator {
      display: block;
      height: 1px;
      margin: 4px 8px;
      background-color: var(--fsds-command-design-separator-background-fill, var(--fsds-command-color-border-light, var(--_fsds-command-color-border-light, #d0d0d0)));
    }
    }
  `;

  override connectedCallback(): void {
    super.connectedCallback();
    this.setAttribute("role", "option");
    this.classList.add("command__item");
  }

  override render() {
    return html`<fsds-stack as="li" class="command__item"><slot></slot></fsds-stack>`;
  }
}

customElements.define('fsds-command-item', CommandItemElement);

export class CommandItemIconElement extends LitElement {
  static override styles = css`
    :host { display: contents; }
    /* @generated by ds-codegen from the box-model primitive */
    @layer components {
      @layer primitive, defaults, box, axes, sides;
      :where([data-fsds-component]), :host([data-fsds-component]) {
        --fsds-box-model-padding: initial;
        --fsds-box-model-padding-block: initial;
        --fsds-box-model-padding-block-start: initial;
        --fsds-box-model-padding-block-end: initial;
        --fsds-box-model-padding-inline: initial;
        --fsds-box-model-padding-inline-start: initial;
        --fsds-box-model-padding-inline-end: initial;
        --fsds-box-model-gap: initial;
        --fsds-box-model-width: initial;
        --fsds-box-model-min-width: initial;
        --fsds-box-model-max-width: initial;
        --fsds-box-model-height: initial;
        --fsds-box-model-min-height: initial;
        --fsds-box-model-max-height: initial;
      }
      @layer box {
        :where([data-fsds-box]) {
          padding: var(--fsds-box-model-padding, revert-layer);
          gap: var(--fsds-box-model-gap, revert-layer);
          width: var(--fsds-box-model-width, revert-layer);
          min-width: var(--fsds-box-model-min-width, revert-layer);
          max-width: var(--fsds-box-model-max-width, revert-layer);
          height: var(--fsds-box-model-height, revert-layer);
          min-height: var(--fsds-box-model-min-height, revert-layer);
          max-height: var(--fsds-box-model-max-height, revert-layer);
        }
      }
      @layer axes {
        :where([data-fsds-box]) {
          padding-block: var(--fsds-box-model-padding-block, revert-layer);
          padding-inline: var(--fsds-box-model-padding-inline, revert-layer);
        }
      }
      @layer sides {
        :where([data-fsds-box]) {
          padding-block-start: var(--fsds-box-model-padding-block-start, revert-layer);
          padding-block-end: var(--fsds-box-model-padding-block-end, revert-layer);
          padding-inline-start: var(--fsds-box-model-padding-inline-start, revert-layer);
          padding-inline-end: var(--fsds-box-model-padding-inline-end, revert-layer);
        }
      }
    }


    .command {
      --_fsds-command-color-overlay: var(--fsds-semantic-overlay-scrim-strong, rgba(0,0,0,0.64));
      --_fsds-command-color-background: var(--fsds-semantic-color-background-primary, #ffffff);
      --_fsds-command-color-border: var(--fsds-semantic-surface-border-subtle, #d0d0d0);
      --_fsds-command-color-border-light: var(--fsds-semantic-color-border-subtle, #d0d0d0);
      --_fsds-command-color-text: var(--fsds-semantic-color-foreground-primary, #141414);
      --_fsds-command-color-text-muted: var(--fsds-semantic-color-foreground-tertiary, #727272);
      --_fsds-command-border-width: var(--fsds-semantic-shape-control-border-default-width, 1px);
      --_fsds-command-border-radius: var(--fsds-semantic-shape-control-radius-default, 6px);
      --_fsds-command-size-max-width: 640px;
      --_fsds-command-size-max-height: 400px;
      --_fsds-command-size-top-offset: 10vh;
      --_fsds-command-size-icon: var(--fsds-core-spacing-size-04, 8px);
      --_fsds-command-spacing-dialog-padding: var(--fsds-core-spacing-size-04, 8px);
      --_fsds-command-text-size: var(--fsds-semantic-typography-body-02, 16px);
      --_fsds-command-text-size-small: var(--fsds-semantic-typography-body-04, 12px);
      --_fsds-command-shadow: var(--fsds-semantic-elevation-surface-floating, 0px 2px 4px #0000000f, 0px 4px 8px #0000001a);
      --_fsds-command-opacity-disabled: var(--fsds-semantic-interaction-disabled-opacity, 0.5);
      --_fsds-command-color-background-hover: var(--fsds-semantic-interaction-background-hover, #f7f7f7);
    }

    @layer components.defaults {
    .command {
      padding-block-start: var(--fsds-box-model-padding-block-start, 0);
      padding-block-end: var(--fsds-box-model-padding-block-end, 0);
      padding-inline-start: var(--fsds-box-model-padding-inline-start, 0);
      padding-inline-end: var(--fsds-box-model-padding-inline-end, 0);
      gap: var(--fsds-box-model-gap, var(--fsds-semantic-structure-size-gap, 16px));
      width: var(--fsds-box-model-width, auto);
      min-width: var(--fsds-box-model-min-width, 0);
      max-width: var(--fsds-box-model-max-width, none);
      height: var(--fsds-box-model-height, auto);
      min-height: var(--fsds-box-model-min-height, 0);
      max-height: var(--fsds-box-model-max-height, none);
      position: fixed;
      inset: 0;
      z-index: 1000;
      display: flex;
      align-items: flex-start;
      justify-content: center;
      padding-top: var(--fsds-command-size-top-offset, var(--_fsds-command-size-top-offset, 10vh));
      pointer-events: none;

      &[aria-disabled="true"] {
        opacity: var(--fsds-command-design-disabled-appearance-opacity, var(--fsds-command-opacity-disabled, var(--_fsds-command-opacity-disabled, 0.5)));
      }
    }

    .command__overlay {
      position: absolute;
      inset: 0;
      background-color: var(--fsds-command-design-overlay-background-fill, var(--fsds-command-color-overlay, var(--_fsds-command-color-overlay, rgba(0,0,0,0.64))));
      pointer-events: auto;
    }

    .command__dialog {
      position: relative;
      display: flex;
      flex-direction: column;
      width: 100%;
      max-width: var(--fsds-command-design-dialog-sizing-max-width, var(--fsds-command-size-max-width, var(--_fsds-command-size-max-width, 640px)));
      max-height: var(--fsds-command-design-dialog-sizing-max-height, var(--fsds-command-size-max-height, var(--_fsds-command-size-max-height, 400px)));
      background-color: var(--fsds-command-design-dialog-background-fill, var(--fsds-command-color-background, var(--_fsds-command-color-background, #ffffff)));
      color: var(--fsds-command-design-dialog-foreground-color, var(--fsds-command-color-text, var(--_fsds-command-color-text, #141414)));
      border-color: var(--fsds-command-design-dialog-border-color, var(--fsds-command-color-border, var(--_fsds-command-color-border, #d0d0d0)));
      border-style: var(--fsds-command-design-dialog-border-style, solid);
      border-width: var(--fsds-command-design-dialog-border-width, var(--fsds-command-border-width, var(--_fsds-command-border-width, 1px)));
      border-radius: var(--fsds-command-design-dialog-shape-radius, var(--fsds-command-border-radius, var(--_fsds-command-border-radius, 6px)));
      box-shadow: var(--fsds-command-design-dialog-elevation-shadow, var(--fsds-command-shadow, var(--_fsds-command-shadow, 0px 2px 4px #0000000f, 0px 4px 8px #0000001a)));
      overflow: hidden;
      pointer-events: auto;
      box-sizing: border-box;
    }

    .command__inputWrapper {
      display: flex;
      align-items: center;
      gap: var(--fsds-command-design-input-wrapper-spacing-gap, 8px);
      padding: var(--fsds-command-design-input-wrapper-spacing-padding, var(--fsds-command-spacing-dialog-padding, var(--_fsds-command-spacing-dialog-padding, 8px)));
      border-bottom-color: var(--fsds-command-design-input-wrapper-border-bottom-color, var(--fsds-command-color-border-light, var(--_fsds-command-color-border-light, #d0d0d0)));
      border-bottom-style: var(--fsds-command-design-input-wrapper-border-bottom-style, solid);
      border-bottom-width: var(--fsds-command-design-input-wrapper-border-bottom-width, 1px);
    }

    .command__searchIcon {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      width: var(--fsds-command-design-search-icon-sizing-width, var(--fsds-command-size-icon, var(--_fsds-command-size-icon, 8px)));
      height: var(--fsds-command-design-search-icon-sizing-height, var(--fsds-command-size-icon, var(--_fsds-command-size-icon, 8px)));
      color: var(--fsds-command-design-search-icon-foreground-color, var(--fsds-command-color-text-muted, var(--_fsds-command-color-text-muted, #727272)));
    }

    .command__input {
      flex: 1 1 auto;
      background: transparent;
      border: 0;
      outline: none;
      padding: var(--fsds-command-design-input-spacing-padding, 0);
      color: var(--fsds-command-design-input-foreground-color, var(--fsds-command-color-text, var(--_fsds-command-color-text, #141414)));
      font-size: var(--fsds-command-design-input-typography-size, var(--fsds-command-text-size, var(--_fsds-command-text-size, 16px)));
      font-family: var(--fsds-command-design-input-typography-family, inherit);
    }

    .command__list {
      flex: 1 1 auto;
      overflow-y: auto;
      padding: var(--fsds-command-design-list-spacing-padding, 4px 0);
      margin: 0;
      list-style: none;
    }

    .command__empty {
      display: block;
      padding: var(--fsds-command-design-empty-spacing-padding, var(--fsds-command-spacing-dialog-padding, var(--_fsds-command-spacing-dialog-padding, 8px)));
      text-align: var(--fsds-command-design-empty-typography-alignment, center);
      color: var(--fsds-command-design-empty-foreground-color, var(--fsds-command-color-text-muted, var(--_fsds-command-color-text-muted, #727272)));
      font-size: var(--fsds-command-design-empty-typography-size, var(--fsds-command-text-size-small, var(--_fsds-command-text-size-small, 12px)));
    }

    .command__group {
      display: block;
    }

    .command__groupHeading {
      display: block;
      padding: var(--fsds-command-design-group-heading-spacing-padding, 8px 12px 4px);
      color: var(--fsds-command-design-group-heading-foreground-color, var(--fsds-command-color-text-muted, var(--_fsds-command-color-text-muted, #727272)));
      font-size: var(--fsds-command-design-group-heading-typography-size, var(--fsds-command-text-size-small, var(--_fsds-command-text-size-small, 12px)));
      font-weight: var(--fsds-command-design-group-heading-typography-weight, 600);
      text-transform: uppercase;
      letter-spacing: var(--fsds-command-design-group-heading-typography-tracking, 0.04em);
    }

    .command__groupItems {
      display: flex;
      flex-direction: column;
    }

    .command__item {
      display: flex;
      align-items: center;
      gap: var(--fsds-command-design-item-spacing-gap, 8px);
      padding: var(--fsds-command-design-item-spacing-padding, 8px 12px);
      color: var(--fsds-command-design-item-foreground-color, var(--fsds-command-color-text, var(--_fsds-command-color-text, #141414)));
      cursor: pointer;
      border-radius: var(--fsds-command-design-item-shape-radius, var(--fsds-command-border-radius, var(--_fsds-command-border-radius, 6px)));
    }

    .command__item:hover:not([aria-disabled="true"]) {
      background-color: var(--fsds-command-design-condition-a27a1da9c734-background-fill, var(--fsds-command-color-background-hover, var(--_fsds-command-color-background-hover, #f7f7f7)));
    }

    .command__item[aria-selected="true"] {
      background-color: var(--fsds-command-design-condition-7f281ded35b0-background-fill, var(--fsds-command-color-background-hover, var(--_fsds-command-color-background-hover, #f7f7f7)));
      color: var(--fsds-command-design-condition-7f281ded35b0-foreground-color, var(--fsds-command-color-text, var(--_fsds-command-color-text, #141414)));
    }

    .command__itemIcon {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      width: var(--fsds-command-design-item-icon-sizing-width, var(--fsds-command-size-icon, var(--_fsds-command-size-icon, 8px)));
      height: var(--fsds-command-design-item-icon-sizing-height, var(--fsds-command-size-icon, var(--_fsds-command-size-icon, 8px)));
      color: var(--fsds-command-design-item-icon-foreground-color, var(--fsds-command-color-text-muted, var(--_fsds-command-color-text-muted, #727272)));
    }

    .command__itemContent {
      flex: 1 1 auto;
      display: flex;
      flex-direction: column;
      min-width: 0;
    }

    .command__itemLabel {
      display: block;
      color: var(--fsds-command-design-item-label-foreground-color, var(--fsds-command-color-text, var(--_fsds-command-color-text, #141414)));
      font-size: var(--fsds-command-design-item-label-typography-size, var(--fsds-command-text-size, var(--_fsds-command-text-size, 16px)));
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .command__itemDescription {
      display: block;
      color: var(--fsds-command-design-item-description-foreground-color, var(--fsds-command-color-text-muted, var(--_fsds-command-color-text-muted, #727272)));
      font-size: var(--fsds-command-design-item-description-typography-size, var(--fsds-command-text-size-small, var(--_fsds-command-text-size-small, 12px)));
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .command__separator {
      display: block;
      height: 1px;
      margin: 4px 8px;
      background-color: var(--fsds-command-design-separator-background-fill, var(--fsds-command-color-border-light, var(--_fsds-command-color-border-light, #d0d0d0)));
    }
    }
  `;

  override render() {
    return html`<fsds-stack as="span" class="command__itemIcon"><slot></slot></fsds-stack>`;
  }
}

customElements.define('fsds-command-item-icon', CommandItemIconElement);

export class CommandItemContentElement extends LitElement {
  static override styles = css`
    :host { display: contents; }
    /* @generated by ds-codegen from the box-model primitive */
    @layer components {
      @layer primitive, defaults, box, axes, sides;
      :where([data-fsds-component]), :host([data-fsds-component]) {
        --fsds-box-model-padding: initial;
        --fsds-box-model-padding-block: initial;
        --fsds-box-model-padding-block-start: initial;
        --fsds-box-model-padding-block-end: initial;
        --fsds-box-model-padding-inline: initial;
        --fsds-box-model-padding-inline-start: initial;
        --fsds-box-model-padding-inline-end: initial;
        --fsds-box-model-gap: initial;
        --fsds-box-model-width: initial;
        --fsds-box-model-min-width: initial;
        --fsds-box-model-max-width: initial;
        --fsds-box-model-height: initial;
        --fsds-box-model-min-height: initial;
        --fsds-box-model-max-height: initial;
      }
      @layer box {
        :where([data-fsds-box]) {
          padding: var(--fsds-box-model-padding, revert-layer);
          gap: var(--fsds-box-model-gap, revert-layer);
          width: var(--fsds-box-model-width, revert-layer);
          min-width: var(--fsds-box-model-min-width, revert-layer);
          max-width: var(--fsds-box-model-max-width, revert-layer);
          height: var(--fsds-box-model-height, revert-layer);
          min-height: var(--fsds-box-model-min-height, revert-layer);
          max-height: var(--fsds-box-model-max-height, revert-layer);
        }
      }
      @layer axes {
        :where([data-fsds-box]) {
          padding-block: var(--fsds-box-model-padding-block, revert-layer);
          padding-inline: var(--fsds-box-model-padding-inline, revert-layer);
        }
      }
      @layer sides {
        :where([data-fsds-box]) {
          padding-block-start: var(--fsds-box-model-padding-block-start, revert-layer);
          padding-block-end: var(--fsds-box-model-padding-block-end, revert-layer);
          padding-inline-start: var(--fsds-box-model-padding-inline-start, revert-layer);
          padding-inline-end: var(--fsds-box-model-padding-inline-end, revert-layer);
        }
      }
    }


    .command {
      --_fsds-command-color-overlay: var(--fsds-semantic-overlay-scrim-strong, rgba(0,0,0,0.64));
      --_fsds-command-color-background: var(--fsds-semantic-color-background-primary, #ffffff);
      --_fsds-command-color-border: var(--fsds-semantic-surface-border-subtle, #d0d0d0);
      --_fsds-command-color-border-light: var(--fsds-semantic-color-border-subtle, #d0d0d0);
      --_fsds-command-color-text: var(--fsds-semantic-color-foreground-primary, #141414);
      --_fsds-command-color-text-muted: var(--fsds-semantic-color-foreground-tertiary, #727272);
      --_fsds-command-border-width: var(--fsds-semantic-shape-control-border-default-width, 1px);
      --_fsds-command-border-radius: var(--fsds-semantic-shape-control-radius-default, 6px);
      --_fsds-command-size-max-width: 640px;
      --_fsds-command-size-max-height: 400px;
      --_fsds-command-size-top-offset: 10vh;
      --_fsds-command-size-icon: var(--fsds-core-spacing-size-04, 8px);
      --_fsds-command-spacing-dialog-padding: var(--fsds-core-spacing-size-04, 8px);
      --_fsds-command-text-size: var(--fsds-semantic-typography-body-02, 16px);
      --_fsds-command-text-size-small: var(--fsds-semantic-typography-body-04, 12px);
      --_fsds-command-shadow: var(--fsds-semantic-elevation-surface-floating, 0px 2px 4px #0000000f, 0px 4px 8px #0000001a);
      --_fsds-command-opacity-disabled: var(--fsds-semantic-interaction-disabled-opacity, 0.5);
      --_fsds-command-color-background-hover: var(--fsds-semantic-interaction-background-hover, #f7f7f7);
    }

    @layer components.defaults {
    .command {
      padding-block-start: var(--fsds-box-model-padding-block-start, 0);
      padding-block-end: var(--fsds-box-model-padding-block-end, 0);
      padding-inline-start: var(--fsds-box-model-padding-inline-start, 0);
      padding-inline-end: var(--fsds-box-model-padding-inline-end, 0);
      gap: var(--fsds-box-model-gap, var(--fsds-semantic-structure-size-gap, 16px));
      width: var(--fsds-box-model-width, auto);
      min-width: var(--fsds-box-model-min-width, 0);
      max-width: var(--fsds-box-model-max-width, none);
      height: var(--fsds-box-model-height, auto);
      min-height: var(--fsds-box-model-min-height, 0);
      max-height: var(--fsds-box-model-max-height, none);
      position: fixed;
      inset: 0;
      z-index: 1000;
      display: flex;
      align-items: flex-start;
      justify-content: center;
      padding-top: var(--fsds-command-size-top-offset, var(--_fsds-command-size-top-offset, 10vh));
      pointer-events: none;

      &[aria-disabled="true"] {
        opacity: var(--fsds-command-design-disabled-appearance-opacity, var(--fsds-command-opacity-disabled, var(--_fsds-command-opacity-disabled, 0.5)));
      }
    }

    .command__overlay {
      position: absolute;
      inset: 0;
      background-color: var(--fsds-command-design-overlay-background-fill, var(--fsds-command-color-overlay, var(--_fsds-command-color-overlay, rgba(0,0,0,0.64))));
      pointer-events: auto;
    }

    .command__dialog {
      position: relative;
      display: flex;
      flex-direction: column;
      width: 100%;
      max-width: var(--fsds-command-design-dialog-sizing-max-width, var(--fsds-command-size-max-width, var(--_fsds-command-size-max-width, 640px)));
      max-height: var(--fsds-command-design-dialog-sizing-max-height, var(--fsds-command-size-max-height, var(--_fsds-command-size-max-height, 400px)));
      background-color: var(--fsds-command-design-dialog-background-fill, var(--fsds-command-color-background, var(--_fsds-command-color-background, #ffffff)));
      color: var(--fsds-command-design-dialog-foreground-color, var(--fsds-command-color-text, var(--_fsds-command-color-text, #141414)));
      border-color: var(--fsds-command-design-dialog-border-color, var(--fsds-command-color-border, var(--_fsds-command-color-border, #d0d0d0)));
      border-style: var(--fsds-command-design-dialog-border-style, solid);
      border-width: var(--fsds-command-design-dialog-border-width, var(--fsds-command-border-width, var(--_fsds-command-border-width, 1px)));
      border-radius: var(--fsds-command-design-dialog-shape-radius, var(--fsds-command-border-radius, var(--_fsds-command-border-radius, 6px)));
      box-shadow: var(--fsds-command-design-dialog-elevation-shadow, var(--fsds-command-shadow, var(--_fsds-command-shadow, 0px 2px 4px #0000000f, 0px 4px 8px #0000001a)));
      overflow: hidden;
      pointer-events: auto;
      box-sizing: border-box;
    }

    .command__inputWrapper {
      display: flex;
      align-items: center;
      gap: var(--fsds-command-design-input-wrapper-spacing-gap, 8px);
      padding: var(--fsds-command-design-input-wrapper-spacing-padding, var(--fsds-command-spacing-dialog-padding, var(--_fsds-command-spacing-dialog-padding, 8px)));
      border-bottom-color: var(--fsds-command-design-input-wrapper-border-bottom-color, var(--fsds-command-color-border-light, var(--_fsds-command-color-border-light, #d0d0d0)));
      border-bottom-style: var(--fsds-command-design-input-wrapper-border-bottom-style, solid);
      border-bottom-width: var(--fsds-command-design-input-wrapper-border-bottom-width, 1px);
    }

    .command__searchIcon {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      width: var(--fsds-command-design-search-icon-sizing-width, var(--fsds-command-size-icon, var(--_fsds-command-size-icon, 8px)));
      height: var(--fsds-command-design-search-icon-sizing-height, var(--fsds-command-size-icon, var(--_fsds-command-size-icon, 8px)));
      color: var(--fsds-command-design-search-icon-foreground-color, var(--fsds-command-color-text-muted, var(--_fsds-command-color-text-muted, #727272)));
    }

    .command__input {
      flex: 1 1 auto;
      background: transparent;
      border: 0;
      outline: none;
      padding: var(--fsds-command-design-input-spacing-padding, 0);
      color: var(--fsds-command-design-input-foreground-color, var(--fsds-command-color-text, var(--_fsds-command-color-text, #141414)));
      font-size: var(--fsds-command-design-input-typography-size, var(--fsds-command-text-size, var(--_fsds-command-text-size, 16px)));
      font-family: var(--fsds-command-design-input-typography-family, inherit);
    }

    .command__list {
      flex: 1 1 auto;
      overflow-y: auto;
      padding: var(--fsds-command-design-list-spacing-padding, 4px 0);
      margin: 0;
      list-style: none;
    }

    .command__empty {
      display: block;
      padding: var(--fsds-command-design-empty-spacing-padding, var(--fsds-command-spacing-dialog-padding, var(--_fsds-command-spacing-dialog-padding, 8px)));
      text-align: var(--fsds-command-design-empty-typography-alignment, center);
      color: var(--fsds-command-design-empty-foreground-color, var(--fsds-command-color-text-muted, var(--_fsds-command-color-text-muted, #727272)));
      font-size: var(--fsds-command-design-empty-typography-size, var(--fsds-command-text-size-small, var(--_fsds-command-text-size-small, 12px)));
    }

    .command__group {
      display: block;
    }

    .command__groupHeading {
      display: block;
      padding: var(--fsds-command-design-group-heading-spacing-padding, 8px 12px 4px);
      color: var(--fsds-command-design-group-heading-foreground-color, var(--fsds-command-color-text-muted, var(--_fsds-command-color-text-muted, #727272)));
      font-size: var(--fsds-command-design-group-heading-typography-size, var(--fsds-command-text-size-small, var(--_fsds-command-text-size-small, 12px)));
      font-weight: var(--fsds-command-design-group-heading-typography-weight, 600);
      text-transform: uppercase;
      letter-spacing: var(--fsds-command-design-group-heading-typography-tracking, 0.04em);
    }

    .command__groupItems {
      display: flex;
      flex-direction: column;
    }

    .command__item {
      display: flex;
      align-items: center;
      gap: var(--fsds-command-design-item-spacing-gap, 8px);
      padding: var(--fsds-command-design-item-spacing-padding, 8px 12px);
      color: var(--fsds-command-design-item-foreground-color, var(--fsds-command-color-text, var(--_fsds-command-color-text, #141414)));
      cursor: pointer;
      border-radius: var(--fsds-command-design-item-shape-radius, var(--fsds-command-border-radius, var(--_fsds-command-border-radius, 6px)));
    }

    .command__item:hover:not([aria-disabled="true"]) {
      background-color: var(--fsds-command-design-condition-a27a1da9c734-background-fill, var(--fsds-command-color-background-hover, var(--_fsds-command-color-background-hover, #f7f7f7)));
    }

    .command__item[aria-selected="true"] {
      background-color: var(--fsds-command-design-condition-7f281ded35b0-background-fill, var(--fsds-command-color-background-hover, var(--_fsds-command-color-background-hover, #f7f7f7)));
      color: var(--fsds-command-design-condition-7f281ded35b0-foreground-color, var(--fsds-command-color-text, var(--_fsds-command-color-text, #141414)));
    }

    .command__itemIcon {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      width: var(--fsds-command-design-item-icon-sizing-width, var(--fsds-command-size-icon, var(--_fsds-command-size-icon, 8px)));
      height: var(--fsds-command-design-item-icon-sizing-height, var(--fsds-command-size-icon, var(--_fsds-command-size-icon, 8px)));
      color: var(--fsds-command-design-item-icon-foreground-color, var(--fsds-command-color-text-muted, var(--_fsds-command-color-text-muted, #727272)));
    }

    .command__itemContent {
      flex: 1 1 auto;
      display: flex;
      flex-direction: column;
      min-width: 0;
    }

    .command__itemLabel {
      display: block;
      color: var(--fsds-command-design-item-label-foreground-color, var(--fsds-command-color-text, var(--_fsds-command-color-text, #141414)));
      font-size: var(--fsds-command-design-item-label-typography-size, var(--fsds-command-text-size, var(--_fsds-command-text-size, 16px)));
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .command__itemDescription {
      display: block;
      color: var(--fsds-command-design-item-description-foreground-color, var(--fsds-command-color-text-muted, var(--_fsds-command-color-text-muted, #727272)));
      font-size: var(--fsds-command-design-item-description-typography-size, var(--fsds-command-text-size-small, var(--_fsds-command-text-size-small, 12px)));
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .command__separator {
      display: block;
      height: 1px;
      margin: 4px 8px;
      background-color: var(--fsds-command-design-separator-background-fill, var(--fsds-command-color-border-light, var(--_fsds-command-color-border-light, #d0d0d0)));
    }
    }
  `;

  override render() {
    return html`<fsds-stack class="command__itemContent"><slot></slot></fsds-stack>`;
  }
}

customElements.define('fsds-command-item-content', CommandItemContentElement);

export class CommandItemLabelElement extends LitElement {
  static override styles = css`
    :host { display: contents; }
    /* @generated by ds-codegen from the box-model primitive */
    @layer components {
      @layer primitive, defaults, box, axes, sides;
      :where([data-fsds-component]), :host([data-fsds-component]) {
        --fsds-box-model-padding: initial;
        --fsds-box-model-padding-block: initial;
        --fsds-box-model-padding-block-start: initial;
        --fsds-box-model-padding-block-end: initial;
        --fsds-box-model-padding-inline: initial;
        --fsds-box-model-padding-inline-start: initial;
        --fsds-box-model-padding-inline-end: initial;
        --fsds-box-model-gap: initial;
        --fsds-box-model-width: initial;
        --fsds-box-model-min-width: initial;
        --fsds-box-model-max-width: initial;
        --fsds-box-model-height: initial;
        --fsds-box-model-min-height: initial;
        --fsds-box-model-max-height: initial;
      }
      @layer box {
        :where([data-fsds-box]) {
          padding: var(--fsds-box-model-padding, revert-layer);
          gap: var(--fsds-box-model-gap, revert-layer);
          width: var(--fsds-box-model-width, revert-layer);
          min-width: var(--fsds-box-model-min-width, revert-layer);
          max-width: var(--fsds-box-model-max-width, revert-layer);
          height: var(--fsds-box-model-height, revert-layer);
          min-height: var(--fsds-box-model-min-height, revert-layer);
          max-height: var(--fsds-box-model-max-height, revert-layer);
        }
      }
      @layer axes {
        :where([data-fsds-box]) {
          padding-block: var(--fsds-box-model-padding-block, revert-layer);
          padding-inline: var(--fsds-box-model-padding-inline, revert-layer);
        }
      }
      @layer sides {
        :where([data-fsds-box]) {
          padding-block-start: var(--fsds-box-model-padding-block-start, revert-layer);
          padding-block-end: var(--fsds-box-model-padding-block-end, revert-layer);
          padding-inline-start: var(--fsds-box-model-padding-inline-start, revert-layer);
          padding-inline-end: var(--fsds-box-model-padding-inline-end, revert-layer);
        }
      }
    }


    .command {
      --_fsds-command-color-overlay: var(--fsds-semantic-overlay-scrim-strong, rgba(0,0,0,0.64));
      --_fsds-command-color-background: var(--fsds-semantic-color-background-primary, #ffffff);
      --_fsds-command-color-border: var(--fsds-semantic-surface-border-subtle, #d0d0d0);
      --_fsds-command-color-border-light: var(--fsds-semantic-color-border-subtle, #d0d0d0);
      --_fsds-command-color-text: var(--fsds-semantic-color-foreground-primary, #141414);
      --_fsds-command-color-text-muted: var(--fsds-semantic-color-foreground-tertiary, #727272);
      --_fsds-command-border-width: var(--fsds-semantic-shape-control-border-default-width, 1px);
      --_fsds-command-border-radius: var(--fsds-semantic-shape-control-radius-default, 6px);
      --_fsds-command-size-max-width: 640px;
      --_fsds-command-size-max-height: 400px;
      --_fsds-command-size-top-offset: 10vh;
      --_fsds-command-size-icon: var(--fsds-core-spacing-size-04, 8px);
      --_fsds-command-spacing-dialog-padding: var(--fsds-core-spacing-size-04, 8px);
      --_fsds-command-text-size: var(--fsds-semantic-typography-body-02, 16px);
      --_fsds-command-text-size-small: var(--fsds-semantic-typography-body-04, 12px);
      --_fsds-command-shadow: var(--fsds-semantic-elevation-surface-floating, 0px 2px 4px #0000000f, 0px 4px 8px #0000001a);
      --_fsds-command-opacity-disabled: var(--fsds-semantic-interaction-disabled-opacity, 0.5);
      --_fsds-command-color-background-hover: var(--fsds-semantic-interaction-background-hover, #f7f7f7);
    }

    @layer components.defaults {
    .command {
      padding-block-start: var(--fsds-box-model-padding-block-start, 0);
      padding-block-end: var(--fsds-box-model-padding-block-end, 0);
      padding-inline-start: var(--fsds-box-model-padding-inline-start, 0);
      padding-inline-end: var(--fsds-box-model-padding-inline-end, 0);
      gap: var(--fsds-box-model-gap, var(--fsds-semantic-structure-size-gap, 16px));
      width: var(--fsds-box-model-width, auto);
      min-width: var(--fsds-box-model-min-width, 0);
      max-width: var(--fsds-box-model-max-width, none);
      height: var(--fsds-box-model-height, auto);
      min-height: var(--fsds-box-model-min-height, 0);
      max-height: var(--fsds-box-model-max-height, none);
      position: fixed;
      inset: 0;
      z-index: 1000;
      display: flex;
      align-items: flex-start;
      justify-content: center;
      padding-top: var(--fsds-command-size-top-offset, var(--_fsds-command-size-top-offset, 10vh));
      pointer-events: none;

      &[aria-disabled="true"] {
        opacity: var(--fsds-command-design-disabled-appearance-opacity, var(--fsds-command-opacity-disabled, var(--_fsds-command-opacity-disabled, 0.5)));
      }
    }

    .command__overlay {
      position: absolute;
      inset: 0;
      background-color: var(--fsds-command-design-overlay-background-fill, var(--fsds-command-color-overlay, var(--_fsds-command-color-overlay, rgba(0,0,0,0.64))));
      pointer-events: auto;
    }

    .command__dialog {
      position: relative;
      display: flex;
      flex-direction: column;
      width: 100%;
      max-width: var(--fsds-command-design-dialog-sizing-max-width, var(--fsds-command-size-max-width, var(--_fsds-command-size-max-width, 640px)));
      max-height: var(--fsds-command-design-dialog-sizing-max-height, var(--fsds-command-size-max-height, var(--_fsds-command-size-max-height, 400px)));
      background-color: var(--fsds-command-design-dialog-background-fill, var(--fsds-command-color-background, var(--_fsds-command-color-background, #ffffff)));
      color: var(--fsds-command-design-dialog-foreground-color, var(--fsds-command-color-text, var(--_fsds-command-color-text, #141414)));
      border-color: var(--fsds-command-design-dialog-border-color, var(--fsds-command-color-border, var(--_fsds-command-color-border, #d0d0d0)));
      border-style: var(--fsds-command-design-dialog-border-style, solid);
      border-width: var(--fsds-command-design-dialog-border-width, var(--fsds-command-border-width, var(--_fsds-command-border-width, 1px)));
      border-radius: var(--fsds-command-design-dialog-shape-radius, var(--fsds-command-border-radius, var(--_fsds-command-border-radius, 6px)));
      box-shadow: var(--fsds-command-design-dialog-elevation-shadow, var(--fsds-command-shadow, var(--_fsds-command-shadow, 0px 2px 4px #0000000f, 0px 4px 8px #0000001a)));
      overflow: hidden;
      pointer-events: auto;
      box-sizing: border-box;
    }

    .command__inputWrapper {
      display: flex;
      align-items: center;
      gap: var(--fsds-command-design-input-wrapper-spacing-gap, 8px);
      padding: var(--fsds-command-design-input-wrapper-spacing-padding, var(--fsds-command-spacing-dialog-padding, var(--_fsds-command-spacing-dialog-padding, 8px)));
      border-bottom-color: var(--fsds-command-design-input-wrapper-border-bottom-color, var(--fsds-command-color-border-light, var(--_fsds-command-color-border-light, #d0d0d0)));
      border-bottom-style: var(--fsds-command-design-input-wrapper-border-bottom-style, solid);
      border-bottom-width: var(--fsds-command-design-input-wrapper-border-bottom-width, 1px);
    }

    .command__searchIcon {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      width: var(--fsds-command-design-search-icon-sizing-width, var(--fsds-command-size-icon, var(--_fsds-command-size-icon, 8px)));
      height: var(--fsds-command-design-search-icon-sizing-height, var(--fsds-command-size-icon, var(--_fsds-command-size-icon, 8px)));
      color: var(--fsds-command-design-search-icon-foreground-color, var(--fsds-command-color-text-muted, var(--_fsds-command-color-text-muted, #727272)));
    }

    .command__input {
      flex: 1 1 auto;
      background: transparent;
      border: 0;
      outline: none;
      padding: var(--fsds-command-design-input-spacing-padding, 0);
      color: var(--fsds-command-design-input-foreground-color, var(--fsds-command-color-text, var(--_fsds-command-color-text, #141414)));
      font-size: var(--fsds-command-design-input-typography-size, var(--fsds-command-text-size, var(--_fsds-command-text-size, 16px)));
      font-family: var(--fsds-command-design-input-typography-family, inherit);
    }

    .command__list {
      flex: 1 1 auto;
      overflow-y: auto;
      padding: var(--fsds-command-design-list-spacing-padding, 4px 0);
      margin: 0;
      list-style: none;
    }

    .command__empty {
      display: block;
      padding: var(--fsds-command-design-empty-spacing-padding, var(--fsds-command-spacing-dialog-padding, var(--_fsds-command-spacing-dialog-padding, 8px)));
      text-align: var(--fsds-command-design-empty-typography-alignment, center);
      color: var(--fsds-command-design-empty-foreground-color, var(--fsds-command-color-text-muted, var(--_fsds-command-color-text-muted, #727272)));
      font-size: var(--fsds-command-design-empty-typography-size, var(--fsds-command-text-size-small, var(--_fsds-command-text-size-small, 12px)));
    }

    .command__group {
      display: block;
    }

    .command__groupHeading {
      display: block;
      padding: var(--fsds-command-design-group-heading-spacing-padding, 8px 12px 4px);
      color: var(--fsds-command-design-group-heading-foreground-color, var(--fsds-command-color-text-muted, var(--_fsds-command-color-text-muted, #727272)));
      font-size: var(--fsds-command-design-group-heading-typography-size, var(--fsds-command-text-size-small, var(--_fsds-command-text-size-small, 12px)));
      font-weight: var(--fsds-command-design-group-heading-typography-weight, 600);
      text-transform: uppercase;
      letter-spacing: var(--fsds-command-design-group-heading-typography-tracking, 0.04em);
    }

    .command__groupItems {
      display: flex;
      flex-direction: column;
    }

    .command__item {
      display: flex;
      align-items: center;
      gap: var(--fsds-command-design-item-spacing-gap, 8px);
      padding: var(--fsds-command-design-item-spacing-padding, 8px 12px);
      color: var(--fsds-command-design-item-foreground-color, var(--fsds-command-color-text, var(--_fsds-command-color-text, #141414)));
      cursor: pointer;
      border-radius: var(--fsds-command-design-item-shape-radius, var(--fsds-command-border-radius, var(--_fsds-command-border-radius, 6px)));
    }

    .command__item:hover:not([aria-disabled="true"]) {
      background-color: var(--fsds-command-design-condition-a27a1da9c734-background-fill, var(--fsds-command-color-background-hover, var(--_fsds-command-color-background-hover, #f7f7f7)));
    }

    .command__item[aria-selected="true"] {
      background-color: var(--fsds-command-design-condition-7f281ded35b0-background-fill, var(--fsds-command-color-background-hover, var(--_fsds-command-color-background-hover, #f7f7f7)));
      color: var(--fsds-command-design-condition-7f281ded35b0-foreground-color, var(--fsds-command-color-text, var(--_fsds-command-color-text, #141414)));
    }

    .command__itemIcon {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      width: var(--fsds-command-design-item-icon-sizing-width, var(--fsds-command-size-icon, var(--_fsds-command-size-icon, 8px)));
      height: var(--fsds-command-design-item-icon-sizing-height, var(--fsds-command-size-icon, var(--_fsds-command-size-icon, 8px)));
      color: var(--fsds-command-design-item-icon-foreground-color, var(--fsds-command-color-text-muted, var(--_fsds-command-color-text-muted, #727272)));
    }

    .command__itemContent {
      flex: 1 1 auto;
      display: flex;
      flex-direction: column;
      min-width: 0;
    }

    .command__itemLabel {
      display: block;
      color: var(--fsds-command-design-item-label-foreground-color, var(--fsds-command-color-text, var(--_fsds-command-color-text, #141414)));
      font-size: var(--fsds-command-design-item-label-typography-size, var(--fsds-command-text-size, var(--_fsds-command-text-size, 16px)));
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .command__itemDescription {
      display: block;
      color: var(--fsds-command-design-item-description-foreground-color, var(--fsds-command-color-text-muted, var(--_fsds-command-color-text-muted, #727272)));
      font-size: var(--fsds-command-design-item-description-typography-size, var(--fsds-command-text-size-small, var(--_fsds-command-text-size-small, 12px)));
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .command__separator {
      display: block;
      height: 1px;
      margin: 4px 8px;
      background-color: var(--fsds-command-design-separator-background-fill, var(--fsds-command-color-border-light, var(--_fsds-command-color-border-light, #d0d0d0)));
    }
    }
  `;

  override render() {
    return html`<fsds-stack as="span" class="command__itemLabel"><slot></slot></fsds-stack>`;
  }
}

customElements.define('fsds-command-item-label', CommandItemLabelElement);

export class CommandItemDescriptionElement extends LitElement {
  static override styles = css`
    :host { display: contents; }
    /* @generated by ds-codegen from the box-model primitive */
    @layer components {
      @layer primitive, defaults, box, axes, sides;
      :where([data-fsds-component]), :host([data-fsds-component]) {
        --fsds-box-model-padding: initial;
        --fsds-box-model-padding-block: initial;
        --fsds-box-model-padding-block-start: initial;
        --fsds-box-model-padding-block-end: initial;
        --fsds-box-model-padding-inline: initial;
        --fsds-box-model-padding-inline-start: initial;
        --fsds-box-model-padding-inline-end: initial;
        --fsds-box-model-gap: initial;
        --fsds-box-model-width: initial;
        --fsds-box-model-min-width: initial;
        --fsds-box-model-max-width: initial;
        --fsds-box-model-height: initial;
        --fsds-box-model-min-height: initial;
        --fsds-box-model-max-height: initial;
      }
      @layer box {
        :where([data-fsds-box]) {
          padding: var(--fsds-box-model-padding, revert-layer);
          gap: var(--fsds-box-model-gap, revert-layer);
          width: var(--fsds-box-model-width, revert-layer);
          min-width: var(--fsds-box-model-min-width, revert-layer);
          max-width: var(--fsds-box-model-max-width, revert-layer);
          height: var(--fsds-box-model-height, revert-layer);
          min-height: var(--fsds-box-model-min-height, revert-layer);
          max-height: var(--fsds-box-model-max-height, revert-layer);
        }
      }
      @layer axes {
        :where([data-fsds-box]) {
          padding-block: var(--fsds-box-model-padding-block, revert-layer);
          padding-inline: var(--fsds-box-model-padding-inline, revert-layer);
        }
      }
      @layer sides {
        :where([data-fsds-box]) {
          padding-block-start: var(--fsds-box-model-padding-block-start, revert-layer);
          padding-block-end: var(--fsds-box-model-padding-block-end, revert-layer);
          padding-inline-start: var(--fsds-box-model-padding-inline-start, revert-layer);
          padding-inline-end: var(--fsds-box-model-padding-inline-end, revert-layer);
        }
      }
    }


    .command {
      --_fsds-command-color-overlay: var(--fsds-semantic-overlay-scrim-strong, rgba(0,0,0,0.64));
      --_fsds-command-color-background: var(--fsds-semantic-color-background-primary, #ffffff);
      --_fsds-command-color-border: var(--fsds-semantic-surface-border-subtle, #d0d0d0);
      --_fsds-command-color-border-light: var(--fsds-semantic-color-border-subtle, #d0d0d0);
      --_fsds-command-color-text: var(--fsds-semantic-color-foreground-primary, #141414);
      --_fsds-command-color-text-muted: var(--fsds-semantic-color-foreground-tertiary, #727272);
      --_fsds-command-border-width: var(--fsds-semantic-shape-control-border-default-width, 1px);
      --_fsds-command-border-radius: var(--fsds-semantic-shape-control-radius-default, 6px);
      --_fsds-command-size-max-width: 640px;
      --_fsds-command-size-max-height: 400px;
      --_fsds-command-size-top-offset: 10vh;
      --_fsds-command-size-icon: var(--fsds-core-spacing-size-04, 8px);
      --_fsds-command-spacing-dialog-padding: var(--fsds-core-spacing-size-04, 8px);
      --_fsds-command-text-size: var(--fsds-semantic-typography-body-02, 16px);
      --_fsds-command-text-size-small: var(--fsds-semantic-typography-body-04, 12px);
      --_fsds-command-shadow: var(--fsds-semantic-elevation-surface-floating, 0px 2px 4px #0000000f, 0px 4px 8px #0000001a);
      --_fsds-command-opacity-disabled: var(--fsds-semantic-interaction-disabled-opacity, 0.5);
      --_fsds-command-color-background-hover: var(--fsds-semantic-interaction-background-hover, #f7f7f7);
    }

    @layer components.defaults {
    .command {
      padding-block-start: var(--fsds-box-model-padding-block-start, 0);
      padding-block-end: var(--fsds-box-model-padding-block-end, 0);
      padding-inline-start: var(--fsds-box-model-padding-inline-start, 0);
      padding-inline-end: var(--fsds-box-model-padding-inline-end, 0);
      gap: var(--fsds-box-model-gap, var(--fsds-semantic-structure-size-gap, 16px));
      width: var(--fsds-box-model-width, auto);
      min-width: var(--fsds-box-model-min-width, 0);
      max-width: var(--fsds-box-model-max-width, none);
      height: var(--fsds-box-model-height, auto);
      min-height: var(--fsds-box-model-min-height, 0);
      max-height: var(--fsds-box-model-max-height, none);
      position: fixed;
      inset: 0;
      z-index: 1000;
      display: flex;
      align-items: flex-start;
      justify-content: center;
      padding-top: var(--fsds-command-size-top-offset, var(--_fsds-command-size-top-offset, 10vh));
      pointer-events: none;

      &[aria-disabled="true"] {
        opacity: var(--fsds-command-design-disabled-appearance-opacity, var(--fsds-command-opacity-disabled, var(--_fsds-command-opacity-disabled, 0.5)));
      }
    }

    .command__overlay {
      position: absolute;
      inset: 0;
      background-color: var(--fsds-command-design-overlay-background-fill, var(--fsds-command-color-overlay, var(--_fsds-command-color-overlay, rgba(0,0,0,0.64))));
      pointer-events: auto;
    }

    .command__dialog {
      position: relative;
      display: flex;
      flex-direction: column;
      width: 100%;
      max-width: var(--fsds-command-design-dialog-sizing-max-width, var(--fsds-command-size-max-width, var(--_fsds-command-size-max-width, 640px)));
      max-height: var(--fsds-command-design-dialog-sizing-max-height, var(--fsds-command-size-max-height, var(--_fsds-command-size-max-height, 400px)));
      background-color: var(--fsds-command-design-dialog-background-fill, var(--fsds-command-color-background, var(--_fsds-command-color-background, #ffffff)));
      color: var(--fsds-command-design-dialog-foreground-color, var(--fsds-command-color-text, var(--_fsds-command-color-text, #141414)));
      border-color: var(--fsds-command-design-dialog-border-color, var(--fsds-command-color-border, var(--_fsds-command-color-border, #d0d0d0)));
      border-style: var(--fsds-command-design-dialog-border-style, solid);
      border-width: var(--fsds-command-design-dialog-border-width, var(--fsds-command-border-width, var(--_fsds-command-border-width, 1px)));
      border-radius: var(--fsds-command-design-dialog-shape-radius, var(--fsds-command-border-radius, var(--_fsds-command-border-radius, 6px)));
      box-shadow: var(--fsds-command-design-dialog-elevation-shadow, var(--fsds-command-shadow, var(--_fsds-command-shadow, 0px 2px 4px #0000000f, 0px 4px 8px #0000001a)));
      overflow: hidden;
      pointer-events: auto;
      box-sizing: border-box;
    }

    .command__inputWrapper {
      display: flex;
      align-items: center;
      gap: var(--fsds-command-design-input-wrapper-spacing-gap, 8px);
      padding: var(--fsds-command-design-input-wrapper-spacing-padding, var(--fsds-command-spacing-dialog-padding, var(--_fsds-command-spacing-dialog-padding, 8px)));
      border-bottom-color: var(--fsds-command-design-input-wrapper-border-bottom-color, var(--fsds-command-color-border-light, var(--_fsds-command-color-border-light, #d0d0d0)));
      border-bottom-style: var(--fsds-command-design-input-wrapper-border-bottom-style, solid);
      border-bottom-width: var(--fsds-command-design-input-wrapper-border-bottom-width, 1px);
    }

    .command__searchIcon {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      width: var(--fsds-command-design-search-icon-sizing-width, var(--fsds-command-size-icon, var(--_fsds-command-size-icon, 8px)));
      height: var(--fsds-command-design-search-icon-sizing-height, var(--fsds-command-size-icon, var(--_fsds-command-size-icon, 8px)));
      color: var(--fsds-command-design-search-icon-foreground-color, var(--fsds-command-color-text-muted, var(--_fsds-command-color-text-muted, #727272)));
    }

    .command__input {
      flex: 1 1 auto;
      background: transparent;
      border: 0;
      outline: none;
      padding: var(--fsds-command-design-input-spacing-padding, 0);
      color: var(--fsds-command-design-input-foreground-color, var(--fsds-command-color-text, var(--_fsds-command-color-text, #141414)));
      font-size: var(--fsds-command-design-input-typography-size, var(--fsds-command-text-size, var(--_fsds-command-text-size, 16px)));
      font-family: var(--fsds-command-design-input-typography-family, inherit);
    }

    .command__list {
      flex: 1 1 auto;
      overflow-y: auto;
      padding: var(--fsds-command-design-list-spacing-padding, 4px 0);
      margin: 0;
      list-style: none;
    }

    .command__empty {
      display: block;
      padding: var(--fsds-command-design-empty-spacing-padding, var(--fsds-command-spacing-dialog-padding, var(--_fsds-command-spacing-dialog-padding, 8px)));
      text-align: var(--fsds-command-design-empty-typography-alignment, center);
      color: var(--fsds-command-design-empty-foreground-color, var(--fsds-command-color-text-muted, var(--_fsds-command-color-text-muted, #727272)));
      font-size: var(--fsds-command-design-empty-typography-size, var(--fsds-command-text-size-small, var(--_fsds-command-text-size-small, 12px)));
    }

    .command__group {
      display: block;
    }

    .command__groupHeading {
      display: block;
      padding: var(--fsds-command-design-group-heading-spacing-padding, 8px 12px 4px);
      color: var(--fsds-command-design-group-heading-foreground-color, var(--fsds-command-color-text-muted, var(--_fsds-command-color-text-muted, #727272)));
      font-size: var(--fsds-command-design-group-heading-typography-size, var(--fsds-command-text-size-small, var(--_fsds-command-text-size-small, 12px)));
      font-weight: var(--fsds-command-design-group-heading-typography-weight, 600);
      text-transform: uppercase;
      letter-spacing: var(--fsds-command-design-group-heading-typography-tracking, 0.04em);
    }

    .command__groupItems {
      display: flex;
      flex-direction: column;
    }

    .command__item {
      display: flex;
      align-items: center;
      gap: var(--fsds-command-design-item-spacing-gap, 8px);
      padding: var(--fsds-command-design-item-spacing-padding, 8px 12px);
      color: var(--fsds-command-design-item-foreground-color, var(--fsds-command-color-text, var(--_fsds-command-color-text, #141414)));
      cursor: pointer;
      border-radius: var(--fsds-command-design-item-shape-radius, var(--fsds-command-border-radius, var(--_fsds-command-border-radius, 6px)));
    }

    .command__item:hover:not([aria-disabled="true"]) {
      background-color: var(--fsds-command-design-condition-a27a1da9c734-background-fill, var(--fsds-command-color-background-hover, var(--_fsds-command-color-background-hover, #f7f7f7)));
    }

    .command__item[aria-selected="true"] {
      background-color: var(--fsds-command-design-condition-7f281ded35b0-background-fill, var(--fsds-command-color-background-hover, var(--_fsds-command-color-background-hover, #f7f7f7)));
      color: var(--fsds-command-design-condition-7f281ded35b0-foreground-color, var(--fsds-command-color-text, var(--_fsds-command-color-text, #141414)));
    }

    .command__itemIcon {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      width: var(--fsds-command-design-item-icon-sizing-width, var(--fsds-command-size-icon, var(--_fsds-command-size-icon, 8px)));
      height: var(--fsds-command-design-item-icon-sizing-height, var(--fsds-command-size-icon, var(--_fsds-command-size-icon, 8px)));
      color: var(--fsds-command-design-item-icon-foreground-color, var(--fsds-command-color-text-muted, var(--_fsds-command-color-text-muted, #727272)));
    }

    .command__itemContent {
      flex: 1 1 auto;
      display: flex;
      flex-direction: column;
      min-width: 0;
    }

    .command__itemLabel {
      display: block;
      color: var(--fsds-command-design-item-label-foreground-color, var(--fsds-command-color-text, var(--_fsds-command-color-text, #141414)));
      font-size: var(--fsds-command-design-item-label-typography-size, var(--fsds-command-text-size, var(--_fsds-command-text-size, 16px)));
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .command__itemDescription {
      display: block;
      color: var(--fsds-command-design-item-description-foreground-color, var(--fsds-command-color-text-muted, var(--_fsds-command-color-text-muted, #727272)));
      font-size: var(--fsds-command-design-item-description-typography-size, var(--fsds-command-text-size-small, var(--_fsds-command-text-size-small, 12px)));
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .command__separator {
      display: block;
      height: 1px;
      margin: 4px 8px;
      background-color: var(--fsds-command-design-separator-background-fill, var(--fsds-command-color-border-light, var(--_fsds-command-color-border-light, #d0d0d0)));
    }
    }
  `;

  override render() {
    return html`<fsds-stack as="span" class="command__itemDescription"><slot></slot></fsds-stack>`;
  }
}

customElements.define('fsds-command-item-description', CommandItemDescriptionElement);
// @generated:end

// @custom:start trailing

// @custom:end