import type { ReactiveControllerHost } from 'lit';
import { ControllableStateController } from './ControllableStateController.js';

export interface AnchorToggleOptions {
  open?: () => boolean | undefined;
  defaultOpen?: boolean;
  closeOnEscape?: boolean;
  getAnchor?: () => HTMLElement | undefined;
  getPanel?: () => HTMLElement | undefined;
  onOpenChange?: (value: boolean) => void;
}

/**
 * ReactiveController that manages anchor-anchored toggle panels
 * (e.g. dropdowns, popovers). Handles Escape-to-close and
 * outside-click-to-close, wiring listeners on connect/disconnect.
 *
 * Set `anchorEl` and `panelEl` after the first render to enable
 * focus-return and outside-click detection.
 */
export class AnchorToggleController {
  private state: ControllableStateController<boolean>;
  anchorEl: HTMLElement | null = null;
  panelEl: HTMLElement | null = null;
  private readonly opts: AnchorToggleOptions;

  constructor(host: ReactiveControllerHost & EventTarget, opts: AnchorToggleOptions = {}) {
    this.opts = opts;
    this.state = new ControllableStateController(host, {
      controlled: opts.open,
      defaultValue: opts.defaultOpen ?? false,
      onChange: opts.onOpenChange,
    });
    host.addController(this);
  }

  get open(): boolean { return this.state.value; }
  setOpen(value: boolean) { this.state.set(value); }

  private _onKeydown = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && this.open) {
      this.setOpen(false);
      (this.opts.getAnchor?.() ?? this.anchorEl)?.focus();
    }
  };

  private _onPointerDown = (e: PointerEvent) => {
    if (!this.open) return;
    const panel = this.opts.getPanel?.() ?? this.panelEl;
    const anchor = this.opts.getAnchor?.() ?? this.anchorEl;
    if (!panel || !anchor) return;
    // The document sees a shadow host as event.target. The composed path
    // includes the actual anchor and panel for an interaction inside either.
    const path = e.composedPath();
    if (!path.includes(panel) && !path.includes(anchor)) this.setOpen(false);
  };

  hostConnected() {
    if (this.opts.closeOnEscape !== false) document.addEventListener('keydown', this._onKeydown);
    document.addEventListener('pointerdown', this._onPointerDown);
  }

  hostDisconnected() {
    document.removeEventListener('keydown', this._onKeydown);
    document.removeEventListener('pointerdown', this._onPointerDown);
  }
}
