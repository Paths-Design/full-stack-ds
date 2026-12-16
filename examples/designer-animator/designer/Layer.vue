<script setup>
import Stack from '@fsds/Stack.vue';
import Button from '@fsds/Button.vue';
import { elementFor } from './elements.mjs';
import { style } from './emit.mjs';
import { children, flows } from './tree.mjs';
defineProps({ layer: Object, parent: Object, layers: Array, preview: Boolean });
defineEmits(['activate']);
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
    <Button
      :tabindex="preview ? undefined : -1"
      :variant="layer.variant"
      :size="layer.size"
      :disabled="layer.disabled"
      @click="$emit('activate', layer.id)"
      >{{ layer.content }}</Button
    >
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
