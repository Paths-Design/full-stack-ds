import { compile } from "./validate.mjs";

// JavaScriptCore and both browsers run this exact state transition. Incoming text
// is always data. Only the bundled runtime itself is executable.
export function createRuntime(initial, starters) {
  let source = JSON.parse(initial);
  let view = compile(source, {}, starters);
  return function dispatch(action, raw) {
    let next = source;
    if (action === "replace") {
      const input = JSON.parse(raw);
      if (Array.isArray(input)) next = { ...source, items: input };
      else if (input && Object.keys(input).length === 2 && Object.hasOwn(input, "items") && Object.hasOwn(input, "collection")) {
        next = { ...source, items: input.items, collection: input.collection };
      } else if (input && Object.hasOwn(input, "header") && !Object.hasOwn(input, "pages") && !Object.hasOwn(input, "detail")) {
        next = { ...input, pages: source.pages, detail: source.detail, ...(source.related && { related:source.related }) };
      } else next = input;
      // A retained filter must not hide invalid records or a broken destination.
      compile(next, {}, starters);
    } else if (action === "reset") next = JSON.parse(initial);
    else if (action === "read") return view;
    else if (!["sort", "filter"].includes(action)) throw Error("Unsupported action");
    const candidate = compile(next, action === "reset" ? {} : { ...view.selection, action }, starters);
    source = next;
    view = candidate;
    return view;
  };
}
export { validateResolved } from "./validate.mjs";
