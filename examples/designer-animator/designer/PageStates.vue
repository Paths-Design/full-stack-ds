<script setup>
import { computed, ref, toRaw } from 'vue';
import { Button, Dialog, Input, Label, Stack, Text } from '@fsds/vue';
import { renderer } from '../../declarative-app/vue/render.js';
import { starters } from '../../declarative-app/starters.mjs';
import { changeProperty } from '../../declarative-app/properties.mjs';

const props = defineProps({
  active: Object,
  tree: Object,
  rows: Array,
  part: String,
  view: Object,
  paint: Object,
  mode: String,
});
defineEmits(['close']);
const hover = ref(false),
  press = ref(false),
  focus = ref(false);
const state = computed(() =>
  press.value ? 'Active' : focus.value ? 'Focus' : hover.value ? 'Hover' : 'Rest',
);
const samples = ['Empty', 'Filled', 'Error', 'Warning', 'Success', 'Overflow'];
function locate(tree, id) {
  if (!tree || typeof tree !== 'object') return;
  for (const child of Object.values(tree)) {
    if (child?.designerId === id) return child;
    const found = locate(child, id);
    if (found) return found;
  }
}
const source = computed(() => locate(props.tree, props.active.id));
const fields = computed(() => [
  ...props.active.fields
    .filter((f) => f.options && !props.active.direction)
    .map((f) => ({ ...f, native: true })),
  ...((props.rows.find((r) => r.key === props.part) ?? props.rows[0])?.fields ?? []).filter((f) => f.options),
]);
const render = renderer(
  computed(() => props.view),
  { activate() {}, update() {} },
);
function Sample({ field, value }) {
  const body = structuredClone(toRaw(source.value));
  delete body.designerId;
  if (field.native) body.props[field.key] = value;
  else
    body.edits = changeProperty(
      starters[props.active.ref.slice(5)],
      body.edits,
      { key: field.key, value },
      !body.usage,
    );
  return render({ [props.active.ref]: body });
}
</script>
<template>
  <Dialog
    :open="true"
    aria-label="Component states"
    close-label="Close dialog"
    class="designer-dialog page-review page-states"
    size="lg"
    @open-change="!$event && $emit('close')"
  >
    <template #title>Component states</template>
    <p>Preview only · {{ active.label }} · {{ mode }}</p>
    <Stack class="sample-set" :style="paint" :data-theme="mode">
      <Text as="h3">Interaction · {{ state }}</Text>
      <Stack variant="horizontal" class="state-buttons">
        <Button
          @pointerenter="hover = true"
          @pointerleave="hover = press = false"
          @pointerdown="press = true"
          @pointerup="press = false"
          @pointercancel="press = false"
          @keydown.space="press = true"
          @keyup.space="press = false"
          @focus="focus = true"
          @blur="focus = press = false"
          >Try me</Button
        >
        <Button disabled>Disabled</Button><Input aria-label="Read only sample" readonly value="Read only" />
      </Stack>
      <template v-if="source">
        <Stack v-for="f in fields" :key="f.key" class="sample-row">
          <Text as="h3">{{ active.ref.slice(5) }} · {{ f.label }}</Text>
          <Stack v-for="choice in f.options" :key="choice" variant="horizontal" class="state-buttons">
            <small>{{ choice }}</small
            ><Sample :field="f" :value="choice" />
          </Stack>
        </Stack>
      </template>
      <Text as="h3">Sample data</Text>
      <Label v-for="(name, i) in samples" :key="name"
        >{{ name
        }}<Input
          :aria-label="name + ' sample'"
          :invalid="name === 'Error'"
          placeholder="Trail name"
          :default-value="
            ['', 'Fern Hollow', '!', 'Fern Hol…', 'Fern Hollow', 'Long trail name '.repeat(12)][i]
          "
        />
        <small v-if="i > 1">{{
          ['Enter a longer name', 'Near the limit', 'Name available', 'Scroll for full value'][i - 2]
        }}</small></Label
      > </Stack
    ><template #footer><Button @click="$emit('close')">Done</Button></template></Dialog
  >
</template>
<style scoped>
.sample-set[data-theme] {
  padding: 18px;
  min-height: 0;
  border-radius: 12px;
  gap: 10px;
  overflow: auto;
}
.sample-set :deep(.button--secondary) {
  background: var(--surface);
  color: var(--ink);
}
.sample-set :deep(label) {
  display: grid;
  gap: 8px;
  grid-template-columns: 76px minmax(90px, 1fr) 1fr;
  align-items: center;
  font-size: 14px;
}
.sample-set :deep(input) {
  min-width: 0;
}
@media (max-width: 790px) {
  .sample-set :deep(label) {
    grid-template-columns: 1fr;
  }
}
.state-buttons {
  gap: 12px;
  align-items: center;
  flex-wrap: wrap;
}
.state-buttons small {
  min-width: 90px;
}
.sample-row {
  gap: 8px;
}
</style>
