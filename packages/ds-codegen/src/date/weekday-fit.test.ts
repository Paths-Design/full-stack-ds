// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { createDateGrid } from "./date-grid.js";
import { createWeekdayFit, displayWeekdays } from "./weekday-fit.js";

function state(locale: string) {
  const value = new Date(2031, 1, 10);
  return createDateGrid().sync({ month: value, value, locale, onValueChange: vi.fn(), onMonthChange: vi.fn() });
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

describe("weekday row fit", () => {
  it.each(["sw-KE", "ar-EG", "de-DE", "vi-VN", "bad_locale"])("uses locale narrow forms without altering dates or full names for %s", locale => {
    const original = state(locale);
    const short = original.weekdays.map(item => item.short);
    const narrow = displayWeekdays(original, locale, true);
    const names = new Intl.DateTimeFormat(locale === "bad_locale" ? undefined : locale, { weekday: "narrow" });
    expect(narrow.weekdays.map(item => item.short)).toEqual(original.weeks[0]!.days.map(day => names.format(day.date)));
    expect(narrow.weekdays.map(item => item.long)).toEqual(original.weekdays.map(item => item.long));
    expect(narrow.weeks).toBe(original.weeks);
    expect(displayWeekdays(original, locale, false)).toBe(original);
    expect(original.weekdays.map(item => item.short)).toEqual(short);
  });

  it("switches the whole row on one long name, restores from the original widths and cleans up", () => {
    const original = state("sw-KE");
    const grid = document.createElement("div");
    grid.setAttribute("role", "grid");
    const headers = original.weekdays.map(day => {
      const el = document.createElement("div");
      el.setAttribute("role", "columnheader");
      el.textContent = day.short;
      grid.append(el);
      return el;
    });
    document.body.append(grid);
    let size = 40;
    let resize!: () => void;
    const disconnect = vi.fn();
    vi.stubGlobal("ResizeObserver", class {
      constructor(callback: () => void) { resize = callback; }
      observe() {}
      disconnect = disconnect;
    });
    let frame: FrameRequestCallback | undefined;
    vi.spyOn(window, "requestAnimationFrame").mockImplementation(fn => { frame = fn; return 1; });
    const cancel = vi.spyOn(window, "cancelAnimationFrame").mockImplementation(() => { frame = undefined; });
    const wideName = original.weekdays[3]!.short;
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function(this: HTMLElement) {
      const width = this.tagName === "SPAN" ? (this.textContent === wideName ? 52 : 30) : size;
      return { width } as DOMRect;
    });
    const changes: boolean[] = [];
    const fit = createWeekdayFit(next => changes.push(next));
    fit.bindGrid(grid);
    fit.afterRender(original);
    frame!(0);
    expect(changes).toEqual([true]);
    const em = headers[0]!.querySelector("span")!;
    expect(Array.from(grid.querySelectorAll("span"))).toEqual([em]);
    expect(em.style.width).toBe("1em");
    expect(em.getAttribute("aria-hidden")).toBe("true");
    expect(em.textContent).toBe("");
    headers.forEach(el => { el.textContent = "J"; });
    resize();
    frame!(1);
    expect(changes).toEqual([true]);
    expect(headers[0]!.querySelector("span")).toBe(em);
    size = 52;
    resize();
    frame!(2);
    expect(changes).toEqual([true, false]);
    resize();
    fit.destroy();
    expect(disconnect).toHaveBeenCalledOnce();
    expect(cancel).toHaveBeenCalledWith(1);
    expect(grid.querySelector("[data-fsds-weekday-short]")).toBeNull();
    expect(grid.querySelector("span")).toBeNull();
    window.dispatchEvent(new Event("resize"));
    expect(frame).toBeUndefined();
  });
});
