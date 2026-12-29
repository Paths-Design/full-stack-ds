import { createDateGrid, type DateGridOptions } from "./date/date-grid.js";
import { createWeekdayFit, displayWeekdays } from "./date/weekday-fit.js";

/**
 * Svelte binding for the date-grid core: the grid is derived from the
 * options and the core's focus version, and focus follows a keyboard move
 * or a selection in an effect, which runs after the DOM reflects it.
 */
export function createReactiveDateGrid(options: () => DateGridOptions) {
  const dateGrid = createDateGrid();
  let version = $state(0);
  const unsubscribe = dateGrid.subscribe(() => { version = dateGrid.version; });
  const state = $derived.by(() => {
    void version;
    return dateGrid.sync(options());
  });
  let narrow = $state(false);
  const fit = createWeekdayFit(next => { narrow = next; });
  const displayed = $derived(displayWeekdays(state, options().locale, narrow));
  $effect(() => {
    dateGrid.afterRender();
    fit.afterRender(state);
  });
  $effect(() => () => { fit.destroy(); unsubscribe(); });
  return {
    attachGrid(element: HTMLElement) {
      fit.bindGrid(element);
      return { destroy: () => fit.bindGrid(undefined) };
    },
    get state() { return displayed; },
    previous: dateGrid.previous,
    next: dateGrid.next,
    select: dateGrid.select,
    keydown: dateGrid.keydown,
  };
}
