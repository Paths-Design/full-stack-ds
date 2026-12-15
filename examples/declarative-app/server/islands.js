export function activate(mount) {
  const islands = JSON.parse(document.getElementById("islands").textContent);
  // Scope tab-local drafts to the server session, caller, selected record and
  // publication. Native controls still work when storage is unavailable.
  const scope = document.querySelector("[data-draft]").dataset.draft;
  for (const input of document.querySelectorAll("[data-island] input")) {
    const key = [scope, input.type, input.name].join("/");
    const property = input.type === "checkbox" ? "checked" : "value";
    try {
      const saved = sessionStorage.getItem(key);
      if (saved !== null) input[property] = property === "checked" ? saved === "true" : saved;
      input.addEventListener("input", () => {
        try { sessionStorage.setItem(key, input[property]); } catch { /* storage disabled */ }
      });
    } catch { /* storage disabled */ }
  }
  const pending = new Map(islands.map(island => [island.prefix, island]));
  function hydrate(event) {
    const root = event.target.closest?.("[data-island]");
    const island = pending.get(root?.dataset.island);
    if (!island) return;
    pending.delete(island.prefix);
    const values = new Map([...root.querySelectorAll("input")].map(input => [
      input.name, input.type === "checkbox" ? input.checked : input.value,
    ]));
    mount(root, island.tree, island.prefix, values);
    root.dataset.hydrated = "true";
  }
  for (const type of ["pointerdown", "focusin", "keydown"]) document.addEventListener(type, hydrate, true);
}
