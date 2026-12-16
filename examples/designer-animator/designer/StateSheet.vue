<script setup>
import { ref, computed } from 'vue';
import Button from '@fsds/Button.vue';
import Input from '@fsds/controls/Input/Input.vue';
import Stack from '@fsds/Stack.vue';
import { variants } from './variants.mjs';
import { style } from './emit.mjs';
const props = defineProps({ layer: Object });
defineEmits(['close']);
const button = computed(() =>
  props.layer?.type === 'button'
    ? props.layer
    : { content: 'Continue', size: 'medium', variant: 'primary', color: '#165b49', type: 'button' },
);
const paint = (variant) =>
  Object.fromEntries(
    Object.entries(style({ ...button.value, variant })).filter(([key]) => key.startsWith('--')),
  );
const hover = ref(false),
  active = ref(false),
  focus = ref(false);
const previewState = computed(() =>
  active.value ? 'Active' : focus.value ? 'Focus' : hover.value ? 'Hover' : 'Rest',
);
const samples = [
  ['Empty', '', 'Add a title'],
  ['Filled', 'Along the Pacific', ''],
  ['Error', '!', 'Enter a longer title'],
  ['Warning', 'Along the Pac…', 'Close to the limit'],
  ['Success', 'Trail journal', 'Title available'],
  [
    'Overflow',
    'A long day on the headlands, from the pines all the way down to the Pacific',
    'Scroll to inspect the full value',
  ],
];
</script>
<template>
  <div class="state-title line">
    <div class="grow">
      <h2>Component states</h2>
      <p class="note">Preview only · Changes here stay out of the document</p>
    </div>
    <Button variant="secondary" size="small" @click="$emit('close')">Done</Button>
  </div>
  <div class="sample-board">
    <div class="line">
      <h3 class="grow">Button · {{ button.variant }} / {{ button.size }}</h3>
      <span class="state-name" aria-live="polite">{{ previewState }}</span>
    </div>
    <p>Hover, hold, or Tab to the first button. Read only applies to the input.</p>
    <Stack variant="horizontal" class="samples">
      <div :style="paint(button.variant)">
        <Button
          :size="button.size"
          :variant="button.variant"
          @pointerenter="hover = true"
          @pointerleave="
            hover = false;
            active = false;
          "
          @pointerdown="active = true"
          @pointerup="active = false"
          @pointercancel="active = false"
          @keydown.space="active = true"
          @keyup.space="active = false"
          @focus="focus = $event.target.matches(':focus-visible')"
          @blur="
            focus = false;
            active = false;
          "
          >{{ button.content }}</Button
        >
      </div>
      <div :style="paint(button.variant)">
        <Button :size="button.size" :variant="button.variant" disabled>Disabled</Button>
      </div>
      <Input aria-label="Read only example" value="Read only" readonly />
    </Stack>
    <h3>Button variants</h3>
    <div class="specimens">
      <div v-for="variant in variants.variant" :key="variant" :style="paint(variant)">
        <Button :variant="variant" :size="button.size">{{ variant }}</Button>
      </div>
    </div>
    <h3>Input · sample data</h3>
    <div class="samples-grid">
      <label v-for="([name, value, info], i) in samples" :key="name" :class="'case-' + name">
        {{ name
        }}<Input
          :aria-label="name + ' sample'"
          :default-value="value"
          :invalid="name === 'Error'"
          :placeholder="name === 'Empty' ? 'Untitled' : undefined"
          :aria-errormessage="name === 'Error' ? 'note-' + i : undefined"
        />
        <span :id="'note-' + i">{{ info }}</span>
      </label>
    </div>
  </div>
</template>
