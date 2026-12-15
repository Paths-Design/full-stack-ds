<script>
  import { Stack, Text, Field, Input, Switch, Button, Divider } from "@fsds/svelte";
  import { webSession } from "../web.mjs";

  let state = $state.raw();
  const session = webSession(value => { state = value; });
</script>

{#snippet render(node)}
  {@const [type, body] = Object.entries(node)[0]}
  {@const {children, ...props} = body.props ?? {}}
  {@const update = value => session.update(props.name, value)}
  {#if type === "fsds.Stack"}
    <Stack {...props} class={body.frame ? "trail-" + body.frame : undefined}>
      {#each children as child}
        {@render render(child)}
      {/each}
    </Stack>
  {:else if type === "app.Panorama"}
    <img class="panorama" alt="" src={state.scene} />
  {:else if type === "fsds.Text"}
    <Text {...props} as={props.variant === "headline" ? "h1" : "p"}>{children}</Text>
  {:else if type === "fsds.Button"}
    <Button {...props} onClick={() => session.activate(body)}>{children}</Button>
  {:else if type === "fsds.Field"}
    <Field {...props}>
      {#snippet label()}{body.slots.label}{/snippet}
      {#snippet control()}{@render render(body.slots.control)}{/snippet}
    </Field>
  {:else if type === "fsds.Input"}
    <Input {...props} value={state.values.get(props.name) ?? ""} onChange={update} />
  {:else if type === "fsds.Switch"}
    <Switch name={props.name} checked={state.values.get(props.name) ?? props.defaultChecked} onChange={update} />
  {:else if type === "fsds.Divider"}
    <Divider />
  {/if}
{/snippet}

<div data-theme={state.mode} style={Object.entries(state.style).map(([k,v]) => k + ":" + v).join(";")}>
  {#key state.current}
    <section>
      {#if state.status}<div role="status">{state.status}</div>{/if}
      {@render render(state.tree)}
    </section>
  {/key}
</div>
