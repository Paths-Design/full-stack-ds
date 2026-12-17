import { search } from './search.mjs';

// A library entry and an insert operation have different identities. Only
// recipes from the active editor can create nodes. Local tools stay separate
// even when their names resemble contracts (e.g. freeform text and FSDS Text).
export function libraryRows(contracts, recipes) {
  const remaining = new Map(contracts.map((c) => [c.name, c]));
  const rows = recipes.map((recipe) => {
    const contract = remaining.get(recipe.contract);
    if (recipe.contract && !contract) throw Error('Missing or duplicate component ' + recipe.contract);
    remaining.delete(recipe.contract);
    return { name: recipe.name, recipe, contract };
  });
  return [...rows, ...Array.from(remaining.values(), (contract) => ({ name: contract.name, contract }))];
}

export function filterLibrary(rows, query, filter) {
  const visible = rows.filter(({ recipe, contract }) => {
    if (filter === 'insert') return !!recipe;
    if (filter === 'inspect') return !recipe;
    return !filter || contract?.category === filter;
  });
  return search(visible, query, ({ name, recipe, contract }) => ({
    name,
    tags: [
      recipe?.detail,
      ...(recipe?.tags ?? []),
      contract && 'FSDS',
      contract?.layer,
      contract?.description,
      ...Object.keys(contract?.variants ?? {}),
      ...Object.values(contract?.variants ?? {})
        .flat()
        .map(String),
      ...(contract?.slots ?? []).map((slot) => slot.name),
    ].filter(Boolean),
    category: contract?.category ?? 'layer',
  }));
}
