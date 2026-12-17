<script setup>
import { computed, ref, watch } from 'vue';
import { Button, Input, Label, Select, Stack, Text } from '@fsds/vue';

import {
  bindingFields,
  tokenKeys,
  literalBinding,
  referenceBinding,
  bindingValue,
} from '../../declarative-app/bindings.mjs';

const props = defineProps({
  name: String,
  bindings: Object,
  mode: String,
  themes: Object,
  layout: Object,
  disabled: Boolean,
  scope: String,
});
const emit = defineEmits(['change']);
const selection = ref();
const draft = ref();
const all = computed(() => bindingFields(props.name));
const states = computed(() => {
  const groups = new Map(all.value.map((f) => [f.state, f.stateLabel]));
  return Array.from(groups, ([value, label]) => ({ value, label }));
});
const state = computed(() =>
  states.value.some((s) => s.value === selection.value)
    ? selection.value
    : (states.value.find((s) => s.value === 'rest') ?? states.value[0])?.value,
);
const fields = computed(() => all.value.filter((f) => f.state === state.value));
const binding = (f) => props.bindings?.[f.slot];
const current = (f) => (binding(f) ? bindingValue(binding(f), props.themes[props.mode], props.layout) : '');
const isColor = (f) => f.valueType === 'color';
const token = (f) => binding(f)?.kind === 'token';
const source = (f) =>
  draft.value?.slot === f.slot && !draft.value.shared
    ? 'custom'
    : (binding(f)?.path ?? (binding(f) ? 'custom' : 'inherit'));
const names = (key) =>
  key[0].toUpperCase() +
  key
    .slice(1)
    .replace(/([A-Z])/g, ' $1')
    .toLowerCase();
