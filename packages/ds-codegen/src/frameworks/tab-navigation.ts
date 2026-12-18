/** Shared DOM traversal for a tablist's delegated keyboard handler. */
export function tabNavigationCandidates(indent: string): string[] {
  return [
    `const origin = (e.target as Element | null)?.closest?.('[role="tab"]');`,
    `if (e.target !== list && (!origin || origin.closest('[role="tablist"]') !== list)) return;`,
    `const tabs = Array.from(list.querySelectorAll<HTMLElement>('[role="tab"]')).filter((tab) => {`,
    `  if (tab.closest('[role="tablist"]') !== list || tab.matches(':disabled, [disabled], [aria-disabled="true"]')) return false;`,
    `  for (let node: HTMLElement | null = tab; node; node = node.parentElement) {`,
    `    if (node.hidden || node.hasAttribute('inert')) return false;`,
    `    const style = getComputedStyle(node);`,
    `    if (style.display === 'none' || style.visibility === 'hidden' || style.visibility === 'collapse') return false;`,
    `  }`,
    `  return true;`,
    `});`,
    `// Programmatic focus on the list starts at its selected enabled tab.`,
    `const currentIndex = e.target === list`,
    `  ? tabs.findIndex(tab => tab.getAttribute("aria-selected") === "true")`,
    `  : tabs.findIndex(tab => tab === origin);`,
    `if (currentIndex < 0) return;`,
  ].map(line => indent + line);
}
