// @generated:start imports
import { type KeyboardEvent as ReactKeyboardEvent, type ReactNode, type RefObject, useCallback, useRef } from "react";
import { useControllableState, usePortal } from "../../primitives/hooks";
// @generated:end

// @custom:start imports

// @custom:end

// @generated:start types
export interface UseToastOptions {
  /** Controlled "open" value. */
  open?: boolean;
  /** Called when "open" changes. */
  onOpenChange?: (value: boolean) => void;
}

export interface UseToastResult {
  open: boolean;
  setOpen: (next: boolean) => void;
  panelRef: RefObject<HTMLDivElement | null>;
  renderInPortal: (node: ReactNode) => ReactNode;
  handleItemKeydown: (event: ReactKeyboardEvent<HTMLElement>) => void;
}
// @generated:end

// @custom:start types

// @custom:end

// @generated:start hook
export function useToast(options: UseToastOptions = {}): UseToastResult {
  const [open, setOpen] = useControllableState<boolean>({
    controlled: options.open,
    defaultValue: false,
    onChange: options.onOpenChange,
  });

  const panelRef = useRef<HTMLDivElement>(null);
  const portal = usePortal({
    enabled: true,
  });

  const handleItemKeydown = useCallback((event: ReactKeyboardEvent<HTMLElement>): void => {
    if (event.key !== "Escape" || event.defaultPrevented || event.nativeEvent.isComposing || event.repeat) return;
    if (!event.currentTarget || !event.nativeEvent.composedPath().includes(event.currentTarget)) return;
    const target = event.target;
    if (!(target instanceof Element) || target !== (target.getRootNode() as Document | ShadowRoot).activeElement) return;
    event.preventDefault();
    event.stopPropagation();
    setOpen(false);
  }, [setOpen]);
  return {
    open,
    setOpen,
    panelRef,
    handleItemKeydown,
    renderInPortal: portal.render,
  };
}
// @generated:end

// @custom:start trailing

// @custom:end
