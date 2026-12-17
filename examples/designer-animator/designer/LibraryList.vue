<script setup>
import { computed, ref, shallowRef, nextTick, watch } from 'vue';
import contracts from 'virtual:fsds-catalog';
import { libraryRows, filterLibrary } from './library.mjs';
import Icon from './Icon.vue';

const props = defineProps({ query: String, recipes: Array, target: String });
const filter = ref(''),
  viewport = ref(),
  dialog = ref(),
  selected = shallowRef(),
  example = ref(0);
const categories = [...new Set(contracts.map((c) => c.category))].sort();
const rows = computed(() => libraryRows(contracts, props.recipes));
const matches = computed(() => filterLibrary(rows.value, props.query, filter.value));
const searching = computed(() => !!props.query.trim());
const groups = computed(() =>
  searching.value
    ? [{ title: 'Matches', items: matches.value }]
    : [
        { title: 'Ready to insert', items: matches.value.filter((r) => r.recipe) },
        { title: 'FSDS reference', items: matches.value.filter((r) => !r.recipe) },
      ].filter((group) => group.items.length),
);
const inspected = computed(() => selected.value?.contract);
const wrappers = computed(() =>
  props.recipes.filter((item) => item.wrapper === inspected.value?.name).map((item) => item.name),
);
const sample = computed(() => inspected.value?.examples[example.value]);
const symbols = {
  structure: 'layers',
  display: 'text',
  input: 'input',
  glyph: 'image',
  action: 'button',
  feedback: 'status',
  surface: 'panel',
};
async function inspect(row) {
  selected.value = row;
  example.value = 0;
  await nextTick();
  dialog.value.showModal();
  dialog.value.scrollTop = 0;
}
watch(matches, () => {
  viewport.value.scrollTop = 0;
});
</script>

<template>
  <div class="catalog">
    <div class="catalog-tools">
      <select v-model="filter" aria-label="Filter library">
        <option value="">All items</option>
        <option value="insert">Insertable</option>
        <option value="inspect">Reference</option>
        <optgroup label="FSDS category">
          <option v-for="category in categories" :key="category" :value="category">
            {{ category[0].toUpperCase() + category.slice(1) }}
          </option>
        </optgroup>
      </select>
      <span role="status" class="total">{{
        filter || searching ? matches.length + ' found' : contracts.length + ' FSDS'
      }}</span>
    </div>
    <div class="catalog-scroll" ref="viewport" tabindex="0" aria-label="Library results" role="region">
      <div v-for="group in groups" :key="group.title" class="catalog-group">
        <div class="group-name">
          {{ group.title }} <span>{{ group.items.length }}</span>
        </div>
        <div
          v-for="row in group.items"
          :key="row.contract?.name ?? 'local-' + row.name"
          class="catalog-row"
          :data-contract="row.contract?.name"
          :data-insertable="!!row.recipe"
        >
          <slot v-if="row.recipe" :item="row.recipe" />
          <button
            v-if="row.contract"
            type="button"
            :class="row.recipe ? 'info' : 'reference'"
            :title="'Inspect ' + row.contract.name"
            :aria-label="'Inspect ' + row.contract.name"
            aria-haspopup="dialog"
            @click="inspect(row)"
          >
            <template v-if="!row.recipe">
              <Icon :name="symbols[row.contract.category] ?? 'button'" />
              <span>{{ row.contract.name }}</span
              ><Icon name="right" />
            </template>
            <Icon v-else name="info" />
          </button>
        </div>
      </div>
      <p v-if="!matches.length" class="empty">No matching items. Try a different search or filter.</p>
    </div>
    <dialog
      ref="dialog"
      aria-labelledby="component-title"
      @keydown.stop
      class="contract-dialog"
      @close="selected = null"
    >
      <template v-if="inspected">
        <header>
          <span class="category">FSDS · {{ inspected.category }} · {{ inspected.layer }}</span>
          <button class="dismiss" type="button" aria-label="Close component details" @click="dialog.close()">
            <Icon name="close" />
          </button>
        </header>
        <h2 id="component-title">{{ inspected.name }}</h2>
        <p>{{ inspected.description }}</p>
        <div class="capability">
          <Icon :name="selected.recipe ? 'plus' : 'info'" />
          <span v-if="selected.recipe"
            >Insert from Library. Available properties depend on the {{ target }}.</span
          >
          <span v-else-if="wrappers.length"
            >Insert {{ wrappers.join(' or ') }} to create this component with its control.</span
          >
          <span v-else>Reference only. The {{ target }} can’t insert this component yet.</span>
        </div>
        <template v-if="Object.keys(inspected.variants).length">
          <h3>Contract variants</h3>
          <dl>
            <template v-for="(options, key) in inspected.variants" :key="key">
              <dt>{{ key }}</dt>
              <dd>
                <span v-for="option in options" :key="option">{{ option }}</span>
              </dd>
            </template>
          </dl>
        </template>
        <template v-if="inspected.slots.length">
          <h3>Slots</h3>
          <div class="slots">
            <span v-for="s in inspected.slots" :key="s.name"
              >{{ s.name }}{{ s.required ? ' · required' : '' }}</span
            >
          </div>
        </template>
        <template v-if="sample">
          <div class="example-header">
            <h3>Usage JSON</h3>
            <select v-model="example" aria-label="Usage example">
              <option v-for="(item, index) in inspected.examples" :key="index" :value="index">
                {{ item.name }}
              </option>
            </select>
          </div>
          <p v-if="sample.description">{{ sample.description }}</p>
          <pre tabindex="0"><code>{{ JSON.stringify(sample.tree, null, 2) }}</code></pre>
        </template>
      </template>
    </dialog>
  </div>
