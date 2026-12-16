<script setup>
import { ref, watch } from 'vue';
import Input from '@fsds/controls/Input/Input.vue';

const props = defineProps({ value: String });
const emit = defineEmits(['commit']);
const draft = ref(props.value ?? '');
const control = ref();
watch(
  () => props.value,
  (value) => {
    draft.value = value ?? '';
  },
);
function commit(event) {
  if (draft.value !== props.value) emit('commit', event);
  draft.value = props.value ?? '';
}
function discard(event) {
  draft.value = props.value ?? '';
  event.target.blur();
}
defineExpose({ focus: () => control.value.$el.focus(), select: () => control.value.$el.select() });
</script>

<template>
  <Input ref="control" :value="draft" @change="draft = $event" @blur="commit" @keydown.esc.stop="discard" />
</template>
