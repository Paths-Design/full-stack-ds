<script lang="ts">
// @generated:start imports
import { isRtl } from "../../primitives/direction/direction.js";
import { useTabsContext } from "./useTabs.svelte.js";
// @generated:end

// @custom:start imports

// @custom:end

// @generated:start props
interface Props {
  class?: string;
  "data-testid"?: string;
  children?: import('svelte').Snippet;
}

let { class: className, "data-testid": dataTestid, children }: Props = $props();
// @generated:end

// @generated:start classes
const ctx = useTabsContext();

const classes = $derived(["tabs__list", className].filter(Boolean).join(" "));
// @generated:end

// @generated:start trailing
let listRef: HTMLElement | null = $state(null);

function handleKeyDown(e: KeyboardEvent): void {
  const list = e.currentTarget as HTMLElement;
  const origin = (e.target as Element | null)?.closest?.('[role="tab"]');
  if (e.target !== list && (!origin || origin.closest('[role="tablist"]') !== list)) return;
  const tabs = Array.from(list.querySelectorAll<HTMLElement>('[role="tab"]')).filter((tab) => {
    if (tab.closest('[role="tablist"]') !== list || tab.matches(':disabled, [disabled], [aria-disabled="true"]')) return false;
    for (let node: HTMLElement | null = tab; node; node = node.parentElement) {
      if (node.hidden || node.hasAttribute('inert')) return false;
      const style = getComputedStyle(node);
      if (style.display === 'none' || style.visibility === 'hidden' || style.visibility === 'collapse') return false;
    }
    return true;
  });
  // Programmatic focus on the list starts at its selected enabled tab.
  const currentIndex = e.target === list
    ? tabs.findIndex(tab => tab.getAttribute("aria-selected") === "true")
    : tabs.findIndex(tab => tab === origin);
  if (currentIndex < 0) return;
  const isHorizontal = ctx.orientation !== "vertical";
  const rtl = isRtl(list);
  const towardEnd = rtl ? e.key === "ArrowLeft" : e.key === "ArrowRight";
  const towardStart = rtl ? e.key === "ArrowRight" : e.key === "ArrowLeft";
  let nextIndex = currentIndex;
  if ((isHorizontal && towardEnd) || (!isHorizontal && e.key === "ArrowDown")) {
    nextIndex = ctx.loop ? (currentIndex + 1) % tabs.length : Math.min(currentIndex + 1, tabs.length - 1);
  } else if ((isHorizontal && towardStart) || (!isHorizontal && e.key === "ArrowUp")) {
    nextIndex = ctx.loop ? (currentIndex - 1 + tabs.length) % tabs.length : Math.max(currentIndex - 1, 0);
  } else if (e.key === "Home") {
    nextIndex = 0;
  } else if (e.key === "End") {
    nextIndex = tabs.length - 1;
  } else if (e.key === "Enter" || e.key === " ") {
    if (ctx.activationMode === "manual") {
      e.preventDefault();
      const value = tabs[currentIndex].getAttribute("data-value");
      if (value !== null) ctx.setActiveTab(value);
    }
    return;
  } else {
    return;
  }
  e.preventDefault();
  const target = tabs[nextIndex];
  const targetValue = target.getAttribute("data-value");
  if (ctx.activationMode === "automatic" && targetValue !== null) {
    ctx.setActiveTab(targetValue);
  }
  target.focus();
}
// @generated:end

// @custom:start trailing

// @custom:end
</script>

<div
  bind:this={listRef}
  role="tablist"
  tabindex="-1"
  class={classes}
  data-testid={dataTestid}
  aria-orientation={ctx.orientation}
  onkeydown={handleKeyDown}
>
  {@render children?.()}
  <span class="tabs__indicator" aria-hidden="true"></span>
</div>
