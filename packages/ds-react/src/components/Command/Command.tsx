// @generated:start imports
import { type HTMLAttributes, type ReactNode, useEffect, useId, useState } from "react";
import { useNativeTextValue } from "../../primitives/useNativeTextValue";
import { Stack } from "../../primitives";
import { Icon } from "../Icon/Icon";
import { useCommand } from "./useCommand";
import "./Command.css";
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

// @generated:start props
export interface CommandProps extends Omit<HTMLAttributes<HTMLDivElement>, "children" | "className" | "data-testid" | "defaultOpen" | "defaultSearch" | "emptyMessage" | "filter" | "label" | "noResults" | "onOpenChange" | "onSearchChange" | "open" | "placeholder" | "search" | "searchLabel" | "shouldFilter"> {
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  search?: string;
  defaultSearch?: string;
  onSearchChange?: (value: string) => void;
  placeholder: string;
  searchLabel: string;
  noResults?: boolean;
  emptyMessage: string;
  label: string;
  shouldFilter?: boolean;
  filter?: ((value: string, search: string) => number) | undefined;
  className?: string;
  "data-testid"?: string;
  slots?: {
    items?: ReactNode;
  };
}
// @generated:end

// @generated:start subcomponents
export interface CommandListProps {
  children?: ReactNode;
  className?: string;
  "data-testid"?: string;
}

export function CommandList({
  children,
  className,
  "data-testid": testId,
}: CommandListProps) {
  const classNames = ["command__list", className].filter(Boolean).join(" ");
  return (
    <Stack as="ul" variant="horizontal" role="listbox" className={classNames} data-testid={testId}>
      {children}
    </Stack>
  );
}

export interface CommandGroupProps {
  children?: ReactNode;
  className?: string;
  "data-testid"?: string;
}

export function CommandGroup({
  children,
  className,
  "data-testid": testId,
}: CommandGroupProps) {
  const classNames = ["command__group", className].filter(Boolean).join(" ");
  return (
    <Stack className={classNames} data-testid={testId}>
      {children}
    </Stack>
  );
}

export interface CommandGroupHeadingProps {
  children?: ReactNode;
  className?: string;
  "data-testid"?: string;
}

export function CommandGroupHeading({
  children,
  className,
  "data-testid": testId,
}: CommandGroupHeadingProps) {
  const classNames = ["command__groupHeading", className].filter(Boolean).join(" ");
  return (
    <Stack className={classNames} data-testid={testId}>
      {children}
    </Stack>
  );
}

export interface CommandGroupItemsProps {
  children?: ReactNode;
  className?: string;
  "data-testid"?: string;
}

export function CommandGroupItems({
  children,
  className,
  "data-testid": testId,
}: CommandGroupItemsProps) {
  const classNames = ["command__groupItems", className].filter(Boolean).join(" ");
  return (
    <Stack className={classNames} data-testid={testId}>
      {children}
    </Stack>
  );
}

export interface CommandItemProps extends HTMLAttributes<HTMLElement> {
  children?: ReactNode;
  className?: string;
  "data-testid"?: string;
}

export function CommandItem({
  children,
  className,
  "data-testid": testId,
  ...rest
}: CommandItemProps) {
  const classNames = ["command__item", className].filter(Boolean).join(" ");
  return (
    <Stack {...rest} as="li" role="option" className={classNames} data-testid={testId}>
      {children}
    </Stack>
  );
}

export interface CommandItemIconProps {
  children?: ReactNode;
  className?: string;
  "data-testid"?: string;
}

export function CommandItemIcon({
  children,
  className,
  "data-testid": testId,
}: CommandItemIconProps) {
  const classNames = ["command__itemIcon", className].filter(Boolean).join(" ");
  return (
    <Stack as="span" className={classNames} data-testid={testId}>
      {children}
    </Stack>
  );
}

export interface CommandItemContentProps {
  children?: ReactNode;
  className?: string;
  "data-testid"?: string;
}

export function CommandItemContent({
  children,
  className,
  "data-testid": testId,
}: CommandItemContentProps) {
  const classNames = ["command__itemContent", className].filter(Boolean).join(" ");
  return (
    <Stack className={classNames} data-testid={testId}>
      {children}
    </Stack>
  );
}

export interface CommandItemLabelProps {
  children?: ReactNode;
  className?: string;
  "data-testid"?: string;
}

export function CommandItemLabel({
  children,
  className,
  "data-testid": testId,
}: CommandItemLabelProps) {
  const classNames = ["command__itemLabel", className].filter(Boolean).join(" ");
  return (
    <Stack as="span" className={classNames} data-testid={testId}>
      {children}
    </Stack>
  );
}

export interface CommandItemDescriptionProps {
  children?: ReactNode;
  className?: string;
  "data-testid"?: string;
}

export function CommandItemDescription({
  children,
  className,
  "data-testid": testId,
}: CommandItemDescriptionProps) {
  const classNames = ["command__itemDescription", className].filter(Boolean).join(" ");
  return (
    <Stack as="span" className={classNames} data-testid={testId}>
      {children}
    </Stack>
  );
}
// @generated:end

// @generated:start component
export function Command({
  open: controlledOpen,
  defaultOpen,
  onOpenChange,
  search: controlledSearch,
  defaultSearch,
  onSearchChange,
  className,
  "data-testid": testId,
  placeholder,
  searchLabel,
  noResults = false,
  emptyMessage,
  label,
  shouldFilter = true,
  filter,
  slots,
  ...rest
}: CommandProps) {
  const { panelRef, open, setOpen, search, setSearch, handleInputKeydown, renderInPortal } = useCommand({
    open: controlledOpen,
    defaultOpen,
    onOpenChange,
    search: controlledSearch,
    defaultSearch,
    onSearchChange,
  });

  const [resultFilterInput, setResultFilterInput] = useState<HTMLElement | null>(null);
  useEffect(() => fsdsFilterResults(resultFilterInput, search, shouldFilter, filter, ".command__item[role=\"option\"]", "data-value", () => search));
  const nativeTextSearch = useNativeTextValue(search, setSearch);
  const classNames = [
    "command",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  const instanceId = useId();

  return (
    renderInPortal(
    <Stack layout="native" className={`${classNames}`} data-testid={testId} data-fsds-component="command" data-fsds-box="" {...rest}>
      {open ? (
        <div className="command__overlay" aria-hidden="true" onClick={(e) => { if (e.target === e.currentTarget) setOpen(false); }} />
      ) : null}
      {open ? (
        <div className="command__dialog" role="dialog" aria-modal="true" aria-label={label} ref={panelRef}>
          <label className="command__inputWrapper" htmlFor={`${instanceId}-input`}>
            <Icon className="command__searchIcon" name="search" size="sm" />
            <input className="command__input" ref={setResultFilterInput} type="search" role="combobox" aria-autocomplete="list" onChange={nativeTextSearch.onChange} onKeyDown={handleInputKeydown} aria-expanded={open} aria-label={searchLabel} placeholder={placeholder} value={nativeTextSearch.value} id={`${instanceId}-input`} aria-controls={`${instanceId}-list`} />
          </label>
          <div className="command__list" role="listbox" aria-label={searchLabel} id={`${instanceId}-list`}>
            {noResults ? (
              <div className="command__empty">
                {emptyMessage}
              </div>
            ) : null}
            {slots?.items}
            <div className="command__separator" role="separator" aria-hidden="true" />
          </div>
        </div>
      ) : null}
    </Stack>
    )
  );
}
// @generated:end

// @custom:start trailing

// @custom:end
