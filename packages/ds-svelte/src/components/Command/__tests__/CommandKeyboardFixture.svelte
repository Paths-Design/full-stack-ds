<script lang="ts">
import Command from "../Command.svelte";
import CommandItem from "../CommandItem.svelte";

let { showFirst = true, onActivate }: {
  showFirst?: boolean;
  onActivate: (label: string) => void;
} = $props();
</script>

<Command open={true} label="الأوامر" searchLabel="البحث" placeholder="ابحث" emptyMessage="لا نتائج">
  {#snippet items()}
    {#if showFirst}
      <CommandItem onclick={() => onActivate("فتح")}>فتح</CommandItem>
    {/if}
    <CommandItem aria-disabled="true" onclick={() => onActivate("معطّل")}>معطّل</CommandItem>
    <div hidden>
      <CommandItem onclick={() => onActivate("مخفي")}>مخفي</CommandItem>
    </div>
    <CommandItem id="save-action" onclick={() => onActivate("حفظ")}>حفظ</CommandItem>
  {/snippet}
</Command>
