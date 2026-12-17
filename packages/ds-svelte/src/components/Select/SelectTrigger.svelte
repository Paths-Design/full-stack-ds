<script lang="ts">
// @generated:start imports
import { Stack } from "../../primitives/index.js";
import type { HTMLAttributes } from "svelte/elements";
// @generated:end

// @custom:start imports

// @custom:end

// @generated:start props
interface Props extends HTMLAttributes<HTMLElement> {
  class?: string;
  "data-testid"?: string;
  children?: import('svelte').Snippet;
}

let { class: className, "data-testid": dataTestid, children, ...rest }: Props = $props();
// @generated:end

// @generated:start classes
const classes = $derived(["select__trigger", className].filter(Boolean).join(" "));
// @generated:end

// @custom:start trailing

// @custom:end
</script>

<Stack {...rest} as="button" role="combobox" class={classes} data-testid={dataTestid}>
  {@render children?.()}
</Stack>