function options(f) {
  return [
    { value: 'inherit', label: 'Inherit' },
    { value: 'custom', label: 'Custom value' },
    ...tokenKeys(f.valueType)
      .filter((path) => Object.hasOwn(isColor(f) ? props.themes[props.mode] : props.layout, path))
      .map((value) => ({ value, label: names(value) })),
  ];
}
watch(
  () => [props.name, props.mode, props.bindings, state.value],
  () => {
    draft.value = undefined;
  },
);
function edit(f, shared = false) {
  draft.value = { slot: f.slot, shared, value: String(current(f)) };
}
function choose(f, value) {
  if (props.disabled) return;
  draft.value = undefined;
  if (value === 'custom') return edit(f);
  if (value === 'inherit' && !binding(f)) return;
  emit('change', {
    kind: 'binding',
    slot: f.slot,
    ...(value === 'inherit' ? { reset: true } : { binding: referenceBinding(f.valueType, value) }),
  });
}
function valid(f) {
  const { value, shared } = draft.value;
  return isColor(f)
    ? /^#[0-9a-f]{6}$/i.test(value)
    : /^\d+$/.test(value) && Number(value) >= (shared ? 1 : 0) && Number(value) <= 2048;
}
function apply(f) {
  if (props.disabled || !draft.value || !valid(f)) return;
  const value = isColor(f) ? draft.value.value : Number(draft.value.value);
  const b = binding(f);
  emit(
    'change',
    draft.value.shared
      ? { kind: 'shared', sourceId: b.sourceId, path: b.path, mode: props.mode, value }
      : { kind: 'binding', slot: f.slot, binding: literalBinding(f.valueType, value) },
  );
  draft.value = undefined;
}
</script>
<template>
  <Stack v-if="all.length" variant="vertical" class="design-bindings">
    <Stack variant="horizontal" class="binding-row">
      <Text as="span" weight="semibold">Appearance</Text><Text as="small">{{ names(mode) }}</Text>
    </Stack>
    <Select
      v-if="states.length > 1"
      size="sm"
      :default-open="false"
      trigger-label="Appearance state"
      search-label="Search appearance states"
      :value="state"
      :options="states"
      @change="selection = $event"
    />
    <Text v-else-if="state && state !== 'rest'" as="small">{{ states[0].label }}</Text>
    <Stack v-for="f in fields" :key="f.slot" :data-binding="f.slot" variant="vertical" class="binding-field">
      <Stack variant="horizontal" class="binding-row">
        <Label :title="f.slot">{{ f.label }}</Label>
        <Button
          v-if="binding(f)"
          variant="ghost"
          size="small"
          :disabled="disabled"
          :aria-label="'Reset ' + f.label"
          @click="choose(f, 'inherit')"
          >Reset</Button
        >
      </Stack>
      <Select
        size="sm"
        :default-open="false"
        :disabled="disabled"
        :trigger-label="f.label + ' source'"
        :search-label="'Search ' + f.label + ' tokens'"
        :value="source(f)"
        :options="options(f)"
        @change="choose(f, $event)"
      />
      <Stack v-if="binding(f) && draft?.slot !== f.slot" variant="horizontal" class="binding-row">
        <Text as="small" class="binding-value"
          ><span
            v-if="isColor(f)"
            aria-hidden="true"
            class="swatch"
            :style="{ backgroundColor: current(f) }"
          ></span
          >{{ current(f) }}{{ isColor(f) ? '' : ' px' }}</Text
        >
        <Button
          variant="ghost"
          size="small"
          :disabled="disabled"
          :aria-label="(token(f) ? 'Edit shared token for ' : 'Edit ') + f.label"
          @click="edit(f, token(f))"
          >{{ token(f) ? 'Edit shared' : 'Edit' }}</Button
        >
      </Stack>
      <Stack v-if="draft?.slot === f.slot" variant="vertical" class="binding-edit">
        <Text v-if="draft.shared" as="small"
          >Changes {{ binding(f).path }} across this {{ scope }} in
          {{ isColor(f) ? 'the ' + mode + ' theme' : 'both themes' }}. Custom values stay fixed.</Text
        >
        <Text v-else as="small">This instance · Both themes</Text>
        <Text v-if="!valid(f)" as="small" role="status">{{
          isColor(f)
            ? 'Use six hex digits, e.g. #145948.'
            : 'Enter whole pixels from ' + (draft.shared ? 1 : 0) + ' to 2048.'
        }}</Text>
        <Input
          :type="isColor(f) ? 'text' : 'number'"
          :value="draft.value"
          :disabled="disabled"
          :placeholder="isColor(f) ? '#RRGGBB' : 'Pixels'"
          :aria-label="(draft.shared ? 'Shared ' : '') + f.label + ' value'"
          @change="draft.value = String($event)"
          @keydown.enter.prevent="apply(f)"
          @keydown.esc.stop="draft = undefined"
        />
        <Stack variant="horizontal" class="binding-row">
          <Button
            size="small"
            :disabled="disabled || !valid(f)"
            :aria-label="(draft.shared ? 'Save shared token for ' : 'Apply ') + f.label"
            @click="apply(f)"
            >{{ draft.shared ? 'Save shared' : 'Apply' }}</Button
          >
          <Button size="small" variant="ghost" @click="draft = undefined">Cancel</Button>
        </Stack>
      </Stack>
    </Stack>
  </Stack>
</template>
<style scoped>
.design-bindings {
  gap: 12px;
  min-width: 0;
}
.binding-field,
.binding-edit {
  gap: 6px;
  min-width: 0;
}
.binding-edit {
  padding: 8px;
  border: 1px solid var(--line);
  border-radius: 8px;
}
.binding-row {
  align-items: center;
  justify-content: space-between;
  gap: 4px;
  flex-wrap: wrap;
}
.design-bindings :is(.text, .label) {
  color: inherit;
  font: inherit;
  min-width: 0;
}
.design-bindings small.text {
  opacity: 0.8;
  font-size: 11px;
  line-height: 1.4;
}
.binding-value {
  display: flex;
  align-items: center;
  gap: 5px;
}
.swatch {
  display: inline-block;
  width: 13px;
  height: 13px;
  border-radius: 4px;
  border: 1px solid var(--line);
}
.design-bindings :deep(.button) {
  font-size: 11px;
  min-height: 23px;
  height: auto;
  padding: 3px 6px;
}
.design-bindings :deep(.select),
.design-bindings :deep(.input) {
  min-width: 0;
  width: 100%;
}
</style>
