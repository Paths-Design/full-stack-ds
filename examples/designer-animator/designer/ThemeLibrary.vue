<script setup>
import { computed, ref, watch } from 'vue';
import { Button, Input, Stack, Text } from '@fsds/vue';
import { tokenKeys, referenceBinding } from '../../declarative-app/bindings.mjs';
const props = defineProps({ themes: Object, layout: Object, mode: String, pending: Boolean });
const emit = defineEmits(['mode', 'edit']);
const active = ref();
const value = ref('');
const rows = computed(() =>
  ['color', 'dimension'].flatMap((type) => {
    const source = type === 'color' ? props.themes[props.mode] : props.layout;
    return tokenKeys(type)
      .filter((key) => Object.hasOwn(source, key))
      .map((key) => ({
        key,
        type,
        current: source[key],
        label: key.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase()),
      }));
  }),
);
const valid = computed(() =>
  active.value?.type === 'color'
    ? /^#[a-f\d]{6}$/i.test(value.value)
    : /^\d+$/.test(value.value) && Number(value.value) > 0 && Number(value.value) <= 2048,
);
watch(
  () => [props.mode, props.themes, props.layout],
  () => {
    active.value = undefined;
  },
);
function edit(row) {
  active.value = row;
  value.value = String(row.current);
}
function apply() {
  if (!valid.value || props.pending) return;
  const { key, type } = active.value;
  const { sourceId, path } = referenceBinding(type, key);
  emit('edit', {
    kind: 'shared',
    sourceId,
    path,
    mode: props.mode,
    value: type === 'color' ? value.value : Number(value.value),
  });
}
</script>

<template>
  <Stack class="theme-library" variant="vertical">
    <Stack variant="horizontal" class="page-tabs" aria-label="Palette" role="group">
      <Button
        v-for="mode in ['day', 'night']"
        :key="mode"
        variant="ghost"
        size="small"
        :aria-pressed="props.mode === mode"
        @click="emit('mode', mode)"
        >{{ mode === 'day' ? 'Day' : 'Night' }}</Button
      >
    </Stack>
    <Text as="small">Shared across pages. Dimensions apply to both themes.</Text>
    <template v-for="row in rows" :key="row.key">
      <Text v-if="row.key === 'controlRadius'" as="strong">Dimensions</Text>
      <Button
        variant="ghost"
        size="small"
        class="theme-token"
        :aria-label="'Edit ' + row.label"
        :aria-expanded="active?.key === row.key"
        @click="edit(row)"
      >
        <span v-if="row.type === 'color'" class="swatch" :style="{ backgroundColor: row.current }" />
        {{ row.label }} <small>{{ row.current }}{{ row.type === 'dimension' ? ' px' : '' }}</small>
      </Button>
      <Stack v-if="active?.key === row.key" variant="vertical" class="token-draft">
        <Input
          :aria-label="row.label + ' value'"
          :value="value"
          @change="value = $event"
          @keydown.enter.prevent="apply"
          @keydown.esc="active = undefined"
        />
        <Text v-if="!valid" as="small">{{ row.type === 'color' ? 'Use #RRGGBB' : 'Enter 1–2048 px' }}</Text>
        <Stack variant="horizontal">
          <Button size="small" variant="secondary" @click="active = undefined">Cancel</Button>
          <Button size="small" :disabled="pending || !valid" @click="apply">Apply</Button>
        </Stack>
      </Stack>
    </template>
  </Stack>
</template>
<style scoped>
.theme-library {
  gap: 4px;
}
.theme-library .text {
  color: var(--muted);
  font: inherit;
  font-size: 12px;
  margin: 4px 0 8px;
}
.theme-library .theme-token {
  font: inherit;
  gap: 7px;
  color: var(--text);
  justify-content: flex-start;
  padding: 4px;
  width: 100%;
}
.theme-token small {
  margin-left: auto;
  color: var(--muted);
  font-variant-numeric: tabular-nums;
}
.swatch {
  display: block;
  width: 18px;
  height: 18px;
  border-radius: 5px;
  box-shadow: inset 0 0 0 1px #8886;
}
.token-draft {
  gap: 6px;
  padding: 6px 0 12px;
}
.token-draft .stack {
  gap: 6px;
}
.token-draft .button {
  flex: 1;
}
</style>
