// @generated:start imports
import { Component, Input, DestroyRef, inject, ChangeDetectionStrategy, signal, ViewChild, ElementRef, Injector, runInInjectionContext, untracked, type OnInit, type OnDestroy } from "@angular/core";
import { NgClass, NgIf } from "@angular/common";
import { requestNativeTextChange } from "../../primitives/interaction.js";
import { afterNextRender } from "@angular/core";
import { StackComponent } from "../../primitives/index.js";
import { IconComponent } from "../Icon/Icon.component.js";
import { useCommand } from "./useCommand.js";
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

import { afterEveryRender } from "@angular/core";

// @generated:end

// @custom:start types

// @custom:end

// @generated:start component
let nextInstanceId = 0;

@Component({
  selector: "fsds-command",
  standalone: true,
  imports: [NgClass, NgIf, IconComponent],
  host: { "data-fsds-component": "command" },
  template: `<div [ngClass]="classes()" data-fsds-box="">
  <ng-container *ngIf="behavior.open()">
    <div [ngClass]="'command__overlay'" aria-hidden="true" role="presentation" (click)="behavior.setOpen(false)"></div>
  </ng-container>
  <ng-container *ngIf="behavior.open()">
    <div [ngClass]="'command__dialog'" #interactionPanel role="dialog" aria-modal="true" [attr.aria-label]="label">
      <label [ngClass]="'command__inputWrapper'" [attr.for]="instanceId + '-input'">
        <fsds-icon [ngClass]="'command__searchIcon'" name="search" size="sm"></fsds-icon>
        <input [ngClass]="'command__input'" type="search" role="combobox" aria-autocomplete="list" (input)="requestNativeTextSearch($event)" (keydown)="behavior.handleInputKeydown($event)" [attr.aria-expanded]="behavior.open()" [attr.aria-label]="searchLabel" [attr.placeholder]="placeholder" [value]="behavior.search()" [attr.id]="instanceId + '-input'" [attr.aria-controls]="instanceId + '-list'" />
      </label>
      <div [ngClass]="'command__list'" role="listbox" [attr.aria-label]="searchLabel" [attr.id]="instanceId + '-list'">
        <ng-container *ngIf="noResults">
          <div [ngClass]="'command__empty'">
            {{ emptyMessage }}
          </div>
        </ng-container>
        <ng-content select="[slot=items]" />
        <div [ngClass]="'command__separator'" role="separator" aria-hidden="true"></div>
      </div>
    </div>
  </ng-container>
</div>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CommandComponent implements OnInit, OnDestroy {
  private resultFilterDispose?: () => void;
  protected readonly resultFilterObserver = (() => { const destroy = inject(DestroyRef), host = inject(ElementRef<HTMLElement>); destroy.onDestroy(() => this.resultFilterDispose?.()); return afterEveryRender(() => { this.resultFilterDispose?.(); this.resultFilterDispose = fsdsFilterResults((host.nativeElement as HTMLElement).querySelector<HTMLElement>('.command__input'), this.behavior.search(), this.shouldFilter, this.filter, ".command__item[role=\"option\"]", "data-value", () => this.behavior.search(), item => item.closest("[data-fsds-part=\"command.item\"]")?.getAttribute("data-value") ?? null, "[data-fsds-part=\"command.item\"]"); }); })();
  private readonly inputOpen = signal<boolean | undefined>(undefined);
  @Input() get open(): boolean | undefined { return this.inputOpen(); }
  set open(value: boolean | undefined) { this.inputOpen.set(value); }
  @Input() defaultOpen?: boolean;
  @Input() onOpenChange?: (open: boolean) => void;
  private readonly inputSearch = signal<string | undefined>(undefined);
  @Input() get search(): string | undefined { return this.inputSearch(); }
  set search(value: string | undefined) { this.inputSearch.set(value); }
  @Input() defaultSearch?: string;
  @Input() onSearchChange?: (value: string) => void;
  @Input({ required: true }) placeholder!: string;
  @Input({ required: true }) searchLabel!: string;
  @Input() noResults?: boolean = false;
  @Input({ required: true }) emptyMessage!: string;
  @Input({ required: true }) label!: string;
  @Input() shouldFilter?: boolean = true;
  @Input() filter?: ((value: string, search: string) => number) | undefined;
  @Input() class?: string;

  protected readonly instanceId = `fsds-command-${nextInstanceId++}`;
  @ViewChild("interactionPanel") set interactionPanel(element: ElementRef<HTMLElement> | undefined) {
    this.behavior.panelRef.nativeElement = element?.nativeElement ?? null;
  }

  private destroyRef = inject(DestroyRef);
  private injector = inject(Injector);
  private initializedBehavior?: ReturnType<typeof useCommand>;
  protected get behavior(): ReturnType<typeof useCommand> {
    return this.initializedBehavior ??= untracked(() => runInInjectionContext(this.injector, () => useCommand({
    open: () => this.open,
    defaultOpen: this.defaultOpen,
    onOpenChange: (v) => this.onOpenChange?.(v),
    search: () => this.search,
    defaultSearch: this.defaultSearch,
    onSearchChange: (v) => this.onSearchChange?.(v),
    destroyRef: this.destroyRef,
  })));
  }
  protected requestNativeTextSearch(event: Event): void {
    requestNativeTextChange(event, () => this.behavior.setSearch((event.currentTarget as HTMLInputElement).value), () => this.behavior.search(), restore => { if (!this.destroyRef.destroyed) afterNextRender(restore, { injector: this.injector }); });
  }

  classes(): string {
    return [
      "command",
      this.class,
    ].filter(Boolean).join(" ");
  }

  protected handleSearchChange(event: Event): void {
    this.behavior.setSearch((event.target as HTMLInputElement).value);
  }

  private _el = inject(ElementRef<HTMLElement>);
  private _portalOriginParent: Node | null = null;
  private _portalOriginNext: Node | null = null;

  ngOnInit(): void {
    if (typeof document === "undefined") return;
    const host = this._el.nativeElement as HTMLElement;
    this._portalOriginParent = host.parentNode;
    this._portalOriginNext = host.nextSibling;
    document.body.appendChild(host);
  }

  ngOnDestroy(): void {
    const host = this._el.nativeElement as HTMLElement;
    // Restore to the original position when it still exists so
    // Angular's own teardown removes it from the right place;
    // otherwise detach it directly.
    if (this._portalOriginParent && this._portalOriginParent.isConnected) {
      this._portalOriginParent.insertBefore(host, this._portalOriginNext);
    } else {
      host.parentNode?.removeChild(host);
    }
  }
}

@Component({
  selector: "fsds-command-list",
  standalone: true,
  imports: [NgClass, StackComponent],
  template: `<fsds-stack as="ul" variant="horizontal" role="listbox" [ngClass]="classes()"><ng-content /></fsds-stack>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CommandListComponent {
  @Input() class?: string;
  @Input() dataTestid?: string;

  classes(): string {
    return ["command__list", this.class].filter(Boolean).join(" ");
  }
}

@Component({
  selector: "fsds-command-group",
  standalone: true,
  imports: [NgClass, StackComponent],
  template: `<fsds-stack [ngClass]="classes()"><ng-content /></fsds-stack>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CommandGroupComponent {
  @Input() class?: string;
  @Input() dataTestid?: string;

  classes(): string {
    return ["command__group", this.class].filter(Boolean).join(" ");
  }
}

@Component({
  selector: "fsds-command-group-heading",
  standalone: true,
  imports: [NgClass, StackComponent],
  template: `<fsds-stack [ngClass]="classes()"><ng-content /></fsds-stack>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CommandGroupHeadingComponent {
  @Input() class?: string;
  @Input() dataTestid?: string;

  classes(): string {
    return ["command__groupHeading", this.class].filter(Boolean).join(" ");
  }
}

@Component({
  selector: "fsds-command-group-items",
  standalone: true,
  imports: [NgClass, StackComponent],
  template: `<fsds-stack [ngClass]="classes()"><ng-content /></fsds-stack>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CommandGroupItemsComponent {
  @Input() class?: string;
  @Input() dataTestid?: string;

  classes(): string {
    return ["command__groupItems", this.class].filter(Boolean).join(" ");
  }
}

@Component({
  selector: "fsds-command-item",
  standalone: true,
  imports: [NgClass, StackComponent],
  host: { "data-fsds-part": "command.item" },
  template: `<fsds-stack as="li" role="option" [ngClass]="classes()"><ng-content /></fsds-stack>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CommandItemComponent {
  @Input() class?: string;
  @Input() dataTestid?: string;

  classes(): string {
    return ["command__item", this.class].filter(Boolean).join(" ");
  }
}

@Component({
  selector: "fsds-command-item-icon",
  standalone: true,
  imports: [NgClass, StackComponent],
  template: `<fsds-stack as="span" [ngClass]="classes()"><ng-content /></fsds-stack>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CommandItemIconComponent {
  @Input() class?: string;
  @Input() dataTestid?: string;

  classes(): string {
    return ["command__itemIcon", this.class].filter(Boolean).join(" ");
  }
}

@Component({
  selector: "fsds-command-item-content",
  standalone: true,
  imports: [NgClass, StackComponent],
  template: `<fsds-stack [ngClass]="classes()"><ng-content /></fsds-stack>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CommandItemContentComponent {
  @Input() class?: string;
  @Input() dataTestid?: string;

  classes(): string {
    return ["command__itemContent", this.class].filter(Boolean).join(" ");
  }
}

@Component({
  selector: "fsds-command-item-label",
  standalone: true,
  imports: [NgClass, StackComponent],
  template: `<fsds-stack as="span" [ngClass]="classes()"><ng-content /></fsds-stack>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CommandItemLabelComponent {
  @Input() class?: string;
  @Input() dataTestid?: string;

  classes(): string {
    return ["command__itemLabel", this.class].filter(Boolean).join(" ");
  }
}

@Component({
  selector: "fsds-command-item-description",
  standalone: true,
  imports: [NgClass, StackComponent],
  template: `<fsds-stack as="span" [ngClass]="classes()"><ng-content /></fsds-stack>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CommandItemDescriptionComponent {
  @Input() class?: string;
  @Input() dataTestid?: string;

  classes(): string {
    return ["command__itemDescription", this.class].filter(Boolean).join(" ");
  }
}
// @generated:end

// @custom:start trailing

// @custom:end
