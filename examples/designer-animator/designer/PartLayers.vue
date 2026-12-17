<script setup>
import { Button, Stack } from '@fsds/vue';
import Icon from './Icon.vue';
defineProps({ rows: Array, selected: String, indent: Number });
defineEmits(['pick']);
</script>
<template>
  <Stack
    v-if="rows?.length > 1"
    class="part-list"
    variant="vertical"
    aria-label="Component slots"
    :style="{ '--inset': indent + 'px' }"
  >
    <Button
      v-for="row in rows.slice(1)"
      :key="row.key"
      size="small"
      variant="ghost"
      :aria-pressed="selected === row.key"
      :title="row.key"
      :aria-label="'Edit ' + row.label + ' · ' + row.component"
      :data-part="row.key"
      :style="{ paddingLeft: Math.min(4, row.depth) * 10 + 'px' }"
      @click="$emit('pick', row.key)"
    >
      <Icon :name="row.component === 'Text' ? 'text' : 'layers'" />
      <span>{{ row.label }}</span>
      <small v-if="row.label.toLowerCase() !== row.component.split('.').at(-1).toLowerCase()">{{
        row.component.split('.').at(-1)
      }}</small>
    </Button>
  </Stack>
</template>
<style scoped>
.part-list {
  margin: 2px 0 5px min(25%, var(--inset));
  border-left: 1px solid var(--line);
  padding-left: 5px;
  gap: 1px;
}
.part-list .button {
  display: flex;
  font: inherit;
  font-size: 12px;
  justify-content: flex-start;
  min-width: 0;
  width: 100%;
  gap: 5px;
  height: 28px;
  background: transparent;
  color: inherit;
  padding-right: 5px;
}
.part-list .button:hover {
  background: var(--fill, var(--field));
}
.part-list .button[aria-pressed='true'] {
  background: color-mix(in srgb, #4689ee 18%, var(--fill, var(--field)));
  font-weight: 600;
}
.part-list .button[aria-pressed='true'] svg {
  color: #76acff;
}
.part-list .button:focus-visible {
  outline: 2px solid #4689ee;
  outline-offset: 1px;
}
.part-list span,
.part-list small {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.part-list small {
  opacity: 0.7;
  margin-left: auto;
}
.part-list svg {
  flex: none;
}
</style>
