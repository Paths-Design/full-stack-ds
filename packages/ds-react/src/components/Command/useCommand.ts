// @generated:start imports
import { type KeyboardEvent as ReactKeyboardEvent, type ReactNode, type RefObject } from "react";
import { useAnchorToggle, useControllableState, usePortal } from "../../primitives/hooks";
// @generated:end

// @custom:start imports

// @custom:end

// @generated:start types
export interface UseCommandOptions {
  /** Controlled "open" value. */
  open?: boolean;
  /** Initial uncontrolled "open" value. */
  defaultOpen?: boolean;
  /** Called when "open" changes. */
  onOpenChange?: (value: boolean) => void;
  /** Controlled "search" value. */
  search?: string;
  /** Initial uncontrolled "search" value. */
  defaultSearch?: string;
  /** Called when "search" changes. */
  onSearchChange?: (value: string) => void;
}

export interface UseCommandResult {
  open: boolean;
  setOpen: (next: boolean) => void;
  search: string;
  setSearch: (next: string) => void;
  panelRef: RefObject<HTMLDivElement | null>;
  anchorRef: RefObject<HTMLElement | null>;
  renderInPortal: (node: ReactNode) => ReactNode;
  handleInputKeydown: (event: ReactKeyboardEvent<HTMLElement>) => void;
}
// @generated:end

// @custom:start types

// @custom:end

// @generated:start hook
export function useCommand(options: UseCommandOptions = {}): UseCommandResult {
  const [search, setSearch] = useControllableState<string>({
    controlled: options.search,
    defaultValue: options.defaultSearch ?? "",
    onChange: options.onSearchChange,
  });

  // anchor + panel refs come from useAnchorToggle below.
  const anchorToggle = useAnchorToggle({
    open: options.open,
    defaultOpen: options.defaultOpen ?? false,
    onOpenChange: options.onOpenChange,
  });

  const portal = usePortal({
    enabled: true,
  });

  const handleInputKeydown = (event: ReactKeyboardEvent<HTMLElement>): void => {
    if (event.nativeEvent.isComposing || event.altKey || event.ctrlKey || event.metaKey || !["ArrowDown", "ArrowUp", "Enter", "Home", "End"].includes(event.key)) return;
    const input = event.currentTarget as HTMLElement & { fsdsCursorObserver?: MutationObserver };
    if (input.getAttribute("aria-disabled") === "true" || input.hasAttribute("disabled")) return;
    const root = input.getRootNode() as Document | ShadowRoot;
    const listId = input.getAttribute("aria-controls");
    const list = listId ? root.getElementById(listId) : null;
    if (!list) { input.fsdsCursorObserver?.disconnect(); input.removeAttribute("aria-activedescendant"); return; }
    const candidates: HTMLElement[] = [];
    const visit = (node: Element): void => {
      if (node.matches(".command__item[role=\"option\"]")) candidates.push(node as HTMLElement);
      if (node instanceof HTMLSlotElement) { for (const child of node.assignedElements({ flatten: true })) visit(child); }
      for (const child of node.children) visit(child);
      if (node.shadowRoot) for (const child of node.shadowRoot.children) visit(child);
    };
    visit(list);
    const enabled = (item: HTMLElement): boolean => {
      for (let node: Element | null = item; node;) {
        if (node.matches('[hidden], [inert], [aria-disabled="true"], [disabled]')) return false;
        const owner: Node = node.getRootNode();
        node = node.parentElement ?? (owner instanceof ShadowRoot ? owner.host : null);
      }
      return item.getClientRects().length > 0 || (getComputedStyle(item).display === "contents" && Array.from(item.shadowRoot?.children ?? []).some(child => child.getClientRects().length > 0));
    };
    const items = candidates.filter((item, i) => candidates.indexOf(item) === i && enabled(item));
    const oldId = input.getAttribute("aria-activedescendant");
    const reflected = (input as HTMLElement & { ariaActiveDescendantElement?: Element | null }).ariaActiveDescendantElement;
    const current = items.findIndex(item => reflected ? item === reflected : !!oldId && item.id === oldId);
    if (current < 0) { input.fsdsCursorObserver?.disconnect(); input.removeAttribute("aria-activedescendant"); }
    if (!items.length) { input.removeAttribute("aria-activedescendant"); return; }
    let index = current;
    switch (event.key) { case "ArrowDown": index = (current + 1) % items.length; break; case "ArrowUp": index = (current <= 0 ? items.length : current) - 1; break; case "Enter": if (current >= 0) { event.preventDefault(); items[current].click(); } return; case "Home": index = 0; break; case "End": index = items.length - 1; break; default: return; }
    event.preventDefault();
    const next = items[index];
    if (!next.id) {
      let suffix = candidates.indexOf(next);
      const itemRoot = next.getRootNode() as Document | ShadowRoot;
      while (itemRoot.getElementById?.(list.id + "-option-" + suffix) || root.getElementById(list.id + "-option-" + suffix) || candidates.some(item => item.id === list.id + "-option-" + suffix)) suffix++;
      next.id = list.id + "-option-" + suffix;
    }
    input.fsdsCursorObserver?.disconnect();
    input.setAttribute("aria-activedescendant", next.id);
    if (next.getRootNode() !== input.getRootNode() && "ariaActiveDescendantElement" in input) (input as HTMLElement & { ariaActiveDescendantElement: Element | null }).ariaActiveDescendantElement = next;
    const activeId = next.id;
    const observer = new MutationObserver(() => {
      candidates.length = 0;
      visit(list);
      if (next.id === activeId && list.isConnected && candidates.includes(next) && enabled(next)) return;
      observer.disconnect();
      input.removeAttribute("aria-activedescendant");
      delete input.fsdsCursorObserver;
    });
    const observe = (node: Node) => observer.observe(node, { childList: true, subtree: true, attributes: true, attributeFilter: ["aria-disabled", "disabled", "hidden", "inert", "class", "id", "role", "slot", "style"] });
    observe(list.parentElement ?? list);
    if (root instanceof ShadowRoot) observe(root.host);
    input.fsdsCursorObserver = observer;
    next.scrollIntoView?.({ block: "nearest", inline: "nearest" });
  };
  return {
    open: anchorToggle.open,
    setOpen: anchorToggle.setOpen,
    search,
    setSearch,
    anchorRef: anchorToggle.anchorRef,
    panelRef: anchorToggle.panelRef as RefObject<HTMLDivElement | null>,
    handleInputKeydown,
    renderInPortal: portal.render,
  };
}
// @generated:end

// @custom:start trailing

// @custom:end
