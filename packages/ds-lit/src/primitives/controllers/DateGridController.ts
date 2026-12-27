import type { ReactiveController, ReactiveControllerHost } from "lit";
import { createDateGrid, type DateGridDay, type DateGridKeyEvent, type DateGridOptions } from "../date/date-grid.js";
import { createWeekdayFit, displayWeekdays } from "../date/weekday-fit.js";

/**
 * Lit binding for the date-grid core: derives the grid before each render,
 * requests an update when the focused day moves, and lets focus follow a
 * keyboard move or a selection once the update has rendered.
 */
export class DateGridController implements ReactiveController {
  private dateGrid = createDateGrid();
  private narrow = false;
  private fit = createWeekdayFit(next => { this.narrow = next; this.host.requestUpdate(); });
  bindGrid = this.fit.bindGrid;
  private unsubscribe?: () => void;
  constructor(private host: ReactiveControllerHost, private options: () => DateGridOptions) { host.addController(this); }
  hostConnected() {
    this.unsubscribe = this.dateGrid.subscribe(() => this.host.requestUpdate());
    // Rehydrate measurement state after a detach, even without a prop change.
    this.host.requestUpdate();
  }
  hostUpdate() { this.dateGrid.sync(this.options()); }
  hostUpdated() { this.dateGrid.afterRender(); this.fit.afterRender(this.dateGrid.state); }
  hostDisconnected() { this.fit.destroy(); this.unsubscribe?.(); }
  get state() { return displayWeekdays(this.dateGrid.state, this.options().locale, this.narrow); }
  previous = () => this.dateGrid.previous();
  next = () => this.dateGrid.next();
  select = (day: DateGridDay) => this.dateGrid.select(day);
  keydown = (event: DateGridKeyEvent) => this.dateGrid.keydown(event);
}
