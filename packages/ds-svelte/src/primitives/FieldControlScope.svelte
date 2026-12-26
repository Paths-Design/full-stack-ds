<script lang="ts">
  import type { Snippet } from "svelte";
  import { provideFieldAssociation, type FieldAssociation } from "./behaviors/fieldAssociation.js";

  let { association, content }: { association: () => FieldAssociation; content?: Snippet } = $props();
  provideFieldAssociation(() => association());
</script>

{@render content?.()}
