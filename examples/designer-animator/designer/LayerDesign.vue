<script setup>
import { computed } from 'vue';
import DraftInput from './DraftInput.vue';
import { Button, Checkbox, Label, Select, Stack, Text } from '@fsds/vue';
import { semanticElements } from '../../declarative-app/layer-design.mjs';
const props = defineProps({ layer: Object, locked: Boolean, pending: Boolean, freeParent: Boolean });
const emit = defineEmits(['change']);
const d = computed(() => props.layer.design ?? {});
const disabled = computed(() => props.pending || props.locked || d.value.locked === true);
const isStack = computed(() => props.layer.ref === 'fsds.Stack');
const tags = computed(() => semanticElements[props.layer.ref]);
const v = (key, fallback) => d.value[key] ?? fallback;
function set(key, value) {
  if (props.pending || props.locked || (d.value.locked && key !== 'locked')) return;
  emit('change', { key, value });
}
function number(key, value) {
  if (String(value).trim() === '') {
    if (Object.hasOwn(d.value, key)) emit('change', { key, reset: true });
    return;
  }
  const n = Number(value);
  if (Number.isFinite(n)) set(key, key === 'opacity' ? n / 100 : n);
}
const choices = (values) =>
  values.map((value) => ({ value, label: value.charAt(0).toUpperCase() + value.slice(1) }));
