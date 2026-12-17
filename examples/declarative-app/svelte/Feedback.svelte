<script>
  import { Dialog, Text, Button, Toast } from "@fsds/svelte";
  let { tree, close } = $props();
  const onOpenChange = open => { if (!open) close(); };
</script>
{#if tree["fsds.Toast"]}
  <Toast {...tree["fsds.Toast"].props} {onOpenChange} />
{:else}
  {@const dialog = tree["fsds.Dialog"]}
  {@const body = dialog.props.children["fsds.Text"].props}
  {@const button = dialog.slots.footer["fsds.Button"]}
  <Dialog closeLabel={dialog.props.closeLabel} open={dialog.props.open} size={dialog.props.size} dismissible={dialog.props.dismissible} {onOpenChange}>
    {#snippet title()}{dialog.slots.title}{/snippet}
    <Text variant={body.variant}>{body.children}</Text>
    {#snippet footer()}<Button variant={button.props.variant} onClick={()=>close(button.action)}>{button.props.children}</Button>{/snippet}
  </Dialog>
{/if}
