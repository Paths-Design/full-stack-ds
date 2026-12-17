import type { IntervalOutput } from "../../../packages/ds-codegen/src/analytical/interval-projection.js";

function element<K extends keyof HTMLElementTagNameMap>(tag: K, text = "") {
  const el = document.createElement(tag);
  el.textContent = text;
  return el;
}

/** The browser only positions carried extents and displays the selected text.
 * No source rows, closure rules or density calculator enter this module. */
export function renderIntervals(host: HTMLElement, outputs: IntervalOutput[]) {
  host.replaceChildren();
  for (const output of outputs) {
    if (output.kind === "unavailable") {
      host.append(element("p", output.reason));
      continue;
    }
    if (output.kind === "readback") {
      const table = element("table");
      table.append(element("caption", "Interval observations"));
      const header = table.createTHead().insertRow();
      for (const column of output.columns) header.append(element("th", column));
      const body = table.createTBody();
      for (const row of output.rows) {
        const tr = body.insertRow();
        tr.tabIndex = 0;
        for (const cell of row) tr.append(element("td", cell));
      }
      host.append(table);
      continue;
    }
    const figure = element("figure");
    figure.append(element("figcaption",output.label + " · " + output.scaleY + " px per unit"));
    const plot = element("div");
    plot.className = "plot";
    const width = Math.max(...output.bars.map(bar => bar.left + bar.width));
    const height = Math.max(output.scaleY,...output.bars.map(bar => bar.height));
    plot.style.cssText = "position:relative;width:" + width + "px;height:" + height + "px";
    for (const b of output.bars) {
      const mark = element("div");
      mark.setAttribute("role","img");
      mark.title = b.interval + " · " + b.value + " " + output.label;
      mark.setAttribute("aria-label", mark.title);
      mark.style.cssText = "position:absolute;bottom:0;left:" + b.left + "px;width:" + b.width + "px;height:" + b.height + "px";
      plot.append(mark);
    }
    for (const b of output.bars) {
      const tick = element("span",String(b.lower));
      tick.className="tick";
      tick.style.left=b.left+"px";
      plot.append(tick);
    }
    const last = element("span",String(output.bars[output.bars.length-1].upper));
    last.className="tick";
    last.style.left=width+"px";
    plot.append(last);
    for (const value of [0, 0.5, 1]) {
      const label=element("span",String(value));
      label.className="level";
      label.style.bottom=value*output.scaleY+"px";
      plot.append(label);
    }
    figure.append(plot,element("div",output.domainUnit + " · " + output.scaleX + " px per unit"));
    const labels = element("ul");
    for (const bar of output.bars) labels.append(element("li",bar.interval + " · " + bar.value + " " + output.label));
    figure.append(labels);
    host.append(figure);
    // CSS can clamp valid finite extents. Preserve an independently selected
    // table but never show a distorted metric or silently invent a fallback.
    const box = plot.getBoundingClientRect();
    const marks = plot.querySelectorAll<HTMLElement>("[role=img]");
    const conforms = output.bars.every((bar,i) => {
      const m = marks[i].getBoundingClientRect();
      return Math.abs(m.left-box.left-bar.left)<0.025 && Math.abs(m.bottom-box.bottom)<0.025 &&
        Math.abs(m.width-bar.width)<0.025 && Math.abs(m.height-bar.height)<0.025 &&
        m.width>0 && (bar.value===0 ? m.height===0 : m.height>0);
    });
    if (!conforms) figure.replaceWith(element("p","Metric extent unavailable"));
  }
  if (!outputs.length) host.append(element("p","No selected projection"));
}
