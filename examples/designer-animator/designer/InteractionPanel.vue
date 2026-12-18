<script setup>
import { computed } from 'vue';
import { Button, Select, Stack, Text } from '@fsds/vue';
const props = defineProps({ layer: Object, doc: Object, disabled: Boolean });
const emit = defineEmits(['change', 'show']);
const frames = computed(() =>
  props.doc.flow.frames.filter((f) =>
    props.layer.params
      ? f.name === props.layer.goto
      : !f.parentPage && (!f.detail || props.layer.repeat || f.file === props.doc.file),
  ),
);
const actions = {
  theme: 'Switch theme',
  open: 'Open dataset',
  filter: 'Cycle filter',
  sort: 'Cycle sort',
  reset: 'Reset',
  none: 'No action',
};
const target = computed(() => frames.value.find((f) => f.name === props.layer.goto));
const options = computed(() => [
  ...frames.value.map((f) => ({ value: f.file, label: 'Go to ' + f.path })),
  ...(props.layer.set ? [] : Object.entries(actions).map(([value, label]) => ({ value, label }))),
]);
function change(value) {
  emit('change', Object.hasOwn(actions, value) ? { action: value } : { destination: value });
}
</script>
<template>
  <Stack class="page-details interactions">
    <Stack variant="horizontal" class="page-row"
      ><Text as="h2" weight="semibold">Interaction</Text><small>On click</small></Stack
    >
    <Select
      v-if="!layer.params"
      trigger-label="Click destination"
      search-label="Search destinations"
      :default-open="false"
      size="sm"
      :disabled="disabled"
      :options="options"
      :value="target?.file ?? layer.action"
      @change="change"
    />
    <p v-if="target">
      Navigate to <b>{{ layer.goto }}</b> · Instant
    </p>
    <p v-else>Action · {{ layer.action }}</p>
    <template v-if="layer.params">
      <Text size="sm">Record path</Text>
      <p v-for="(value, key) in layer.params" :key="key">{{ key }} ← {{ value }}</p>
    </template>
    <p v-for="(value, key) in layer.set" :key="key">Set {{ key }} to {{ value }}</p>
    <Button v-if="target" size="small" variant="secondary" @click="emit('show')">Show in flow</Button>
    <Button
      v-if="target && !layer.set && !layer.params"
      size="small"
      variant="ghost"
      :disabled="disabled"
      @click="change('none')"
      >Remove connection</Button
    >
  </Stack>
</template>
