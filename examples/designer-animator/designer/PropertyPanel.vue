<script setup>
import { computed } from 'vue';
import { Button, Checkbox, Label, Select, Stack, Text } from '@fsds/vue';
import DraftInput from './DraftInput.vue';
const props = defineProps({ rows: Array, selected: String, edits: Object, disabled: Boolean });
const emit = defineEmits(['change', 'pick']);
const current = computed(() => props.rows.find((r) => r.key === props.selected) ?? props.rows[0]);
const fields = computed(() =>
  current.value.fields.map((f) => ({
    ...f,
    value: props.edits?.values[f.key] ?? props.edits?.values[f.alias] ?? f.base,
    changed: [f.key, f.alias].some((key) => Object.hasOwn(props.edits?.values ?? {}, key)),
  })),
);
function commit(field, value) {
  if (!props.disabled && value !== field.value) emit('change', { key: field.key, value });
}
function blur(field, event) {
  const input = event.target;
  const next = field.kind === 'number' && input.value !== '' ? Number(input.value) : input.value;
  input.value = field.value ?? '';
  if (next === '' && field.base === undefined && !field.allowEmpty) {
    if (field.changed) emit('change', { key: field.key, reset: true });
  } else commit(field, next);
}
</script>
<template>
  <Stack v-if="current && (fields.length || rows.length > 1)" class="contract-properties" variant="vertical">
    <Stack class="part-heading" variant="horizontal">
      <Text as="span" weight="semibold">{{ current.label }}</Text>
      <Button v-if="current !== rows[0]" variant="ghost" size="small" @click="$emit('pick', '')"
        >↑ {{ rows[0].label }}</Button
      >
    </Stack>
    <Text v-if="current.component !== current.label" as="small">{{ current.component }}</Text>
    <Stack v-for="f in fields" :key="f.key" variant="vertical" class="contract-field" :data-property="f.key">
      <Stack variant="horizontal" class="part-heading">
        <Label :title="f.description">{{ f.label }}</Label>
        <Button
          v-if="f.changed"
          variant="ghost"
          size="small"
          :aria-label="'Reset ' + f.label"
          :disabled="disabled"
          @click="$emit('change', { key: f.key, reset: true })"
          >Reset</Button
        >
      </Stack>
      <Select
        v-if="f.options"
        size="sm"
        :default-open="false"
        :trigger-label="f.label"
        :search-label="`Search ${f.label}`"
        :disabled="disabled"
        :value="f.value"
        :options="f.options.map((value) => ({ label: value, value }))"
        @change="commit(f, $event)"
      />
      <Checkbox
        v-else-if="f.kind === 'boolean'"
        :aria-label="f.label"
        :disabled="disabled"
        :checked="f.value"
        @change="commit(f, $event)"
      />
      <DraftInput
        v-else-if="f.kind === 'number'"
        type="number"
        :min="f.min"
        :max="f.max"
        :disabled="disabled"
        :aria-label="f.label"
        :value="String(f.value ?? '')"
        @commit="blur(f, $event)"
        @keydown.enter.prevent="$event.target.blur()"
      />
      <Label v-else>
        <Text v-if="f.allowEmpty" as="small">Leave empty for a decorative image.</Text>
        <textarea
          :aria-label="f.label"
          :disabled="disabled"
          :value="f.value ?? ''"
          rows="2"
          maxlength="4096"
          @change="blur(f, $event)"
          @keydown.enter.exact.prevent="$event.target.blur()"
          @keydown.esc.stop="
            $event.target.value = f.value ?? '';
            $event.target.blur();
          "
        ></textarea>
      </Label>
    </Stack>
    <Stack
      v-if="current === rows[0] && rows.some((r) => r.depth && !r.native)"
      class="slot-links"
      variant="vertical"
    >
      <Text as="span" weight="semibold">Slots &amp; content</Text>
      <Button
        v-for="row in rows.slice(1)"
        :key="row.key"
        size="small"
        variant="ghost"
        :style="{ paddingLeft: Math.min(row.depth, 4) * 8 + 'px' }"
        :aria-label="'Inspect ' + row.label + ' · ' + row.component"
        @click="$emit('pick', row.key)"
        >{{ row.label }} <small>{{ row.component }}</small></Button
      >
    </Stack>
    <template v-else-if="current !== rows[0]">
      <Button
        v-for="row in rows.filter(
          (r) => r.key.startsWith(current.key + '/') && r.depth === current.depth + 1,
        )"
        :key="row.key"
        size="small"
        variant="secondary"
        @click="$emit('pick', row.key)"
        >{{ row.label }} · {{ row.component }}</Button
      >
    </template>
  </Stack>
</template>
<style scoped>
.contract-properties {
  gap: 10px;
  min-width: 0;
  padding: 8px 0;
  --fsds-semantic-color-foreground-primary: currentColor;
}
.contract-properties :is(.text, .label) {
  font: inherit;
  color: inherit;
  min-width: 0;
}
.contract-properties .part-heading {
  align-items: center;
  justify-content: space-between;
  gap: 4px;
}
.contract-field,
.slot-links {
  gap: 4px;
  min-width: 0;
}
.contract-properties .part-heading .button,
.slot-links .button {
  font-size: 11px;
  color: inherit;
  height: auto;
  min-height: 22px;
  padding: 3px 6px;
}
.slot-links .button {
  justify-content: space-between;
}
.slot-links small {
  opacity: 0.65;
  overflow: hidden;
  text-overflow: ellipsis;
}
.contract-properties textarea {
  width: 100%;
  resize: vertical;
  min-height: 42px;
  box-sizing: border-box;
  background: var(--fill);
  color: inherit;
  font: inherit;
  padding: 6px;
  border: 1px solid var(--line);
  border-radius: 6px;
}
.contract-properties .label {
  display: block;
  width: 100%;
}
.contract-properties .part-heading .label {
  width: auto;
}
.contract-properties :deep(.select) {
  min-width: 0;
  width: 100%;
}
</style>
