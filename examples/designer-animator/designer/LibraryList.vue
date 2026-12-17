<script setup>
import { computed, ref, shallowRef, watch } from 'vue';
import Button from '@fsds/controls/Button/Button.vue';
import Dialog from '@fsds/controls/Dialog/Dialog.vue';
import FsdsIcon from '@fsds/controls/Icon/Icon.vue';
import Select from '@fsds/controls/Select/Select.vue';
import Stack from '@fsds/Stack.vue';
import './controls.css';
import contracts from 'virtual:fsds-catalog';
import { libraryRows, filterLibrary } from './library.mjs';
import Icon from './Icon.vue';

const props = defineProps({ query: String, recipes: Array, target: String });
const filter = ref(''),
  viewport = ref(),
  selected = shallowRef(),
  choosingExample = ref(false),
  example = ref('0');
const categories = [...new Set(contracts.map((c) => c.category))].sort();
const rows = computed(() => libraryRows(contracts, props.recipes));
const filters = computed(() => [
  { value: '', label: 'All items' },
  ...(rows.value.some((row) => !row.recipe)
    ? [
        { value: 'insert', label: 'Insertable' },
        { value: 'inspect', label: 'Reference' },
      ]
    : []),
  ...categories.map((value) => ({ value, label: value[0].toUpperCase() + value.slice(1) })),
]);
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
function inspect(row) {
  selected.value = row;
  choosingExample.value = false;
  example.value = '0';
}
watch(matches, () => {
  viewport.value.scrollTop = 0;
});
</script>

<template>
  <div class="catalog">
    <Stack class="catalog-tools" variant="horizontal">
      <Select
        size="sm"
        trigger-label="Filter library"
        :default-open="false"
        :options="filters"
        :value="filter"
        @change="filter = $event"
      />
      <span role="status" class="total">{{
        filter || searching ? matches.length + ' found' : contracts.length + ' FSDS'
      }}</span>
    </Stack>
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
          <slot
            v-if="row.recipe"
            :item="row.recipe"
            :category="row.contract?.category"
            :icon="symbols[row.contract?.category]"
          />
          <Button
            variant="ghost"
            size="small"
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
              <span class="contract-name">{{ row.contract.name }}</span
              ><FsdsIcon name="chevron-right" size="sm" />
            </template>
            <FsdsIcon v-else name="info" size="sm" />
          </Button>
        </div>
      </div>
      <p v-if="!matches.length" class="empty">No matching items. Try a different search or filter.</p>
    </div>
    <Dialog
      close-label="Close dialog"
      class="designer-dialog contract-dialog"
      :open="!!inspected"
      :close-on-escape="!choosingExample"
      @open-change="selected = $event ? selected : null"
    >
      <template #title>{{ inspected?.name }}</template>
      <div v-if="inspected" class="contract-content">
        <span class="category">FSDS · {{ inspected.category }} · {{ inspected.layer }}</span>
        <p>{{ inspected.description }}</p>
        <div class="capability">
          <Icon v-if="selected.recipe" name="plus" /><FsdsIcon v-else name="info" size="sm" />
          <span v-if="selected.recipe">
            Insert from Library. Available properties depend on the {{ target }}.
            <template v-if="wrappers.length"
              >Insert {{ wrappers.join(' or ') }} to create this component with its control.</template
            >
          </span>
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
            <Select
              size="sm"
              trigger-label="Usage example"
              @open-change="choosingExample = $event"
              :default-open="false"
              :value="example"
              :options="inspected.examples.map((item, i) => ({ value: String(i), label: item.name }))"
              @change="example = $event"
            />
          </div>
          <p v-if="sample.description">{{ sample.description }}</p>
          <pre tabindex="0"><code>{{ JSON.stringify(sample.tree, null, 2) }}</code></pre>
        </template>
      </div>
    </Dialog>
  </div>
</template>
<style scoped>
.catalog {
  color: var(--foreground);
  margin-top: 9px;
}
.catalog-tools,
.group-name,
.example-header {
  display: flex;
  gap: 8px;
  align-items: center;
  justify-content: space-between;
}
.catalog-tools .select {
  flex: 1;
}
.total {
  margin-bottom: 0;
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
.catalog .info {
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
.catalog .info {
  color: var(--muted);
  justify-content: center;
  width: 24px;
  padding: 3px;
  flex-shrink: 0;
}
.catalog :deep(.button__loadingText) {
  gap: inherit;
  justify-content: inherit;
  width: 100%;
  min-width: 0;
}
.reference .icon,
.reference svg {
  color: var(--muted);
  flex: none;
}
.reference .icon:last-child {
  margin-left: auto;
  width: 12px;
}
.reference .contract-name,
.catalog-row :deep(.library .contract-name) {
  overflow-wrap: anywhere;
  line-height: 1.4;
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
.contract-content {
  text-align: left;
  overflow-wrap: anywhere;
  user-select: text;
}
.category {
  display: block;
  margin-bottom: 7px;
  color: var(--muted);
  font-weight: 550;
  text-transform: capitalize;
  font-size: 12px;
}
.contract-content h3 {
  font-size: 13px;
  margin: 18px 0 8px;
}
.contract-content p {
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
.contract-content .example-header h3 {
  margin: 0;
}
.example-header .select {
  width: auto;
  max-width: 62%;
}
.contract-content pre {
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
  .catalog-tools :deep(.select__trigger) {
    padding-inline: 4px;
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
