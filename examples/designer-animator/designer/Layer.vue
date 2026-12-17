<script setup>
import Stack from '@fsds/Stack.vue';
import { Starter } from '../../declarative-app/vue/starter.js';
import { computed } from 'vue';
import { views, instanceProps } from './web.mjs';
import { descriptor } from './variants.mjs';
import { elementFor } from './elements.mjs';
import { style, stretches } from './emit.mjs';
import { children, flows } from './tree.mjs';
const props = defineProps({ layer: Object, parent: Object, layers: Array, preview: Boolean });
const emit = defineEmits(['activate']);
const spec = computed(() => descriptor(props.layer.type));
const listeners = computed(() =>
  spec.value?.action
    ? {
        [spec.value.action]: () => {
          if (props.preview) emit('activate', props.layer.id);
        },
      }
    : {},
);
</script>

<template>
  <component
    v-if="layer.type === 'frame'"
    :class="{ 'frame-edge': !preview && parent?.color === layer.color }"
    :is="flows(layer) ? Stack : elementFor('frame', layer.element)"
    v-bind="flows(layer) ? { as: elementFor('frame', layer.element), variant: layer.direction } : {}"
    :data-node="layer.id"
    :style="[
      style(layer, parent),
      layer.offset ? { transform: 'translate(' + layer.offset[0] + 'px,' + layer.offset[1] + 'px)' } : null,
    ]"
  >
    <Layer
      v-for="child in children(layers, layer.id)"
      :key="child.id"
      :layer="child"
      :parent="layer"
      :layers="layers"
      :preview="preview"
      @activate="$emit('activate', $event)"
    />
  </component>
  <component
    v-else-if="layer.type === 'text'"
    :is="elementFor('text', layer.element)"
    :data-node="layer.id"
    :style="[
      style(layer, parent),
      layer.offset ? { transform: 'translate(' + layer.offset[0] + 'px,' + layer.offset[1] + 'px)' } : null,
    ]"
    >{{ layer.content }}</component
  >
  <div
    v-else
    :data-node="layer.id"
    :style="[
      style(layer, parent),
      layer.offset ? { transform: 'translate(' + layer.offset[0] + 'px,' + layer.offset[1] + 'px)' } : null,
    ]"
  >
    <div v-if="spec.preset" :inert="!preview" :data-usage="spec.preset">
      <Starter :name="spec.preset" :edits="layer.edits" />
    </div>
    <component
      v-else
      :is="views[spec.name]"
      v-bind="instanceProps(spec, layer)"
      v-on="listeners"
      :style="stretches(layer) ? { width: '100%' } : undefined"
      :tabindex="!preview && spec.action && !spec.slot ? -1 : undefined"
    >
      <template v-if="spec.slot">
        <component :is="views[spec.title]">{{ layer.content }}</component>
        <component v-if="children(layers, layer.id).length" :is="views[spec.slot.component]">
          <Layer
            v-for="child in children(layers, layer.id)"
            :key="child.id"
            :layer="child"
            :parent="layer"
            :layers="layers"
            :preview="preview"
            @activate="emit('activate', $event)"
          />
        </component>
      </template>
      <template v-else>{{ layer.content }}</template>
    </component>
  </div>
</template>
<style scoped>
.frame-edge::after {
  content: '';
  position: absolute;
  inset: 0;
  border: 1px dashed color-mix(in srgb, var(--blue) 58%, transparent);
  border-radius: inherit;
  pointer-events: none;
}
</style>
