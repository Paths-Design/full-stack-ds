import { existsSync, readFileSync } from "node:fs";
import { usageName } from "./validate.mjs";
import { fileURLToPath } from "node:url";

const read = path => readFileSync(new URL(path,import.meta.url),"utf8");
const corpus = "../../packages/ds-contracts/components/";
const targets = "../../fsds.targets.json";
// Target registration alone doesn't imply the application can bind a channel.
const adapters = ["Text","Button","Field","Input","Switch","Divider","Dialog","Progress","Toast"];

export function compositionRegistry(load = name => JSON.parse(read(corpus+name+"/"+name+".contract.json")),
  registry = JSON.parse(read(targets))) {
  const components = {};
  for (const name of adapters) {
    const spec = load(name);
    const members = ["designed","constrained","styled"].flatMap(key=>spec.props[key]?.members ?? []);
    const props = {};
    for (const member of members) {
      const ref = member.propType?.to ?? member.type;
      props[member.name] = { values:spec.types?.[ref]?.values ?? spec.variants?.[member.name], default:member.default };
    }
    const available = registry.targets.filter(t=> !t.components || t.components.includes(name)).map(t=>t.id);
    components[name] = {props,slots:Object.keys(spec.slots ?? {}),available};
  }
  const example = read(corpus+"Dialog/Dialog.usage.jsonl").trim().split("\n")
    .map(line=>JSON.parse(line)).find(example=>example.name==="default");
  if (!example) throw Error("Missing Dialog.usage.jsonl default example");
  return {components,dialog:example};
}

// Packaged servers carry the same projection. In a checkout validate against
// current contracts, including JSON-only changes before the next bundle.
export const registry = existsSync(new URL(targets,import.meta.url))
  ? compositionRegistry() : JSON.parse(read("dist/composition.json"));

export function admit(tree, path, index=registry, starters) {
  if (!tree || typeof tree !== "object") return;
  for (const [key,body] of Object.entries(tree)) {
    const at = path+"."+key;
    if (key.startsWith("fsds.") && key!=="fsds.Stack") {
      if (usageName(key, body, starters)) continue;
      const name = key.slice(5);
      const spec = index.components[name];
      const origin = "packages/ds-contracts/components/"+name+"/"+name+".contract.json";
      if (!spec) throw Error("APP_UNSUPPORTED_COMPONENT "+at+" "+origin);
      for (const target of ["vue","svelte","swiftui"]) {
        if (!spec.available.includes(target)) throw Error("APP_UNSUPPORTED_TARGET "+target+" "+at+" "+origin);
      }
      for (const [prop,value] of Object.entries(body?.props ?? {})) {
        if (prop==="children") continue;
        if (!Object.hasOwn(spec.props,prop)) throw Error("APP_UNSUPPORTED_PROP "+at+".props."+prop+" "+origin);
        const values = spec.props[prop].values;
        if (values && !values.includes(value)) throw Error("APP_UNSUPPORTED_VARIANT "+at+".props."+prop+
          " "+JSON.stringify(value)+" expected "+values.join(", ")+" "+origin);
      }
      for (const slot of Object.keys(body?.slots ?? {})) {
        if (!spec.slots.includes(slot)) throw Error("APP_UNSUPPORTED_SLOT "+at+".slots."+slot+" "+origin);
      }
    }
    admit(body,at,index,starters);
  }
}

// The documented confirmation example supplies the structure and component
// defaults. Only application copy and the operation are supplied by the page.
export function feedbackFor(authored,index=registry) {
  const {dialog, ...states} = authored;
  if (dialog.example !== index.dialog.name) throw Error("Unknown Dialog usage example");
  const tree = structuredClone(index.dialog.tree);
  const node = tree["fsds.Dialog"];
  node.slots.title = dialog.title;
  node.props.children["fsds.Text"].props.children = dialog.message;
  node.slots.footer["fsds.Button"].props.children = dialog.confirm;
  node.slots.footer["fsds.Button"].action = dialog.action;
  admit(tree,"resources.json.feedback.dialog",index);
  admit(states,"resources.json.feedback",index);
  return {...states,dialog:tree};
}

if (process.argv[1] === fileURLToPath(import.meta.url)) console.log(JSON.stringify(registry,null,2));