</template>
<style scoped>
.catalog {
  --surface-control: var(--fill, var(--field));
  --foreground: var(--text, var(--ink));
  color: var(--foreground);
  margin-top: 9px;
}
.catalog-tools,
.group-name,
.contract-dialog header,
.example-header {
  display: flex;
  gap: 8px;
  align-items: center;
  justify-content: space-between;
}
.catalog select {
  min-width: 0;
  max-width: 100%;
  background: var(--surface-control);
  border: 1px solid var(--line);
  padding: 6px;
  border-radius: 6px;
  color: inherit;
  font: inherit;
  font-size: 12px;
  cursor: pointer;
}
.catalog-tools select {
  flex: 1;
}
.total,
.group-name span {
  color: var(--muted);
  font-size: 11px;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.catalog-scroll {
  overflow-y: auto;
  scrollbar-width: thin;
  margin-top: 5px;
}
.group-name {
  font-size: 12px;
  font-weight: 600;
  padding: 10px 4px 5px;
}
.catalog-group + .catalog-group {
  margin-top: 9px;
  border-top: 1px solid var(--line);
}
.catalog-row {
  display: flex;
  align-items: center;
  gap: 2px;
  min-width: 0;
  border-radius: 7px;
}
.catalog-row > :first-child {
  min-width: 0;
  flex: 1;
}
.catalog .reference,
.catalog .info,
.catalog .dismiss {
  display: flex;
  align-items: center;
  gap: 9px;
  height: 34px;
  font: inherit;
  background: transparent;
  border: 0;
  border-radius: 7px;
  color: inherit;
  cursor: pointer;
  padding: 6px;
  text-align: left;
}
.catalog .info,
.catalog .dismiss {
  color: var(--muted);
  justify-content: center;
  width: 24px;
  padding: 3px;
  flex-shrink: 0;
}
.reference svg {
  color: var(--muted);
  flex: none;
}
.reference svg:last-child {
  margin-left: auto;
  width: 12px;
}
.reference span {
  overflow-wrap: anywhere;
}
.catalog button:hover {
  background: var(--surface-control);
  color: var(--foreground);
}
.catalog :focus-visible {
  outline: 2px solid #4a94fa;
  outline-offset: -2px;
}
.catalog .empty {
  margin: 8px 0;
  padding: 12px 4px;
  color: var(--muted);
}
.catalog .contract-dialog {
  box-sizing: border-box;
  width: min(510px, 94vw);
  max-height: 85vh;
  overflow: auto;
  overscroll-behavior: contain;
  border-radius: 15px;
  background: var(--panel);
  color: var(--foreground);
  border: 1px solid var(--line);
  box-shadow: 0 14px 60px #0006;
  padding: 0 22px 22px;
  user-select: text;
  text-align: left;
  font: inherit;
  line-height: 1.5;
  overflow-wrap: anywhere;
}
.contract-dialog::backdrop {
  background: #0009;
}
.contract-dialog header {
  position: sticky;
  top: 0;
  padding: 9px 0 5px;
  background: var(--panel);
}
.category {
  color: var(--muted);
  font-weight: 550;
  text-transform: capitalize;
  font-size: 12px;
}
.catalog .contract-dialog h2 {
  color: var(--foreground);
  font-size: 23px;
  letter-spacing: -0.5px;
  margin: 0 0 5px;
  line-height: 1.3;
}
.catalog .contract-dialog h3 {
  font-size: 13px;
  margin: 18px 0 8px;
}
.catalog .contract-dialog p {
  color: var(--muted);
  margin: 0;
  line-height: 1.5;
}
.capability {
  display: flex;
  gap: 8px;
  align-items: center;
  border-radius: 8px;
  background: var(--surface-control);
  padding: 10px;
  margin-top: 14px;
  font-size: 12px;
}
.capability svg {
  flex: none;
  color: var(--muted);
}
dl {
  margin: 0;
  display: grid;
  grid-template-columns: minmax(62px, 25%) 1fr;
  gap: 9px;
}
dt {
  color: var(--muted);
  padding-top: 2px;
}
dd,
.slots {
  display: flex;
  gap: 5px;
  flex-wrap: wrap;
  margin: 0;
}
dd span,
.slots span {
  font-size: 12px;
  border: 1px solid var(--line);
  border-radius: 5px;
  padding: 2px 6px;
}
.example-header {
  border-top: 1px solid var(--line);
  margin: 20px 0 8px;
  padding-top: 14px;
}
.catalog .example-header h3 {
  margin: 0;
}
.example-header select {
  width: auto;
  max-width: 62%;
}
.contract-dialog pre {
  font:
    12px/1.6 ui-monospace,
    monospace;
  padding: 12px;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  background: var(--surface-control);
  border-radius: 8px;
  margin: 10px 0 0;
}
@media (max-width: 900px) {
  .catalog-tools {
    gap: 4px;
  }
  .catalog-tools select {
    padding: 5px 2px;
    font-size: 11px;
  }
  .group-name {
    font-size: 11px;
    gap: 4px;
  }
  .catalog .reference {
    padding: 4px;
    gap: 5px;
    font-size: 12px;
  }
  .catalog .reference svg:first-child {
    display: none;
  }
}
</style>
