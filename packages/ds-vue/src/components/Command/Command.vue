<script setup lang="ts">
// @generated:start imports
import { computed, useId } from "vue";
import { useCommand } from "./useCommand.js";
import Icon from "../Icon/Icon.vue";
import { requestNativeTextChange } from "../../primitives/interaction.js";
import { watchPostEffect as watchResults, shallowRef as resultInputRef } from "vue";
// @generated:end

// @custom:start imports

// @custom:end

// @generated:start types

function fsdsFilterResults(input: HTMLElement | null, query: string, enabled: boolean | undefined, predicate: ((value: string, search: string) => number) | undefined, selector: string, valueAttribute: string, readQuery: (() => string) | undefined = undefined, readValue: ((item: HTMLElement) => string | null) | undefined = undefined, itemHost: string | undefined = undefined): () => void {
  if (!input) return () => {};
  const root = input.getRootNode() as ParentNode;
  const list = Array.from(root.querySelectorAll<HTMLElement>('[id]')).find(node => node.id === input.getAttribute('aria-controls'));
  if (!list) return () => {};
  const owned = new Map<HTMLElement, [string, string]>();
  let disposed = false;
  const restore = (item: HTMLElement) => {
    const previous = owned.get(item);
    if (!previous) return;
    if (item.style.getPropertyValue('display') === 'none' && item.style.getPropertyPriority('display') === 'important') {
      if (previous[0]) item.style.setProperty('display', previous[0], previous[1]);
      else item.style.removeProperty('display');
    }
    owned.delete(item);
  };
  const nextAncestor = (node: Element): Element | null => node.assignedSlot ?? node.parentElement ?? (node.getRootNode() as ShadowRoot).host ?? null;
  const authoredHidden = (item: Element): boolean => {
    for (let node: Element | null = item; node; node = nextAncestor(node)) {
      const hidden = node.getAttribute('hidden');
      if (hidden !== null && hidden.toLowerCase() !== 'until-found') return true;
    }
    return false;
  };
  const observer = new MutationObserver(() => apply());
  const apply = () => {
    if (disposed) return;
    observer.disconnect();
    const acceptedQuery = readQuery ? readQuery() : query;
    const items = new Set<HTMLElement>();
    const roots = new Set<Node>([list]);
    const visit = (node: Element) => {
      if (node.matches(selector)) items.add(node as HTMLElement);
      if (node instanceof HTMLSlotElement) for (const child of node.assignedElements({flatten:true})) { roots.add(child); visit(child); }
      for (const child of node.children) visit(child);
      if (node.shadowRoot) { roots.add(node.shadowRoot); for (const child of node.shadowRoot.children) visit(child); }
    };
    visit(list);
    for (const item of owned.keys()) if (!items.has(item)) restore(item);
    for (const item of items) {
      const value = item.getAttribute(valueAttribute) ?? readValue?.(item) ?? item.textContent ?? '';
      const include = !authoredHidden(item) && (enabled === false || !acceptedQuery.trim() || (predicate ? predicate(value, acceptedQuery) >= 1 : value.toLocaleLowerCase().includes(acceptedQuery.trim().toLocaleLowerCase())));
      if (include) restore(item);
      else {
        if (!owned.has(item) || item.style.getPropertyValue('display') !== 'none' || item.style.getPropertyPriority('display') !== 'important') owned.set(item, [item.style.getPropertyValue('display'), item.style.getPropertyPriority('display')]);
        item.style.setProperty('display', 'none', 'important');
      }
    }
    const active = input.getAttribute('aria-activedescendant');
    if (active && Array.from(owned.keys()).some(item => item.id === active)) input.removeAttribute('aria-activedescendant');
    for (const node of roots) observer.observe(node, {childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['class','role','slot','hidden','style',valueAttribute]});
    const ancestors = new Set<Element>();
    for (const item of items) for (let node = nextAncestor(item); node; node = nextAncestor(node)) ancestors.add(node);
    for (const node of ancestors) if (!roots.has(node)) observer.observe(node, {attributes:true,attributeFilter:['hidden']});
  };
  const click = (event: Event) => {
    apply();
    const path = event.composedPath();
    const option = path.find((node): node is HTMLElement =>
      node instanceof HTMLElement && node.matches(selector));
    // A projected host can itself receive a click without its inner option
    // appearing in the event path. Resolve only a declared item host.
    const host = !option && itemHost && path.find((node): node is HTMLElement =>
      node instanceof HTMLElement && node.matches(itemHost));
    const item = option ?? (host ? host.querySelector<HTMLElement>(selector) : null);
    if (!item) return;
    const { visibility } = getComputedStyle(item);
    for (let node: Element | null = item; node; node = nextAncestor(node)) {
      if (owned.has(item) || visibility === "hidden" || visibility === "collapse" ||
          getComputedStyle(node).display === "none" ||
          node.matches('[aria-disabled="true"], [disabled], [inert]')) {
        event.preventDefault();
        event.stopImmediatePropagation();
        return;
      }
    }
  };
  input.addEventListener('keydown',apply,true);
  list.addEventListener('click',click,true);
  list.addEventListener('slotchange',apply);
  apply();
  return () => { disposed = true; observer.disconnect(); input.removeEventListener('keydown',apply,true); list.removeEventListener('click',click,true); list.removeEventListener('slotchange',apply); for (const item of owned.keys()) restore(item); };
}

