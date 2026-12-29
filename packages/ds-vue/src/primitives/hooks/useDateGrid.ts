import { computed, onBeforeUnmount, onMounted, onUpdated, shallowRef } from "vue";
import { createDateGrid, type DateGridOptions } from "../date/date-grid.js";
import { createWeekdayFit, displayWeekdays } from "../date/weekday-fit.js";

/**
 * Vue binding for the date-grid core: the grid is a computed over the
 * options and the core's focus version, and focus follows a keyboard move
 * or a selection once the component has re-rendered.
 */
export function useDateGrid(options: () => DateGridOptions) {
  const dateGrid = createDateGrid();
  const version = shallowRef(0);
  const unsubscribe = dateGrid.subscribe(() => { version.value = dateGrid.version; });
  const state = computed(() => {
    void version.value;
    return dateGrid.sync(options());
  });
  const narrow = shallowRef(false);
  const fit = createWeekdayFit(next => { narrow.value = next; });
  const displayed = computed(() => displayWeekdays(state.value, options().locale, narrow.value));
  const afterRender = () => {
    dateGrid.afterRender();
    fit.afterRender(state.value);
  };
  onMounted(afterRender);
  onUpdated(afterRender);
  onBeforeUnmount(() => { fit.destroy(); unsubscribe(); });
  return {
    bindGrid: fit.bindGrid,
    get state() { return displayed.value; },
    previous: dateGrid.previous,
    next: dateGrid.next,
    select: dateGrid.select,
    keydown: dateGrid.keydown,
  };
}
