<script lang="ts">
// @generated:start imports

// @generated:end

// @custom:start imports

// @custom:end

// @generated:start types


function fsdsDecorativeContent(value: unknown): string {
  const text = String(value ?? "");
  return text === "" ? "none" : '"' + Array.from(text, character => "\\" + character.codePointAt(0)!.toString(16) + " ").join("") + '" / ""';
}
// @generated:end

// @custom:start types

// @custom:end

// @generated:start props
interface Props {
  ariaLabel: string;
  separator?: string;
  class?: string;
  children?: import('svelte').Snippet;
}

let { ariaLabel, separator = "/", class: className, children }: Props = $props();
// @generated:end

// @generated:start classes
const classes = $derived(
  [
    "breadcrumbs",
    className,
  ].filter(Boolean).join(" ")
);
// @generated:end

// @custom:start trailing

// @custom:end
</script>

<nav class={classes} aria-label={ariaLabel} data-fsds-component="breadcrumbs" data-fsds-box="">
  <ol class={'breadcrumbs__list'} style:--fsds-breadcrumbs-child-separator={fsdsDecorativeContent(separator)}>
    {@render children?.()}
  </ol>
</nav>
