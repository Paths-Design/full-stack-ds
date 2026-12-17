// A fresh server projection replaces only the live region. Drafts block
// replacement and the server still checks the original revision on save.
export function follow(mountFields) {
  let main = document.querySelector("main");
  let version = main.dataset.sync;
  let dirty = false;
  let busy = false;
  let generation = 0;
  let dispose;
  let modal = false;
  const feedback = () => JSON.parse(main.querySelector("[data-feedback]")?.textContent || "{}");
  const region = () => main.querySelector("[aria-live=polite]");
  function tell(message) {
    if (modal) return;
    dispose?.();
    region().textContent = message;
  }
  async function present(kind,origin) {
    const script = main.querySelector("[data-feedback]");
    if (!script) return;
    const container = main;
    const {mount} = await import(/* @vite-ignore */ script.dataset.feedback);
    if (container !== main || (kind === "saved" && (dirty || modal || region().textContent !== feedback().saved["fsds.Toast"].props.title))) return;
    const host = document.createElement("div");
    const status = region();
    const dialog = kind === "dialog";
    if (dialog) modal = true;
    else { status.removeAttribute("role"); status.hidden = true; }
    main.append(host);
    let release;
    const close = action => {
      if (!host.isConnected) return;
      release?.();
      host.remove();
      dispose = undefined;
      modal = false;
      status.hidden = false;
      status.setAttribute("role","status");
      if (dialog) origin?.focus();
      if (action === "reload") {
        busy = true;
        main.inert = true;
        void refresh("reload").finally(()=>{ main.inert = false; busy = false; });
      }
    };
    dispose = close;
    try { release = mount(host,feedback()[kind],close); }
    catch (error) { close(); throw error; }
    if (!dialog) setTimeout(close,3000);
    else requestAnimationFrame(() => document.querySelector('[role="dialog"] button')?.focus());
  }
  async function refresh(reason = "poll") {
    const force = reason !== "poll";
    const saved = reason === "save";
    const confirmation = saved ? feedback().saved["fsds.Toast"].props.title : feedback().updated ?? "Updated";
    // The post-save refresh owns the view until its new revision is installed.
    if (modal || (busy && !force)) return;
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
        tell(feedback().stale);
        return;
      }
      const active = document.activeElement;
      const name = active?.name;
      const focusSave = active?.closest("[data-save]") || saved;
      dispose?.();
      version = next.dataset.sync;
      dirty = false;
      main.replaceWith(next);
      main = next;
      mountFields(main, JSON.parse(doc.getElementById("islands").textContent));
      if (focusSave) main.querySelector("[data-save] button")?.focus({preventScroll:true});
      else if (name) main.querySelector('input[name="'+CSS.escape(name)+'"]')?.focus({preventScroll:true});
      else if (force) main.querySelector("input")?.focus();
      tell(confirmation);
      if (saved) void present("saved").catch(()=>{ /* status remains visible */ });
    } catch { if (ticket === generation) tell(feedback().retry ?? "Unable to sync. Retrying…"); }
  }
  document.addEventListener("input", event => {
    if (main.contains(event.target)) {
      dirty = true;
      event.target.removeAttribute("aria-invalid");
      event.target.removeAttribute("aria-errormessage");
      tell(feedback().dirty);
    }
  });
  document.addEventListener("click", async event => {
    const button = event.target.closest("[data-save] button");
    if (busy || modal || !button) return;
    const messages = feedback();
    tell(messages.pending);
    button.disabled = true;
    button.setAttribute("aria-busy","true");
    generation++;
    busy = true;
    const inputs = [...main.querySelectorAll("input")];
    const values = Object.fromEntries(inputs.map(input => [input.name, input.type === "checkbox" ? input.checked : input.value]));
    inputs.forEach(input => { input.disabled = true; });
    try {
      const response = await fetch(location.pathname, { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ version, values }) });
      if (response.status === 409) {
        tell(messages.stale);
        await present("dialog",button).catch(()=>tell(messages.stale));
        return;
      }
      if (response.status === 422) {
        const error = await response.json().catch(()=>({}));
        const input = inputs.find(control => control.name === error.field);
        tell(error.rule === "date" ? "Enter a valid date in YYYY-MM-DD format." : messages.invalid);
        if (input) {
          region().id = "field-error";
          input.setAttribute("aria-invalid","true");
          input.setAttribute("aria-errormessage","field-error");
          input.disabled = false;
          input.focus();
        }
        return;
      }
      if (!response.ok) throw Error();
      const result = await response.json();
      history.replaceState(null, "", result.location + location.search);
      dirty = false;
      await refresh("save");
    } catch { tell(messages.failed); }
    finally {
      busy = false;
      button.disabled = false;
      button.removeAttribute("aria-busy");
      inputs.forEach(input => { input.disabled = false; });
      if (!modal && button.isConnected && document.activeElement === document.body) button.focus();
    }
  });
  async function poll() {
    await refresh();
    setTimeout(poll, 1000);
  }
  setTimeout(poll, 1000);
}
