<script setup>
import { computed, ref } from 'vue';
import { Button, Dialog, Input, Label, Select, Stack } from '@fsds/vue';

const props = defineProps({ doc: Object, pending: Boolean, error: String });
const { resource, columns } = props.doc.flow.collection;
const kind = ref('static');
const dynamic = computed(() => kind.value !== 'static');
const relation = computed(() =>
  props.doc.flow.relations.find((item) => kind.value === 'child:' + item.resource),
);
const sources = computed(() =>
  props.doc.flow.frames.filter((f) =>
    relation.value
      ? f.detail && f.resource === relation.value.parent
      : !f.detail && (!dynamic.value || f.repeats.length),
  ),
);
const columnOptions = computed(() =>
  (relation.value?.columns ?? columns).map((value) => ({ value, label: '{{' + value + '}}' })),
);
const prefix = computed(() =>
  relation.value && source.value
    ? source.value.file.split('/').slice(0, -1).join('/') + '/[' + relation.value.param + ']/'
    : '',
);
const heading = ref(columns.find((key) => key !== 'id') ?? 'id');
const body = ref('');
const origin = ref(
  sources.value.find((f) => f.file === props.doc.file)?.file ??
    sources.value.find((f) => f.name === props.doc.flow.root).file,
);
const source = computed(() => sources.value.find((frame) => frame.file === origin.value));
const row = ref();
const repeat = computed(() =>
  source.value?.repeats.includes(row.value) ? row.value : source.value?.repeats[0],
);
function selectType(value) {
  kind.value = value;
  const options = relation.value?.columns ?? columns;
  heading.value = options.find((key) => key !== 'id') ?? 'id';
  body.value = '';
  origin.value =
    sources.value.find((frame) => frame.file === props.doc.file)?.file ??
    source.value?.file ??
    sources.value[0]?.file;
}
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
const path = computed(() => (dynamic.value ? slug.value.replace(/\/\[id\](?:\.json)?$/, '') : slug.value));
function create() {
  const folders = path.value.split('/');
  const leaf = folders.pop();
  const binding = dynamic.value
    ? {
        resource: relation.value?.resource ?? resource,
        ...(!relation.value && { repeat: repeat.value }),
        heading: heading.value,
        ...(body.value && { body: body.value }),
      }
    : undefined;
  emit('create', {
    origin: origin.value,
    folders,
    slug: leaf,
    title: title.value,
    label: label.value,
    binding,
  });
}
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
      <Label>Page type</Label>
      <Select
        trigger-label="Page type"
        search-label="Search page types"
        :value="kind"
        :options="[
          { value: 'static', label: 'Static page' },
          { value: 'detail', label: resource + ' · Collection detail' },
          ...doc.flow.relations.map((item) => ({
            value: 'child:' + item.resource,
            label: item.resource + ' · Child of ' + item.parent,
          })),
        ]"
        :default-open="false"
        @change="selectType"
      />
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
        placeholder="guides/field-guide"
        @change="route = $event"
      />
      <small>pages/{{ prefix }}{{ path || '…' }}{{ dynamic ? '/[id]' : '' }}.json</small>
      <Stack v-if="dynamic" class="new-fields" variant="horizontal">
        <Stack>
          <Label>Heading</Label>
          <Select
            trigger-label="Heading field"
            search-label="Search heading fields"
            :options="columnOptions"
            :default-open="false"
            :value="heading"
            @change="heading = $event"
          />
        </Stack>
        <Stack>
          <Label>Body</Label>
          <Select
            trigger-label="Body field"
            search-label="Search body fields"
            :options="[{ value: '', label: 'None' }, ...columnOptions]"
            :default-open="false"
            :value="body"
            @change="body = $event"
          />
        </Stack>
      </Stack>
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
      <template v-if="dynamic && source?.repeats.length > 1">
        <Label>Repeated item</Label>
        <Select
          trigger-label="Repeated item"
          search-label="Search repeated items"
          :options="
            source.repeats.map((value, i) => ({
              value,
              label: i + 1 + ' · ' + source.layers.find((layer) => layer.id === value).label,
            }))
          "
          :default-open="false"
          :value="repeat"
          @change="row = $event"
        />
      </template>
      <Label for="new-link">Button label</Label>
      <Input
        id="new-link"
        aria-label="Button label"
        :value="label"
        placeholder="Open guide"
        @change="text = $event"
      />
      <p v-if="relation && !source" role="alert">
        Create and save a {{ relation.parent }} detail page first.
      </p>
      <p v-else-if="relation">
        Each {{ relation.parent }} record lists its own {{ relation.resource }}. Back returns to that record.
        Preview and the offline Vue build use public examples from resources.json.
      </p>
      <p v-else-if="dynamic && !source" role="alert">
        Add a list page with a repeated Stack for {{ resource }} first.
      </p>
      <p v-else-if="dynamic">
        Each item in <strong>{{ origin }}</strong> gets a button. It opens the matching {{ resource }} record
        by ID. Back returns to the list.
      </p>
      <p v-else>
        Designer adds a button to the end of <strong>{{ origin }}</strong
        >. The new page links back to it. Choose a static page so the link works with an empty collection.
      </p>
      <p v-if="blocked" role="alert">Save or discard changes to the current page first.</p>
      <p v-if="error" role="alert">{{ error }}</p>
    </Stack>
    <template #footer>
      <Button variant="secondary" :disabled="pending" @click="emit('cancel')">Cancel</Button>
      <Button
        :disabled="blocked || pending || !source || !title.trim() || !path || !label.trim()"
        @click="create"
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
.new-fields {
  gap: 12px;
}
.new-fields > * {
  min-width: 0;
  flex: 1;
  gap: 6px;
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
