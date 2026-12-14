# @fsds/svelte

Node 22.19 or later is required for Node tooling and package consumption. Browser runtime requirements follow the framework peers.

Full Stack DS components for svelte.

Install the framework peer dependencies declared in package.json and @fsds/tokens. Component props and public data types are exported from the package root.

```svelte
<script lang="ts">
  import { Button } from '@fsds/svelte';
  import '@fsds/tokens/tokens.css';
  import '@fsds/svelte/styles.css';
</script>

<Button>Continue</Button>
```

The library ships Svelte components for compilation by the consuming Svelte application.

Component-specific semantics, composition examples, and supported behavior are documented in the [repository](https://github.com/Paths-Design/full-stack-ds). A package build alone does not establish accessibility or native device compatibility for every component.

## License

MIT, copyright DesignPaths, LLC. The bundled THIRD_PARTY_NOTICES preserves upstream Lucide and Feather attribution and license texts. The distributed icon catalog excludes the adapted glyphs identified there.
