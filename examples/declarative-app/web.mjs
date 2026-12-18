/* global __APP_DOCUMENT__ */
import { createRuntime } from "./runtime.mjs";

export function webSession(notify, starters, preview) {
  const initial = preview ? JSON.stringify(preview.source)
    : new TextDecoder().decode(Uint8Array.from(atob(__APP_DOCUMENT__), char => char.charCodeAt(0)));
  let dispatch = createRuntime(initial, starters);
  let resetSource = initial;
  let app = dispatch("read");
  let current = preview?.page ?? app.start;
  let mode = preview?.mode ?? "day";
  let status = "";
  let generation = 0;
  let timer;
  // Keep text and switch state separate across full-document reloads, as in SwiftUI.
  const values = new Map();
  const flags = new Map();

  function publish() {
    const palette = app.themes[mode];
    const style = Object.fromEntries(Object.entries(palette).map(([key, value]) => ["--" + key, value]));
    for (const [key, value] of Object.entries(app.layout)) style["--trail-" + key] = value + "px";
    const page = app.pages.find(page => page.name === current) ?? app.pages.find(page => page.name === app.start);
    current = page.name;
    if (!preview) document.title = app.title;
    notify({ current, mode, status, style, palette, layout: app.layout, tree: page.tree, values, flags,
      scene: "data:image/svg+xml;charset=utf-8," + encodeURIComponent(app.artwork[mode]) });
  }

  function stop() {
    generation++;
    clearTimeout(timer);
  }

  async function follow(handle, watch) {
    stop();
    const token = generation;
    let last;
    async function refresh() {
      try {
        const file = await handle.getFile();
        if (file.size > 2097152) throw Error("File exceeds 2 MiB");
        const raw = new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer());
        if (token !== generation) return;
        if (last !== raw) {
          app = dispatch("replace", raw);
          last = raw;
          status = (watch ? "Watching " : "Loaded ") + file.name;
          publish();
        }
      } catch {
        if (token !== generation) return;
        last = undefined;
        const message = "Cannot load JSON. Keeping the previous view.";
        if (status !== message) { status = message; publish(); }
      }
      if (watch && token === generation) timer = setTimeout(refresh, 800);
    }
    await refresh();
  }

  const input = document.createElement("input");
  input.type = "file";
  input.accept = ".json,application/json";
  input.hidden = true;
  if (!preview) document.body.append(input);
  input.onchange = () => {
    const file = input.files[0];
    if (file) follow({ getFile: () => file }, false);
    input.value = "";
  };

  async function open() {
    if (preview) {
      status = "Open JSON is available in the built app. Preview uses the current draft.";
      return publish();
    }
    if (!window.showOpenFilePicker) return input.click();
    try {
      const [handle] = await window.showOpenFilePicker({
        types: [{ description: "Trailbook JSON", accept: { "application/json": [".json"] } }],
      });
      await follow(handle, true);
    } catch (error) {
      if (error.name !== "AbortError") input.click();
    }
  }

  function update(name, value) {
    const store = typeof value === "boolean" ? flags : values;
    store.set(name, value);
    publish();
  }

  function activate(body) {
    if (body.action === "none") return;
    if (body.action === "open") return open();
    if (body.action === "theme") mode = mode === "day" ? "night" : "day";
    else if (body.action) {
      if (body.action === "reset") {
        stop();
        status = "";
        if (preview) dispatch = createRuntime(resetSource, starters);
      }
      app = dispatch(body.action);
    } else {
      for (const [key, value] of Object.entries(body.set ?? {})) values.set(key, value);
      current = body.goto;
      if (preview) preview.navigate();
      else {
        document.querySelector("main").focus();
        window.scrollTo(0, 0);
      }
    }
    publish();
  }
  publish();
  // Designer replaces only the admitted source. The running session owns
  // the active route, theme, collection selection and temporary form values.
  function reload(source) {
    const raw = JSON.stringify(source);
    app = dispatch("replace", raw);
    resetSource = raw;
    publish();
  }
  return preview ? { activate, update, reload } : { activate, update };
}
