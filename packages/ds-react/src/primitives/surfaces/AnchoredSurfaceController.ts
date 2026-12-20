import { bindInteractionEvents } from "../interaction.js";
import {
  SurfaceController,
  type SurfaceDismissalMode,
  type SurfaceOpenTrigger,
} from "./SurfaceController";

export interface AnchoredSurfaceControllerOptions {
  isOpen: () => boolean;
  setOpen: (next: boolean) => void;
  /** Anchor-element interactions that open the surface. */
  openTriggers: readonly SurfaceOpenTrigger[];
  /** Dismissal modes that close the surface. */
  dismissal: readonly SurfaceDismissalMode[];
  /** When true, opening is suppressed (the trigger renders but the
   *  surface stays closed regardless of interaction). */
  disabled?: () => boolean;
  /**
   * When true, the controller does NOT install anchor-side DOM
   * listeners (pointerenter/leave, focus/blur, click). The host
   * component (asChild path) composes those as React handlers and
   * dispatches into `setOpen` itself. The controller still installs
   * document-level dismissal (Escape) and content-level pointer-leave
   * grace listeners. The anchor node is still tracked for ARIA
   * queries and content↔anchor grace-path checks.
   *
   * Default false (F-2A default-host behavior).
   */
  handlerMode?: boolean;
}

/**
 * Concrete controller for anchored surfaces (Tooltip, Popover, Menu,
 * Select). Wires `openTriggers` and `dismissal` from contract IR onto
 * the anchor/content DOM nodes. Pure listener wiring; no positioning.
 *
 * Listeners live on `document` for global events (Escape) and on the
 * anchor/content nodes for local events (pointer-enter/leave, focus).
 * Re-mounted whenever `openTriggers` or `dismissal` change.
 */
export class AnchoredSurfaceController extends SurfaceController {
  private listenerCleanups: Array<() => void> = [];
  // A physical press owns the focusout until release even when a consumer
  // runs a slow mousedown handler. A buttonless event has only a short grace.
  private press: "inside" | "dismissed" | undefined;
  private lastInsidePointerdownAt = -Infinity;
  private static readonly POINTER_GRACE_MS = 50;
  private generation = 0;

  private readonly endPress = () => {
    this.press = undefined;
    this.lastInsidePointerdownAt = -Infinity;
  };

  constructor(private readonly anchoredOptions: AnchoredSurfaceControllerOptions) {
    super({
      isOpen: anchoredOptions.isOpen,
      setOpen: anchoredOptions.setOpen,
    });
  }

  mount(): void {
    // A ref or options change can rebind listeners between mousedown and
    // focusout. Keep the physical press as long as blur remains enabled.
    this.detachListeners();
    if (!this.anchoredOptions.dismissal.includes("blur")) this.endPress();
    if (!this.anchoredOptions.handlerMode) {
      this.installOpenTriggers();
    }
    this.installDismissal();
  }

  unmount(): void {
    this.endPress();
    this.detachListeners();
  }

  private detachListeners(): void {
    this.generation++;
    for (const cleanup of this.listenerCleanups) cleanup();
    this.listenerCleanups = [];
  }

  private isDisabled(): boolean {
    return this.anchoredOptions.disabled?.() === true;
  }

  /**
   * Returns true when `node` is part of the registered surface
   * boundary (anchor ∪ content). Used by boundary-semantic dismissal
   * predicates: `blur` (focus leaving the surface), `pointer-leave`
   * (grace path), and `outside-click`. The surface boundary is what
   * the substrate considers "inside the surface" — focus or pointer
   * movement that stays within it must NOT trigger dismissal.
   */
  private isInsideSurface(node: EventTarget | null): boolean {
    if (!(node instanceof Node)) return false;
    const anchor = this.anchor;
    const content = this.content;
    return Boolean(
      (anchor && anchor.contains(node)) || (content && content.contains(node)),
    );
  }

  /** Native focusout and adopted React onBlur use the same surface boundary. */
  handleFocusOut(next: EventTarget | null): void {
    const options = this.anchoredOptions;
    if (!options.isOpen() || this.press === "dismissed") return;
    if (next !== null) {
      if (!this.isInsideSurface(next)) options.setOpen(false);
      return;
    }
    const generation = this.generation;
    const inside = this.press === "inside";
    queueMicrotask(() => {
      if (generation !== this.generation || !options.isOpen() || inside) return;
      if (this.isInsideSurface(document.activeElement)) return;
      if (Date.now() - this.lastInsidePointerdownAt < AnchoredSurfaceController.POINTER_GRACE_MS) return;
      options.setOpen(false);
    });
  }

