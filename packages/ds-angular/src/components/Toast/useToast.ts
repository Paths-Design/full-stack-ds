// @generated:start imports
import { type DestroyRef, type Signal } from "@angular/core";
import { createControllableState } from "../../primitives/index.js";
// @generated:end

// @custom:start imports

// @custom:end

// @generated:start types
export interface UseToastOptions {
  open?: () => boolean | undefined;
  onOpenChange?: (value: boolean) => void;
  destroyRef: DestroyRef;
}

export interface UseToastResult {
  open: Signal<boolean>;
  setOpen: (next: boolean) => void;
  handleItemKeydown: (event: KeyboardEvent) => void;
}
// @generated:end

// @custom:start types

// @custom:end

// @generated:start hook
export function useToast(options: UseToastOptions): UseToastResult {
  const { value: open, set: setOpen } = createControllableState<boolean>({
    controlled: options.open,
    defaultValue: false,
    onChange: options.onOpenChange,
  });

  function handleItemKeydown(event: KeyboardEvent): void {
    if (event.key !== "Escape" || event.defaultPrevented || event.isComposing || event.repeat) return;
    if (!event.currentTarget || !event.composedPath().includes(event.currentTarget)) return;
    const target = event.target;
    if (!(target instanceof Element) || target !== (target.getRootNode() as Document | ShadowRoot).activeElement) return;
    event.preventDefault();
    event.stopPropagation();
    setOpen(false);
  }

  return {
    open,
    setOpen,
    handleItemKeydown,
  };
}
// @generated:end

// @custom:start trailing

// @custom:end
