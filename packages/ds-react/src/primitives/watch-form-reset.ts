type NativeControl = HTMLSelectElement | HTMLInputElement | HTMLTextAreaElement | HTMLFieldSetElement;

/** Listen on the current tree and on forms that may move with the control. */
export function watchFormReset(
  controls: () => Iterable<NativeControl>,
  reset: (event: Event) => void,
  host?: HTMLElement,
) {
  const targets = new Set<Node>();
  const parents = new Map<Node, Node | null>();
  let pending: number | undefined;
  const listener = (event: Event) => {
    // Root capture already handled this reset unless the form moved before observer delivery.
    if (event.currentTarget === event.target && event.composedPath().some(node =>
      node !== event.target && targets.has(node as Node))) return;
    reset(event);
  };
  const observer = typeof MutationObserver === "undefined" ? undefined : new MutationObserver(checkParents);
  function checkParents() {
    for (const [node, parent] of parents) {
      if (node.parentNode !== parent) {
        refresh();
        return true;
      }
    }
    return false;
  }
  // Once a subtree is detached, a later insertion mutates only its new
  // parent. The old ancestor observer cannot see that parent yet.
  function waitForParent() {
    pending = undefined;
    if (parents.size && !checkParents()) pending = requestAnimationFrame(waitForParent);
  }
  function track(node: Node) {
    const root = node.getRootNode();
    targets.add(root);
    if (root.nodeType === root.ELEMENT_NODE && pending === undefined && typeof requestAnimationFrame !== "undefined") {
      queueMicrotask(checkParents);
      pending = requestAnimationFrame(waitForParent);
    }
    // Observe the parent chain only. Edits below unrelated subtrees need no work.
    for (let child: Node | null = node; child && !parents.has(child); child = child.parentNode) {
      parents.set(child, child.parentNode);
      if (child.parentNode) observer?.observe(child.parentNode, { childList: true });
    }
  }
  function dispose() {
    if (pending !== undefined) {
      cancelAnimationFrame(pending);
      pending = undefined;
    }
    observer?.disconnect();
    parents.clear();
    for (const target of targets) target.removeEventListener("reset", listener, true);
    targets.clear();
  }
  function refresh() {
    dispose();
    if (host) track(host);
    for (const control of controls()) {
      track(control);
      if (control.form) targets.add(control.form);
    }
    for (const target of targets) target.addEventListener("reset", listener, true);
  }
  refresh();
  return { refresh, dispose };
}