// @generated:end

// @custom:start types

// @custom:end

// @generated:start props
interface Props {
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  search?: string;
  defaultSearch?: string;
  onSearchChange?: (value: string) => void;
  placeholder: string;
  searchLabel: string;
  noResults?: boolean;
  emptyMessage: string;
  label: string;
  shouldFilter?: boolean;
  filter?: ((value: string, search: string) => number) | undefined;
  class?: string;
  dataTestid?: string;
}
// @generated:end

// @generated:start defineProps
const props = withDefaults(defineProps<Props>(), {
  open: undefined,
  defaultOpen: undefined,
  noResults: false,
  shouldFilter: true,
});
// @generated:end

// @generated:start hook
const behavior = useCommand({
  open: () => props.open,
  defaultOpen: props.defaultOpen,
  onOpenChange: (...args) => props.onOpenChange?.(...args),
  search: () => props.search,
  defaultSearch: props.defaultSearch,
  onSearchChange: (...args) => props.onSearchChange?.(...args),
});
function bindInteractionPanel(element: unknown): void { behavior.panelRef.value = element instanceof HTMLElement ? element : null; }
const resultFilterInput = resultInputRef<HTMLElement | null>(null);
watchResults(cleanup => { const query = behavior.search.value; const enabled = props.shouldFilter; const predicate = props.filter; cleanup(fsdsFilterResults(resultFilterInput.value, query, enabled, predicate, ".command__item[role=\"option\"]", "data-value", () => behavior.search.value)); });
// @generated:end

// @generated:start classes
const classNames = computed(() => [
  "command",
  props.class,
].filter(Boolean).join(" "));
// @generated:end

// @generated:start fieldAssociation
const instanceId = useId();
// @generated:end

// @custom:start trailing

// @custom:end
</script>

<template>
  <Teleport to="body">
    <div :class="classNames" :data-testid="props.dataTestid" data-fsds-component="command" data-fsds-box="">
      <div v-if="behavior.open.value" :class="'command__overlay'" aria-hidden="true" @click.self="behavior.setOpen(false)"></div>
      <div v-if="behavior.open.value" :class="'command__dialog'" :ref="bindInteractionPanel" role="dialog" aria-modal="true" :aria-label="props.label">
        <label :class="'command__inputWrapper'" :for="`${instanceId}-input`">
          <Icon :class="'command__searchIcon'" name="search" size="sm" />
          <input :class="'command__input'" ref="resultFilterInput" type="search" role="combobox" aria-autocomplete="list" @input="(e) => requestNativeTextChange(e, () => behavior.setSearch((e.currentTarget as HTMLInputElement).value), () => behavior.search.value)" @keydown="behavior.handleInputKeydown" :aria-expanded="behavior.open.value" :aria-label="props.searchLabel" :placeholder="props.placeholder" :value="behavior.search.value" :id="`${instanceId}-input`" :aria-controls="`${instanceId}-list`" />
        </label>
        <div :class="'command__list'" role="listbox" :aria-label="props.searchLabel" :id="`${instanceId}-list`">
          <div v-if="props.noResults" :class="'command__empty'">
            {{ props.emptyMessage }}
          </div>
          <slot name="items" />
          <div :class="'command__separator'" role="separator" aria-hidden="true"></div>
        </div>
      </div>
    </div>
  </Teleport>
</template>
