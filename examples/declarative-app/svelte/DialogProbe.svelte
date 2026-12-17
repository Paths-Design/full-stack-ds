<script>
  import { Dialog, Field, Input } from "@fsds/svelte";
</script>
<Dialog closeLabel="Close planner" defaultOpen={true} dismissible={true}>
  {#snippet title()}Planner{/snippet}
  <Field name="time">
    {#snippet label()}Departure{/snippet}
    {#snippet control()}<Input name="time" />{/snippet}
  </Field>
</Dialog>
