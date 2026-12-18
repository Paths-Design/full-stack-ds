<script setup>
import { computed, ref } from 'vue';
import { Button, Dialog, Input, Label, Select, Stack } from '@fsds/vue';

const props = defineProps({ doc: Object, pending: Boolean, error: String });
const sources = computed(() => props.doc.flow.frames.filter((f) => !f.detail));
const origin = ref(
  sources.value.find((f) => f.file === props.doc.file)?.file ??
    sources.value.find((f) => f.name === props.doc.flow.root).file,
);
const blocked = computed(() => props.doc.dirty && origin.value !== props.doc.file);
const emit = defineEmits(['cancel', 'create']);
const title = ref(''),
  route = ref(null),
  text = ref(null);
const slug = computed(
  () =>
    route.value ??
    title.value
      .trim()
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 64),
);
const label = computed(() => text.value ?? title.value.trim());
</script>

<template>
  <Dialog
    :open="true"
    @open-change="!$event && !pending && emit('cancel')"
    close-label="Close dialog"
    aria-label="New page"
    class="designer-dialog page-review"
  >
    <template #title>New page</template>
    <Stack class="new-page">
      <Label for="new-title">Page title</Label>
      <Input
        id="new-title"
        aria-label="Page title"
        :value="title"
        placeholder="Field guide"
        @change="title = $event"
      />
      <Label for="new-route">Route</Label>
      <Input
        id="new-route"
        aria-label="Route"
        :value="slug"
        placeholder="field-guide"
        @change="route = $event"
      />
      <small>pages/{{ slug || '…' }}.json</small>
      <Label>Link from</Label>
      <Select
        trigger-label="Link from"
        search-label="Search origin pages"
        :value="origin"
        :options="sources.map((f) => ({ value: f.file, label: f.file }))"
        :default-open="false"
        :disabled="doc.dirty"
        @change="origin = $event"
      />
      <Label for="new-link">Button label</Label>
      <Input
        id="new-link"
        aria-label="Button label"
        :value="label"
        placeholder="Open guide"
        @change="text = $event"
      />
      <p>
        Designer adds a button to the end of <strong>{{ origin }}</strong
        >. The new page links back to it. Choose a static page so the link works with an empty collection.
      </p>
      <p v-if="blocked" role="alert">Save or discard changes to the detail page first.</p>
      <p v-if="error" role="alert">{{ error }}</p>
    </Stack>
    <template #footer>
      <Button variant="secondary" :disabled="pending" @click="emit('cancel')">Cancel</Button>
      <Button
        :disabled="blocked || pending || !title.trim() || !slug || !label.trim()"
        @click="emit('create', { origin, slug, title, label })"
        >Add &amp; connect</Button
      >
    </template>
  </Dialog>
</template>
<style scoped>
.new-page {
  gap: 8px;
  overflow-wrap: anywhere;
  --fsds-input-design-root-background-fill: var(--fill);
  --fsds-input-design-root-foreground-color: var(--text);
  --fsds-input-design-root-border-color: var(--line);
  --fsds-input-design-focus-border-color: #579bff;
  --fsds-input-design-focus-focus-color: #579bff;
}
.new-page :deep(input) {
  font: inherit;
  width: 100%;
  box-sizing: border-box;
}
.new-page small {
  font-family: monospace;
  color: var(--muted);
}
.new-page p {
  margin: 8px 0 0;
  line-height: 1.5;
}
.new-page [role='alert'] {
  color: #fb8a7e;
}
</style>
