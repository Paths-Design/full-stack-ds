import type { DateGridState } from "./date-grid.js";

/** Project just the visible weekday labels. The core retains the actual short
 * forms for the next fit check, as well as full names and the selected days. */
export function displayWeekdays(state: DateGridState, locale: string | undefined, narrow: boolean): DateGridState {
  if (!narrow) return state;
  const options = { weekday: "narrow", calendar: "gregory" } as const;
  let formatter: Intl.DateTimeFormat;
  try {
    formatter = new Intl.DateTimeFormat(locale, options);
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    formatter = new Intl.DateTimeFormat(undefined, options);
  }
  const days = state.weeks[0]!.days;
  return { ...state, weekdays: state.weekdays.map((day, index) => ({
    ...day, short: formatter.format(days[index]!.date),
  })) };
}

const shortName = "data-fsds-weekday-short";
const px = (value: string) => Number.parseFloat(value) || 0;

/** Measure the unbroken short row in the grid's own document and font.
 * A hidden sizing box keeps the original intrinsic width while the visible
 * row is narrow, so a shrink-wrapped grid can grow again. */
export function createWeekdayFit(change: (narrow: boolean) => void) {
  let grid: HTMLElement | undefined;
  let current: DateGridState | undefined;
  let narrow = false;
  let schedule: (() => void) | undefined;
  let disconnect: (() => void) | undefined;

  function bindGrid(candidate: unknown) {
    const element = candidate as HTMLElement | null;
    const view = element?.ownerDocument?.defaultView;
    const next = view && element instanceof view.HTMLElement ? element : undefined;
    if (grid === next) return;
    disconnect?.();
    disconnect = schedule = undefined;
    grid = next;
    if (!next || !view?.requestAnimationFrame) return;
    const fonts = next.ownerDocument.fonts;
    let frame: number | undefined;
    let headers: HTMLElement[] = [];
    function enqueue() {
      if (frame === undefined && grid === next) frame = view!.requestAnimationFrame(measure);
    }
    const observer = view.ResizeObserver ? new view.ResizeObserver(enqueue) : undefined;
    // A fixed line height can hide inherited font-size changes from both
    // the grid and its headers. Observe an empty em box in the same font.
    const fontSize = next.ownerDocument.createElement("span");
    fontSize.setAttribute("aria-hidden", "true");
    Object.assign(fontSize.style, {
      position: "fixed", visibility: "hidden", width: "1em", height: "0",
      padding: "0", margin: "0", border: "0", inset: "0 auto auto 0",
    });
    observer?.observe(fontSize);
    const measure = () => {
      frame = undefined;
      if (!current || grid !== next || !next.isConnected || !next.getBoundingClientRect().width) return;
      const row = Array.from(next.querySelectorAll<HTMLElement>('[role="columnheader"]'))
        .filter(header => header.closest('[role="grid"]') === next);
      if (row.length !== current.weekdays.length) return;
      for (const header of headers) {
        if (!row.includes(header)) {
          observer?.unobserve(header);
          header.removeAttribute(shortName);
        }
      }
      const names = current.weekdays.map(day => day.short);
      row.forEach((header, index) => {
        if (!headers.includes(header)) observer?.observe(header);
        if (header.getAttribute(shortName) !== names[index]) header.setAttribute(shortName, names[index]!);
      });
      headers = row;
      if (observer && row[0] && fontSize.parentNode !== row[0]) row[0].append(fontSize);
      const probes = row.map((header, index) => {
        const probe = next.ownerDocument.createElement("span");
        probe.setAttribute("aria-hidden", "true");
        Object.assign(probe.style, {
          position: "fixed", visibility: "hidden", display: "inline-block", whiteSpace: "nowrap",
          width: "max-content", padding: "0", margin: "0", border: "0", inset: "0 auto auto 0",
        });
        probe.textContent = names[index]!;
        header.append(probe);
        return probe;
      });
      let needed: boolean;
      try {
        needed = row.some((header, index) => {
          const style = view.getComputedStyle(header);
          const available = header.getBoundingClientRect().width - px(style.paddingLeft) - px(style.paddingRight)
            - px(style.borderLeftWidth) - px(style.borderRightWidth);
          return probes[index]!.getBoundingClientRect().width > available + 0.02;
        });
      } finally {
        probes.forEach(probe => probe.remove());
      }
      if (narrow !== needed) {
        narrow = needed;
        change(needed);
      }
    };
    schedule = enqueue;
    observer?.observe(next);
    fonts?.addEventListener("loadingdone", enqueue);
    fonts?.addEventListener("loadingerror", enqueue);
    view.addEventListener("resize", enqueue);
    disconnect = () => {
      if (frame !== undefined) view.cancelAnimationFrame(frame);
      observer?.disconnect();
      fontSize.remove();
      fonts?.removeEventListener("loadingdone", enqueue);
      fonts?.removeEventListener("loadingerror", enqueue);
      view.removeEventListener("resize", enqueue);
      headers.forEach(header => header.removeAttribute(shortName));
    };
    enqueue();
  }

  return {
    bindGrid,
    afterRender(state: DateGridState) { current = state; schedule?.(); },
    destroy() { bindGrid(undefined); current = undefined; },
  };
}
