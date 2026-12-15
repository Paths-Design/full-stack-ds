import { compile } from "./validate.mjs";

// JavaScriptCore and both browsers run this exact state transition. Incoming text
// is always data. Only the bundled runtime itself is executable.
export function createRuntime(initial) {
  let source = JSON.parse(initial);
  let view = compile(source);
  return function dispatch(action, raw) {
    let next = source;
    if (action === "replace") {
      const input = JSON.parse(raw);
      if (Array.isArray(input)) next = { ...source, items: input };
      else if (input && Object.keys(input).length === 2 && Object.hasOwn(input, "items") && Object.hasOwn(input, "collection")) {
        next = { ...source, items: input.items, collection: input.collection };
      } else if (input && Object.hasOwn(input, "header") && !Object.hasOwn(input, "pages") && !Object.hasOwn(input, "detail")) {
        next = { ...input, pages: source.pages, detail: source.detail };
      } else next = input;
      // A retained filter must not hide invalid records or a broken destination.
      compile(next);
    } else if (action === "reset") next = JSON.parse(initial);
    else if (action === "read") return view;
    else if (!["sort", "filter"].includes(action)) throw Error("Unsupported action");
    const candidate = compile(next, action === "reset" ? {} : { ...view.selection, action });
    source = next;
    view = candidate;
    return view;
  };
}
export { validateResolved } from "./validate.mjs";

test("offline shell reload retains the currently installed file templates", () => {
  const dispatch = createRuntime(JSON.stringify(source));
  const { pages, detail, ...shell } = structuredClone(source);
  shell.items[0].name = "New trail";
  const updated = dispatch("replace", JSON.stringify(shell));
  assert.match(JSON.stringify(updated.pages[0]), /New trail/);
  assert.match(JSON.stringify(updated.pages.find(page => page.name === "trail-fern")), /New trail/);
  assert.throws(() => dispatch("replace", JSON.stringify({ ...shell, detail })));
  assert.equal(dispatch("read"), updated);
});
