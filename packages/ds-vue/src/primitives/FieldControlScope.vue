<script setup lang="ts">
import { provide } from "vue";
import { FIELD_ASSOCIATION_KEY, type FieldContext } from "./hooks/useFieldAssociation.js";

const props = defineProps<{ context: FieldContext }>();
provide(FIELD_ASSOCIATION_KEY, props.context);
</script>

<template><slot /></template>
