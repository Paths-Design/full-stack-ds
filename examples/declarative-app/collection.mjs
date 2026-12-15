// Collection rules operate on data only. No expression or property-path evaluator.
function requireRule(ok, message) {
  if (!ok) throw new Error(message);
}

function fields(object, keys) {
  requireRule(object && typeof object === "object" && !Array.isArray(object) &&
    Object.keys(object).length === keys.split(" ").length && keys.split(" ").every(key => Object.hasOwn(object, key)), "Invalid collection rule");
}

function label(value) {
  return typeof value === "string" && value.trim().length > 0;
}


function distance(value) {
  const match = /^(\d+(?:\.\d+)?)\s*(mi|km)$/i.exec(value.trim());
  return match ? Number(match[1]) * (match[2].toLowerCase() === "mi" ? 1.609344 : 1) : Infinity;
}

export function project(rules, items, query = {}) {
  fields(rules, "columns derived facets filter resource sort");
  const facets = Object.keys(rules.facets);
  requireRule(/^[a-z]+$/.test(rules.resource) && Object.hasOwn(rules.columns, "id")
    && Object.entries(rules.columns).every(([k,v]) => /^[a-z]+$/.test(k) && ["length","text"].includes(v))
    && facets.every(k => Object.hasOwn(rules.columns, k) && label(rules.facets[k])), "Invalid schema");
  const { filter, sort, derived } = rules;
  fields(filter, "all field");
  requireRule(facets.includes(filter.field) && label(filter.all), "Invalid filter");
  requireRule(Array.isArray(sort) && sort.length > 0, "Missing sort choices");
  const orders = new Map();
  for (const option of sort) {
    fields(option, "field label");
    requireRule((option.field === "source" || Object.hasOwn(rules.columns, option.field)) && label(option.label)
      && !orders.has(option.field), "Invalid sort");
    orders.set(option.field, option.label);
  }

  const options = [null, ...new Set(items.map(item => item[filter.field]))];
  let index = query.field === filter.field ? Math.max(0, options.indexOf(query.filter)) : 0;
  let order = Math.max(0, sort.findIndex(option => option.field === query.sort));
  if (query.action === "filter") index = (index + 1) % options.length;
  if (query.action === "sort") order = (order + 1) % sort.length;
  const selected = options[index];
  const key = sort[order].field;
  const rows = items.filter(item => selected === null || item[filter.field] === selected);
  if (rules.columns[key] === "length") rows.sort((a, b) => distance(a.distance) - distance(b.distance));
  else if (key !== "source") rows.sort((a, b) => a[key] < b[key] ? -1 : a[key] > b[key] ? 1 : 0);

  const bindings = { facet: rules.facets[filter.field], filter: selected ?? filter.all, sort: orders.get(key) };
  requireRule(derived && typeof derived === "object" && !Array.isArray(derived), "Invalid derived state");
  for (const [name, operation] of Object.entries(derived)) {
    requireRule(/^[a-z]+$/.test(name) && !(name in bindings), "Invalid derived name");
    if (operation === "count") bindings[name] = rows.length;
    else if (operation === "total") bindings[name] = items.length;
    else {
      fields(operation, "distinct");
      requireRule(facets.includes(operation.distinct), "Invalid distinct field");
      bindings[name] = new Set(rows.map(item => item[operation.distinct])).size;
    }
  }
  return { rows, bindings, selection: { filter: selected, field: filter.field, sort: key } };
}
