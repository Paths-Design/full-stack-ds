<script>
  import { Stack, Text, Field, Input, Switch, Divider, Button, Progress } from "@fsds/svelte";
  let { tree, existing = new Map() } = $props();
  let values = $state.raw(existing);
  function update(name, value) { values = new Map(values).set(name, value); }
</script>
{#snippet render(node, initial)}
  {@const [type, body] = Object.entries(node)[0]}
  {@const {children, ...props} = body.props ?? {}}
  {@const value = values.has(props.name) ? values.get(props.name) : initial}
  {#if type === "fsds.Stack"}
    <Stack {...props} class={body.frame ? "trail-" + body.frame : undefined}>
      {#each children as child}{@render render(child)}{/each}
    </Stack>
  {:else if type === "app.Panorama"}
    <img class="panorama" alt="" src={body.src} />
  {:else if type === "fsds.Text"}
    <Text {...props} as={props.variant === "headline" ? "h1" : "p"}>{children}</Text>
  {:else if type === "fsds.Button"}
    {#if body.action === "save"}
      <span data-save><Button {...props}>{children}</Button></span>
    {:else}
    <a class={"button button--medium button--" + props.variant} href={body.href}>{children}</a>
    {/if}
  {:else if type === "fsds.Field"}
    <Field {...props}>
      {#snippet label()}{body.slots.label}{/snippet}
      {#snippet control()}{@render render(body.slots.control, body.initial)}{/snippet}
    </Field>
  {:else if type === "fsds.Input"}
    <Input {...props} value={value ?? ""} onChange={next => update(props.name, next)} />
  {:else if type === "fsds.Switch"}
    <Switch name={props.name} checked={value ?? props.defaultChecked} onChange={next => update(props.name, next)} />
  {:else if type === "fsds.Progress"}
    <Progress {...props} />
  {:else if type === "fsds.Divider"}
    <Divider />
  {:else}
    {@const invalid = (() => { throw Error("Unsupported component " + type); })()}
    {invalid}
  {/if}
{/snippet}
{@render render(tree)}
