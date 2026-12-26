// @generated:start imports
import { createControllableState } from "../../primitives/index.js";
// @generated:end

// @custom:start imports

// @custom:end

// @generated:start types
export interface UseToastOptions {
  open?: () => boolean | undefined;
  onOpenChange?: () => ((value: boolean) => void) | undefined;
}

export interface UseToastResult {
  readonly open: boolean;
  setOpen(next: boolean): void;
  handleItemKeydown: (event: KeyboardEvent) => void;
}
// @generated:end

// @custom:start types

// @custom:end

// @generated:start hook
export function useToast(opts: UseToastOptions = {}): UseToastResult {
  const openState = createControllableState<boolean>({
    controlled: opts.open,
    defaultValue: false,
    onChange: (v) => opts.onOpenChange?.()?.(v),
  });

  function handleItemKeydown(event: KeyboardEvent): void {
    if (event.key !== "Escape" || event.defaultPrevented || event.isComposing || event.repeat) return;
    if (!event.currentTarget || !event.composedPath().includes(event.currentTarget)) return;
    const target = event.target;
    if (!(target instanceof Element) || target !== (target.getRootNode() as Document | ShadowRoot).activeElement) return;
    event.preventDefault();
    event.stopPropagation();
    openState.set(false);
  }

  return {
    get open() { return openState.value; },
    setOpen(v) { openState.set(v); },
    handleItemKeydown,
  };
}
// @generated:end

// @custom:start trailing

// @custom:end