</script>
<template>
  <Stack variant="vertical" class="layer-design">
    <Stack variant="horizontal" class="design-heading">
      <Text as="h2" weight="semibold">Layer</Text>
      <Button
        v-if="d.name && !disabled"
        variant="ghost"
        size="small"
        aria-label="Reset layer name"
        @click="emit('change', { key: 'name', reset: true })"
        >Reset name</Button
      >
    </Stack>
    <Label
      >Name<DraftInput
        aria-label="Layer name"
        :value="v('name', layer.label)"
        :disabled="disabled"
        maxlength="120"
        @commit="set('name', $event.target.value)"
        @keydown.enter.prevent="$event.target.blur()"
    /></Label>
    <Stack variant="horizontal" class="design-row">
      <Label
        >Opacity<DraftInput
          aria-label="Layer opacity"
          type="number"
          min="0"
          max="100"
          step="1"
          :value="String(v('opacity', 1) * 100)"
          :disabled="disabled"
          @commit="number('opacity', $event.target.value)"
          @keydown.enter.prevent="$event.target.blur()"
      /></Label>
      <Stack class="layer-toggle"
        ><Checkbox
          aria-label="Hide layer"
          :checked="v('hidden', false)"
          :disabled="disabled"
          @change="set('hidden', $event)"
        /><Text as="span">Hidden</Text></Stack
      >
      <Stack class="layer-toggle"
        ><Checkbox
          aria-label="Lock layer"
          :checked="v('locked', false)"
          :disabled="pending || locked"
          @change="set('locked', $event)"
        /><Text as="span">Locked</Text></Stack
      >
    </Stack>
    <template v-if="tags">
      <Label>HTML element</Label>
      <Select
        size="sm"
        :default-open="false"
        trigger-label="HTML element"
        search-label="Search HTML elements"
        :value="
          v(
            'as',
            layer.ref === 'fsds.Text'
              ? layer.fields?.find((f) => f.key === 'variant')?.value === 'headline'
                ? 'h1'
                : 'p'
              : 'div',
          )
        "
        :disabled="disabled"
        :options="tags.map((value) => ({ value, label: value }))"
        @change="set('as', $event)"
      />
    </template>
    <Text as="h2" weight="semibold">Layout</Text>
    <Stack v-for="axis in ['width', 'height']" :key="axis" variant="vertical" class="design-size">
      <Stack variant="horizontal" class="design-row">
        <Text as="span">{{ axis === 'width' ? 'Width' : 'Height' }}</Text>
        <Select
          size="sm"
          :default-open="false"
          :trigger-label="axis === 'width' ? 'Width rule' : 'Height rule'"
          :search-label="'Search ' + axis + ' rules'"
          :value="v(axis, 'hug')"
          :disabled="disabled"
          :options="choices(['hug', 'fill', 'fixed'])"
          @change="set(axis, $event)"
        />
      </Stack>
      <DraftInput
        v-if="d[axis] === 'fixed'"
        type="number"
        min="1"
        max="8192"
        :aria-label="axis === 'width' ? 'Fixed width' : 'Fixed height'"
        :value="String(v(axis + 'Value', axis === 'width' ? 240 : 160))"
        :disabled="disabled"
        @commit="number(axis + 'Value', $event.target.value)"
        @keydown.enter.prevent="$event.target.blur()"
      />
    </Stack>
    <template v-if="isStack">
      <Label>Layout mode</Label>
      <Select
        size="sm"
        :default-open="false"
        trigger-label="Layout mode"
        search-label="Search layout modes"
        :value="v('layout', 'auto')"
        :disabled="disabled"
        :options="[
          { value: 'auto', label: 'Auto layout' },
          { value: 'free', label: 'Free layout' },
        ]"
        @change="set('layout', $event)"
      />
      <Text v-if="d.layout === 'free'" as="small"
        >Position children with X and Y. Layers define reading order.</Text
      >
      <Stack variant="horizontal" class="design-row">
        <Label
          v-for="key in d.layout === 'free' ? ['padding', 'radius'] : ['gap', 'padding', 'radius']"
          :key="key"
          >{{ key === 'gap' ? 'Gap' : key === 'padding' ? 'Padding' : 'Radius' }}
          <DraftInput
            type="number"
            min="0"
            max="2048"
            :aria-label="'Stack ' + key"
            :value="d[key] === undefined ? '' : String(d[key])"
            placeholder="Auto"
            :disabled="disabled"
            @commit="number(key, $event.target.value)"
            @keydown.enter.prevent="$event.target.blur()"
          />
        </Label>
      </Stack>
      <Select
        v-if="d.layout !== 'free'"
        size="sm"
        :default-open="false"
        trigger-label="Stack alignment"
        search-label="Search alignment"
        :value="v('align', 'stretch')"
        :disabled="disabled"
        :options="choices(['start', 'center', 'end', 'stretch'])"
        @change="set('align', $event)"
      />
    </template>
    <template v-if="freeParent">
      <Stack variant="horizontal" class="design-row">
        <Label v-for="key in ['x', 'y']" :key="key"
          >{{ key.toUpperCase()
          }}<DraftInput
            type="number"
            min="-32768"
            max="32768"
            :aria-label="'Position ' + key.toUpperCase()"
            :value="String(v(key, 0))"
            :disabled="disabled"
            @commit="number(key, $event.target.value)"
            @keydown.enter.prevent="$event.target.blur()"
        /></Label>
      </Stack>
    </template>
    <Text v-if="locked" as="small">Unlock the containing layer to edit.</Text>
  </Stack>
</template>
<style scoped>
.layer-design {
  gap: 10px;
  padding: 14px 0;
  border-top: 1px solid var(--line);
}
.layer-toggle {
  gap: 4px;
  align-items: center;
}
.layer-toggle .text {
  font: inherit;
  color: var(--text);
  font-size: 11px;
}
.design-heading {
  justify-content: space-between;
  align-items: center;
}
.design-row {
  gap: 7px;
  align-items: end;
  flex-wrap: wrap;
}
.design-row > * {
  min-width: 0;
  flex: 1;
}
.design-row > label {
  flex: 1 1 70px;
}
.design-row > .layer-toggle {
  flex: 0 0 40px;
}
.design-row :deep(input[type='number']) {
  min-width: 0;
  padding-inline: 5px;
  font-variant-numeric: tabular-nums;
}
.design-size {
  gap: 5px;
}
.layer-design h2 {
  font: inherit;
  font-weight: 600;
  margin: 4px 0;
}
.layer-design label {
  display: grid;
  gap: 5px;
  min-width: 0;
  font-size: 12px;
}
.layer-design .select {
  min-width: 0;
  flex: 1;
}
.layer-design small {
  color: var(--muted);
  font-size: 11px;
}
</style>
