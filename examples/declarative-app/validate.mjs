import assert from "node:assert/strict";

function shape(object, keys, path) {
  assert(object && typeof object === "object" && !Array.isArray(object), path);
  assert.deepEqual(Object.keys(object).sort(), keys.split(" ").filter(Boolean).sort(), path);
}

function text(value, path) {
  assert(typeof value === "string" && value.trim(), path);
}

function choice(value, choices, path) {
  assert(choices.includes(value), path);
}

// The admitted subset is deliberately the intersection of the two adapters.
export function validate(app) {
  shape(app, "title start pages", "app");
  text(app.title, "title");
  assert(Array.isArray(app.pages), "pages");
  const routes = new Map();
  const fields = new Map();
  for (const { name } of app.pages) {
    text(name, "page.name");
    assert(/^[a-z][a-z0-9-]*$/.test(name), "page identifier");
    assert(!routes.has(name), "duplicate page " + name);
    routes.set(name, new Set());
  }
  assert(routes.has(app.start), "unknown start");

  for (const page of app.pages) {
    shape(page, "name description tree", page.name);
    text(page.description, page.name + ".description");
    const seen = new Set();

    function visit(node, path, controlName) {
      const [ref] = Object.keys(node);
      shape(node, ref, path);
      const body = node[ref];
      const here = path + "." + ref;
      const props = body.props;
      if (controlName) {
        choice(ref, ["fsds.Input", "fsds.Switch"], here);
        assert.equal(props.name, controlName, here);
        const signature = [ref, props.defaultChecked];
        if (fields.has(controlName)) assert.deepEqual(fields.get(controlName), signature, here);
        fields.set(controlName, signature);
      }
      switch (ref) {
        case "fsds.Stack":
          shape(body, "props", here);
          shape(props, "variant children", here);
          choice(props.variant, ["horizontal", "vertical"], here);
          assert(Array.isArray(props.children) && props.children.length, here);
          props.children.forEach((child, i) => visit(child, here + "[" + i + "]"));
          break;
        case "fsds.Text":
          shape(body, "props", here);
          shape(props, "variant size weight children", here);
          choice(props.variant, ["headline", "body", "caption"], here);
          choice(props.size, ["xl", "md", "sm"], here);
          choice(props.weight, ["semibold", "normal"], here);
          text(props.children, here);
          break;
        case "fsds.Button":
          shape(body, "props goto", here);
          shape(props, "variant children", here);
          choice(props.variant, ["primary", "secondary"], here);
          text(props.children, here);
          assert(routes.has(body.goto), here + " unknown destination");
          routes.get(page.name).add(body.goto);
          break;
        case "fsds.Field":
          shape(body, "props slots", here);
          shape(props, "name", here);
          text(props.name, here);
          assert(!seen.has(props.name), here + " duplicate field");
          seen.add(props.name);
          shape(body.slots, "label control", here);
          text(body.slots.label, here);
          visit(body.slots.control, here + ".control", props.name);
          break;
        case "fsds.Input":
          assert(controlName, here);
          shape(body, "props", here);
          shape(props, "name placeholder", here);
          text(props.placeholder, here);
          break;
        case "fsds.Switch":
          assert(controlName, here);
          shape(body, "props", here);
          shape(props, "name defaultChecked", here);
          assert.equal(typeof props.defaultChecked, "boolean", here);
          break;
        case "fsds.Divider":
          shape(body, "", here);
          break;
        default:
          throw new Error("unsupported " + here);
      }
    }
    visit(page.tree, page.name);
  }
  const reachable = new Set([app.start]);
  for (const name of reachable) {
    for (const target of routes.get(name)) reachable.add(target);
  }
  assert.equal(reachable.size, routes.size, "unreachable page");
}
