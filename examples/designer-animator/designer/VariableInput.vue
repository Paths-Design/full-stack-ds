<script setup>
import { Button, Label, Select, Stack } from '@fsds/vue';
import { ref, watch, nextTick } from 'vue';
const props = defineProps({ field: Object, names: Array, disabled: Boolean });
const emit = defineEmits(['apply']);
const value = ref(''),
  open = ref(false),
  editor = ref();
watch(
  () => [props.field.key, props.field.value],
  () => {
    value.value = props.field.value ?? '';
    open.value = false;
  },
  { immediate: true },
);
function add(name) {
  const el = editor.value;
  const start = el.selectionStart ?? value.value.length,
    end = el.selectionEnd ?? start;
  const token = '{{' + name + '}}';
  value.value = value.value.slice(0, start) + token + value.value.slice(end);
  nextTick(() => {
    el.focus();
    el.setSelectionRange(start + token.length, start + token.length);
  });
}
function start() {
  open.value = true;
  nextTick(() => {
    editor.value.focus();
    editor.value.select();
  });
}
</script>
<template>
  <Stack class="variable-control" v-if="names.length">
    <Button
      variant="ghost"
      size="small"
      :disabled="disabled"
      v-if="!open"
      :aria-label="'Bind variable to ' + field.label"
      @click="start"
      ><code>{ }</code> Insert variable</Button
    >
    <template v-else>
      <Label
        >Template<textarea
          aria-label="Variable template"
          rows="3"
          v-model="value"
          ref="editor"
          @keydown.esc="open = false"
        />
      </Label>
      <Select
        trigger-label="Insert variable"
        search-label="Search variables"
        size="sm"
        :default-open="false"
        :options="names.map((value) => ({ label: '{{' + value + '}}', value }))"
        @change="add"
      />
      <Stack variant="horizontal" class="page-step"
        ><Button size="small" :disabled="disabled" @click="emit('apply', value)">Apply template</Button
        ><Button
          size="small"
          variant="ghost"
          @click="
            open = false;
            value = field.value;
          "
          >Cancel</Button
        ></Stack
      >
    </template>
  </Stack>
</template>