  private installOpenTriggers(): void {
    const anchor = this.anchor;
    if (!anchor) return;
    const triggers = this.anchoredOptions.openTriggers;
    const open = () => {
      if (this.isDisabled()) return;
      this.anchoredOptions.setOpen(true);
    };
    const toggle = () => {
      if (this.isDisabled()) return;
      this.anchoredOptions.setOpen(!this.anchoredOptions.isOpen());
    };

    this.listenerCleanups.push(bindInteractionEvents(anchor, {
      pointerenter: triggers.includes("hover") ? open : undefined,
      focus: triggers.includes("focus") ? open : undefined,
      click: triggers.includes("click") ? toggle : undefined,
    }));
  }

  private installDismissal(): void {
    const anchor = this.anchor;
    const content = this.content;
    const dismissal = this.anchoredOptions.dismissal;
    const close = () => this.anchoredOptions.setOpen(false);
    const handlerMode = this.anchoredOptions.handlerMode === true;

    if (dismissal.includes("escape")) {
      const onKey = (e: KeyboardEvent) => {
        if (!this.anchoredOptions.isOpen()) return;
        if (e.key === "Escape") {
          e.stopPropagation();
          close();
        }
      };
      document.addEventListener("keydown", onKey);
      this.listenerCleanups.push(() =>
        document.removeEventListener("keydown", onKey),
      );
    }

    // `blur` is boundary semantics: dismiss when focus leaves the
    // anchor ∪ content surface. We listen via `focusout` (which
    // bubbles, unlike `blur`) so a single listener on the content
    // host catches focus leaving any descendant. The substrate
    // installs on both anchor and content; in handler-mode the
    // anchor side is skipped because the asChild host owns the
    // consumer-facing React onBlur and would otherwise double-fire.
    // Content is always controlled (never adopted in F-2B), so the
    // content listener installs unconditionally. The boundary
    // predicate `isInsideSurface` is what makes this work for
    // interactive content (Popover) without regressing non-
    // interactive content (Tooltip): Tooltip content has no
    // focusable descendants, so the content listener never fires.
    if (dismissal.includes("blur")) {
      const onFocusOut = (event: FocusEvent) => this.handleFocusOut(event.relatedTarget);
      if (anchor && !handlerMode) {
        anchor.addEventListener("focusout", onFocusOut);
        this.listenerCleanups.push(() =>
          anchor.removeEventListener("focusout", onFocusOut),
        );
      }
      if (content) {
        content.addEventListener("focusout", onFocusOut);
        this.listenerCleanups.push(() =>
          content.removeEventListener("focusout", onFocusOut),
        );
      }
    }

    if (!handlerMode && dismissal.includes("pointer-leave") && anchor) {
      const onAnchorLeave = (e: PointerEvent) => {
        const next = e.relatedTarget as Node | null;
        if (next && content && content.contains(next)) return;
        close();
      };
      anchor.addEventListener("pointerleave", onAnchorLeave);
      this.listenerCleanups.push(() =>
        anchor.removeEventListener("pointerleave", onAnchorLeave),
      );
    }

    // Content-side pointer-leave grace listener installs in both modes
    // because the content is always owned by Tooltip.Content (never
    // adopted from the consumer in F-2B).
    if (dismissal.includes("pointer-leave") && content) {
      const onContentLeave = (e: PointerEvent) => {
        const next = e.relatedTarget as Node | null;
        if (next && anchor && anchor.contains(next)) return;
        close();
      };
      content.addEventListener("pointerleave", onContentLeave);
      this.listenerCleanups.push(() =>
        content.removeEventListener("pointerleave", onContentLeave),
      );
    }

    if (dismissal.includes("outside-click") && (anchor || content)) {
      const onPointer = (e: MouseEvent) => {
        if (!this.anchoredOptions.isOpen()) return;
        if (this.isInsideSurface(e.target)) return;
        // A controlled consumer can keep the surface mounted. The focusout
        // caused by this same press must not dispatch another close request.
        if (e.buttons && dismissal.includes("blur")) this.press = "dismissed";
        close();
      };
      document.addEventListener("mousedown", onPointer);
      this.listenerCleanups.push(() =>
        document.removeEventListener("mousedown", onPointer),
      );
    }

    if (dismissal.includes("blur")) {
      const onPress = (event: MouseEvent) => {
        this.endPress();
        if (!this.isInsideSurface(event.target)) return;
        if (event.buttons) this.press = "inside";
        else this.lastInsidePointerdownAt = Date.now();
      };
      document.addEventListener("mousedown", onPress, true);
      const endings = ["mouseup", "pointercancel", "keydown"] as const;
      for (const name of endings) document.addEventListener(name, this.endPress, true);
      window.addEventListener("blur", this.endPress);
      this.listenerCleanups.push(() => {
        document.removeEventListener("mousedown", onPress, true);
        for (const name of endings) document.removeEventListener(name, this.endPress, true);
        window.removeEventListener("blur", this.endPress);
      });
    }
  }
}
