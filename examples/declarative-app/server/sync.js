// A fresh server projection replaces only the live region. Drafts block
// replacement and the server still checks the original revision on save.
export function follow(mountFields) {
  let main = document.querySelector("main");
  let version = main.dataset.sync;
  let dirty = false;
  let busy = false;
  let generation = 0;
  const tell = message => { main.querySelector('[role="status"]').textContent = message; };
  async function refresh(force = false) {
    // The post-save refresh owns the view until its new revision is installed.
    if (busy && !force) return;
    const ticket = ++generation;
    try {
      const response = await fetch(location.href, { headers: force ? {} : { "If-None-Match": '"' + version + '"' } });
      if (ticket !== generation || response.status === 304) return;
      if ([401,403,404].includes(response.status)) return location.replace("/session");
      if (!response.ok) throw Error();
      const doc = new DOMParser().parseFromString(await response.text(),"text/html");
      if (ticket !== generation) return;
      const next = doc.querySelector("main[data-sync]");
      if (!next?.dataset.sync) throw Error();
      if (dirty && !force) {
        tell("Updated elsewhere. Your edits are still here. Reload to use the saved version.");
        return;
      }
      version = next.dataset.sync;
      dirty = false;
      main.replaceWith(next);
      main = next;
      mountFields(main, JSON.parse(doc.getElementById("islands").textContent));
      tell(force ? "Saved" : "Updated");
    } catch { if (ticket === generation) tell("Unable to sync. Retrying…"); }
  }
  document.addEventListener("input", event => {
    if (main.contains(event.target)) { dirty = true; tell("Unsaved changes"); }
  });
  document.addEventListener("click", async event => {
    if (busy || !event.target.closest("[data-save]")) return;
    generation++;
    busy = true;
    const inputs = [...main.querySelectorAll("input")];
    const values = Object.fromEntries(inputs.map(input => [input.name, input.type === "checkbox" ? input.checked : input.value]));
    inputs.forEach(input => { input.disabled = true; });
    try {
      const response = await fetch(location.pathname, { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ version, values }) });
      if (response.status === 409) return tell("Updated elsewhere. Reload to see the saved version.");
      if (response.status === 422) return tell("Check all fields and use YYYY-MM-DD for dates.");
      if (!response.ok) throw Error();
      const result = await response.json();
      history.replaceState(null, "", result.location + location.search);
      dirty = false;
      await refresh(true);
    } catch { tell("Save failed. Your edits are still here."); }
    finally { busy = false; inputs.forEach(input => { input.disabled = false; }); }
  });
  async function poll() {
    await refresh();
    setTimeout(poll, 1000);
  }
  setTimeout(poll, 1000);
}
