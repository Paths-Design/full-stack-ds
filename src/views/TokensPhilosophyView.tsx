import { Card, Links, NavList, NavListItem, Stack, Table, TableBody, TableCell, TableHead, TableHeaderCell, TableRow  } from "@fsds/react";
import { buildHref, type TokensTab } from "../router";
import { CodeViewer } from "../components/CodeViewer";

interface TokensPhilosophyViewProps {
  tab: TokensTab;
}

// Eleven peer topics overflow any single tab row (flex shrink wrapped every
// label mid-phrase), and route-level navigation is a nav, not a tablist.
// The view presents the topics as a grouped rail: sticky beside the article
// on wide viewports, wrapping clusters on narrow ones. Grouping is visual
// only — the router's flat TokensTab values and hash deep links are
// unchanged.
const TOPIC_GROUPS: {
  label: string;
  items: { value: TokensTab; label: string }[];
}[] = [
  {
    label: "The model",
    items: [
      { value: "overview", label: "Philosophy" },
      { value: "core-vs-semantic", label: "Core vs semantic" },
      { value: "token-naming", label: "Naming" },
    ],
  },
  {
    label: "Slots & variants",
    items: [
      { value: "box-model-primitive", label: "Box-model primitive" },
      { value: "variant-redirection", label: "Variant redirection" },
    ],
  },
  {
    label: "Theming",
    items: [{ value: "theming", label: "Multi-brand theming" }],
  },
  {
    label: "Build pipeline",
    items: [
      { value: "dtcg-formats", label: "DTCG formats" },
      { value: "resolver-module", label: "Resolver" },
      { value: "schema-validation", label: "Schema & validation" },
      { value: "build-outputs", label: "Build outputs" },
    ],
  },
  {
    label: "Accessibility",
    items: [{ value: "accessibility", label: "Contrast, motion & focus" }],
  },
];

export function TokensPhilosophyView({ tab }: TokensPhilosophyViewProps) {
  return (
    <div className="page">
      <p className="page-eyebrow">Foundations · Tokens</p>
      <h1 className="page-title">Design tokens philosophy</h1>
      <p className="page-lede">
        A two-tier architecture that separates &ldquo;what values exist&rdquo;
        from &ldquo;how values are used&rdquo; — enabling scalable theming and
        consistent design decisions without rewriting components.
      </p>

      <div className="topic-layout">
        <NavList ariaLabel="Tokens philosophy topics" className="topic-rail">
          {TOPIC_GROUPS.map((group) => (
            <NavListItem key={group.label} className="topic-group-host">
              <p className="topic-group-label">{group.label}</p>
              <ul className="topic-group-items">
                {group.items.map((topic) => (
                  <li key={topic.value}>
                    <Links
                      href={buildHref({ kind: "tokens-philosophy", tab: topic.value })}
                      className={`topic-link${tab === topic.value ? " topic-link--active" : ""}`}
                      aria-current={tab === topic.value ? "page" : undefined}
                    >
                      {topic.label}
                    </Links>
                  </li>
                ))}
              </ul>
            </NavListItem>
          ))}
        </NavList>

        <div className="topic-content">
          {tab === "overview" && <OverviewPanel />}
          {tab === "core-vs-semantic" && <CoreVsSemanticPanel />}
          {tab === "box-model-primitive" && <BoxModelPrimitivePanel />}
          {tab === "variant-redirection" && <VariantRedirectionPanel />}
          {tab === "token-naming" && <TokenNamingPanel />}
          {tab === "theming" && <ThemingPanel />}
          {tab === "dtcg-formats" && <DtcgFormatsPanel />}
          {tab === "resolver-module" && <ResolverModulePanel />}
          {tab === "schema-validation" && <SchemaValidationPanel />}
          {tab === "build-outputs" && <BuildOutputsPanel />}
          {tab === "accessibility" && <A11yTokensPanel />}
        </div>
      </div>
    </div>
  );
}

function OverviewPanel() {
  return (
    <article>
      <h2>The core philosophy: separation of concerns</h2>
      <p>
        Our token system is built on a fundamental principle:{" "}
        <strong>separate raw values from their semantic purpose</strong>. This
        isn&apos;t just organizational tidiness — it&apos;s a governance
        strategy that enables theming, brand switching, and systematic evolution
        without breaking components.
      </p>
      <p>
        When a designer specifies <code>semantic.color.foreground.primary</code>
        , they aren&apos;t picking a hex value. They&apos;re invoking a decision
        about hierarchy, contrast, and brand expression that has already been
        vetted. The token can be remapped to a different palette entry or tuned
        for light and dark modes, but its role and intent remain constant.
      </p>

      <h2>The three layers</h2>
      <p>
        Each layer represents a different level of abstraction, stability, and
        audience. Understanding where a token belongs helps teams make better
        decisions about naming, ownership, and extensibility.
      </p>
      <LayerGrid
        layers={[
          {
            number: "1",
            title: "Core tokens",
            tagline: "Raw values with no inherent meaning.",
            body: (
              <>
                The <strong>core layer</strong> defines primitives — the
                building blocks. Color palettes, spacing scales, typography
                ramps, motion durations. These are intentionally meaningless in
                terms of UI purpose:{" "}
                <code>core.color.palette.neutral.600</code> is just a gray —
                it doesn&apos;t say &ldquo;use me for text&rdquo; or &ldquo;use
                me for borders.&rdquo;
              </>
            ),
            meta: [
              { dt: "Examples", dd: "core.color.palette.blue.500, core.spacing.size.04" },
              { dt: "Stability", dd: "Rarely changes; the physics of the system" },
              { dt: "Audience", dd: "System maintainers, token authors" },
            ],
          },
          {
            number: "2",
            title: "Semantic tokens",
            tagline: "Purpose and meaning assigned to primitives.",
            body: (
              <>
                The <strong>semantic layer</strong> assigns roles by referencing
                core tokens. This is the theming surface — where brands diverge,
                accessibility constraints are enforced, and most designers
                interact with the system.
              </>
            ),
            meta: [
              { dt: "Examples", dd: "semantic.color.foreground.primary, semantic.color.background.danger" },
              { dt: "Stability", dd: "Names stable; values change per theme/brand" },
              { dt: "Audience", dd: "Product designers, component authors" },
            ],
          },
          {
            number: "3",
            title: "Component-local slots",
            tagline: "Per-component themable surface, scoped to .<cssPrefix>.",
            body: (
              <>
                The <strong>component layer</strong> declares slots on the
                component&apos;s root selector — <code>button.color.background.default</code>,{" "}
                <code>card.spacing.padding</code>. These are CSS custom
                properties prefixed by the component name; they alias back to
                semantic tokens but exist on{" "}
                <code>.&lt;cssPrefix&gt;</code> so brand authors can override
                per component without affecting siblings. Variant selectors
                like <code>.button--primary</code> redefine these slots at
                scope (see &ldquo;Variant redirection&rdquo;).
              </>
            ),
            meta: [
              { dt: "Examples", dd: "button.color.background.default, card.spacing.padding" },
              { dt: "Stability", dd: "Per-component vocabulary; tracks the component contract" },
              { dt: "Audience", dd: "Component authors, brand customizers" },
            ],
          },
          {
            number: "4",
            title: "Box-model primitive slots",
            tagline: "A universal 14-slot pool every component inherits.",
            body: (
              <>
                Above component-local slots sits the <strong>box-model primitive</strong> — a
                closed pool of 14 unscoped slots (<code>--fsds-box-model-padding-inline-start</code>,{" "}
                <code>--fsds-box-model-min-height</code>, etc.) automatically
                declared on every component&apos;s root. Defaults flow from
                the component&apos;s <code>category</code> (action / input /
                surface / feedback / glyph / display / structure). The pool
                is the same for every component; the resolution differs by
                category and per-component override.
              </>
            ),
            meta: [
              { dt: "Examples", dd: "box-model.padding-inline-start, box-model.gap" },
              { dt: "Stability", dd: "Closed enum; new slots require schema extension" },
              { dt: "Audience", dd: "Consumer apps overriding sizing per instance" },
            ],
          },
        ]}
      />

      <h2>Mode-aware tokens via extensions</h2>
      <p>
        Rather than duplicating token files for light/dark themes, we use{" "}
        <code>$extensions.design.paths</code> to encode both variants in a
        single definition:
      </p>
      <CodeBlock
        code={`{
  "foreground": {
    "primary": {
      "$type": "color",
      "$value": "{core.color.mode.dark}",
      "$extensions": {
        "design.paths.light": "{core.color.mode.dark}",
        "design.paths.dark": "{core.color.mode.light}"
      }
    }
  }
}`}
        filename="semantic/color.tokens.json"
      />

      <h2>The reference chain</h2>
      <p>
        Tokens form a directed graph where each layer can reference tokens from
        the same or lower layers. The depth you choose determines how changes
        cascade:
      </p>
      <Table contentLabel="Table content" className="props-table" ariaLabel="Token layer reference chain">
        <TableHead>
          <TableRow>
            <TableHeaderCell>Layer</TableHeaderCell>
            <TableHeaderCell>Contains</TableHeaderCell>
            <TableHeaderCell>Can reference</TableHeaderCell>
          </TableRow>
        </TableHead>
        <TableBody>
          <TableRow>
            <TableCell>Core</TableCell>
            <TableCell>Raw values only</TableCell>
            <TableCell>Nothing (leaf nodes)</TableCell>
          </TableRow>
          <TableRow>
            <TableCell>Semantic</TableCell>
            <TableCell>Aliases with purpose</TableCell>
            <TableCell>Core or other semantic tokens</TableCell>
          </TableRow>
          <TableRow>
            <TableCell>Component-local slots</TableCell>
            <TableCell>Per-component CSS custom properties on <code>.&lt;cssPrefix&gt;</code></TableCell>
            <TableCell>Semantic or core tokens</TableCell>
          </TableRow>
          <TableRow>
            <TableCell>Box-model primitive slots</TableCell>
            <TableCell>Universal 14-slot pool on every component root</TableCell>
            <TableCell>Semantic tokens (typically category-keyed)</TableCell>
          </TableRow>
        </TableBody>
      </Table>

      <h2>The golden rule</h2>
      <Card className="showcase-card showcase-card--inset">
        <strong>Never use raw values in components.</strong> Always reference
        tokens so the entire system can be re-themed by changing a single
        source file. This isn&apos;t just about efficiency — it&apos;s a
        structural guarantee of consistency.
      </Card>
    </article>
  );
}

function CoreVsSemanticPanel() {
  return (
    <article>
      <h2>The stable contract</h2>
      <p>
        Design tokens should be a stable contract between the design layer and
        the structure layer in a design system. When a system inevitably goes
        through a rebrand, we want the surface layer to be quick to adopt and
        change, while maintenance of those changes requires minimal effort.
      </p>
      <p>
        We achieve this through layered abstraction — encoding design decisions
        into the structure of our components while offering small escape
        hatches for maintainers. The question isn&apos;t whether to use layers,
        but <strong>at what depth do you want to make changes?</strong>
      </p>

      <h2>The tree model of abstraction</h2>
      <CodeBlock
        code={`Depth 0: Raw Value          →  #fafafa
    ↓
Depth 1: Primitive          →  neutral-100
    ↓
Depth 2: Semantic           →  surface-primary
    ↓
Depth 3: Component slot     →  card.color.background.default
    ↓
Depth 4: Cascade scope      →  .card--primary, .card:hover, .card:disabled
                               redefine the slot at scope`}
      />
      <p>
        If you have a change that affects many items, would you rather chase
        down 700+ uses of the same value at the component level, or change one
        value further up the tree and let it cascade down?
      </p>
      <p>
        Depth 4 is not &ldquo;a deeper token&rdquo; — it&apos;s the same slot
        resolving differently in a different selector scope. State and
        variant don&apos;t introduce new slot names; they re-point existing
        slots at the right scope, and the CSS cascade does the rest. See
        &ldquo;Variant redirection&rdquo; for the realized pattern.
      </p>

      <h3>Depth trade-offs</h3>
      <Table contentLabel="Table content" className="props-table" ariaLabel="Token abstraction depth trade-offs">
        <TableHead>
          <TableRow>
            <TableHeaderCell>Depth</TableHeaderCell>
            <TableHeaderCell>Abstraction level</TableHeaderCell>
            <TableHeaderCell>Change impact</TableHeaderCell>
          </TableRow>
        </TableHead>
        <TableBody>
          <TableRow><TableCell>0</TableCell><TableCell>Raw value</TableCell><TableCell>Changes everything using that value</TableCell></TableRow>
          <TableRow><TableCell>1</TableCell><TableCell>Primitive</TableCell><TableCell>Changes all semantics referencing it</TableCell></TableRow>
          <TableRow><TableCell>2</TableCell><TableCell>Semantic</TableCell><TableCell>Changes all components using that role</TableCell></TableRow>
          <TableRow><TableCell>3</TableCell><TableCell>Component slot</TableCell><TableCell>Changes one component&apos;s appearance at root</TableCell></TableRow>
          <TableRow><TableCell>4</TableCell><TableCell>Cascade scope</TableCell><TableCell>Changes the slot&apos;s value at a variant or state scope</TableCell></TableRow>
        </TableBody>
      </Table>

      <h2>Semantic tokens can reference other semantics</h2>
      <p>
        A key insight: semantic tokens aren&apos;t limited to referencing only
        core tokens. They can reference other semantic tokens when it makes
        sense for the abstraction.
      </p>
      <CodeBlock
        code={`// Semantic referencing core (base role)
{
  "status": {
    "danger": {
      "$type": "color",
      "$value": "{core.color.palette.red.500}"
    }
  }
}

// Semantic referencing semantic (derived role)
{
  "components": {
    "button": {
      "danger": {
        "background": { "$value": "{semantic.color.status.danger}" }
      }
    },
    "alert": {
      "danger": {
        "border": { "$value": "{semantic.color.status.danger}" }
      }
    }
  }
}`}
      />
      <p>
        Now if you change <code>status.danger</code>, both the button and alert
        update together. This is the power of choosing the right depth of
        abstraction.
      </p>

      <h2>Pitfalls to avoid</h2>
      <h3>1. Raw values in semantic tokens</h3>
      <p>
        Semantic tokens should <strong>never</strong> contain raw values. This
        breaks the reference chain and prevents systematic updates.
      </p>
      <CodeBlock
        code={`// BAD: Raw value in semantic token
{ "foreground": { "primary": { "$value": "#141414" } } }

// GOOD: Reference to core token
{ "foreground": { "primary": { "$value": "{core.color.mode.dark}" } } }`}
      />

      <h3>2. Circular references</h3>
      <p>
        While semantic-to-semantic references are valid, they cannot form
        cycles. The validator catches these at build time.
      </p>

      <h3>3. Using core tokens directly in components</h3>
      <p>
        Components should use semantic tokens, not core tokens. This ensures
        theming works correctly and design decisions stay centralized.
      </p>

      <h3>4. Wrong depth of abstraction</h3>
      <p>
        Choose the depth that matches how you expect changes to cascade. Too
        shallow means more manual updates; too deep means less flexibility.
      </p>
    </article>
  );
}

function BoxModelPrimitivePanel() {
  return (
    <article>
      <h2>The closed slot pool every component inherits</h2>
      <p>
        Before this primitive existed, every component author had to remember
        to declare their own padding, gap, sizing slots — and consumers had
        no reliable surface to override them. Some components had{" "}
        <code>min-height</code>, some didn&apos;t. Naming drifted; per-side
        granularity was inconsistent. The injection-mold pattern fixes this
        by giving every component a stable substrate.
      </p>

      <h2>The 14 slots</h2>
      <p>
        Defined once in{" "}
        <code>packages/ds-contracts/box-model.primitive.schema.json</code>{" "}
        with <code>additionalProperties: false</code> — new slot names
        require a deliberate schema edit, not a per-component decision:
      </p>
      <Table contentLabel="Table content" className="props-table" ariaLabel="Box-model primitive slots">
        <TableHead>
          <TableRow><TableHeaderCell>Slot</TableHeaderCell><TableHeaderCell>Default</TableHeaderCell><TableHeaderCell>Consumed by</TableHeaderCell></TableRow>
        </TableHead>
        <TableBody>
          <TableRow><TableCell><code>box-model.padding</code></TableCell><TableCell><code>0</code></TableCell><TableCell>shorthand (no auto-consumer)</TableCell></TableRow>
          <TableRow><TableCell><code>box-model.padding-block</code></TableCell><TableCell><code>0</code></TableCell><TableCell>shorthand</TableCell></TableRow>
          <TableRow><TableCell><code>box-model.padding-block-start</code></TableCell><TableCell><code>0</code></TableCell><TableCell><code>padding-block-start</code></TableCell></TableRow>
          <TableRow><TableCell><code>box-model.padding-block-end</code></TableCell><TableCell><code>0</code></TableCell><TableCell><code>padding-block-end</code></TableCell></TableRow>
          <TableRow><TableCell><code>box-model.padding-inline</code></TableCell><TableCell><code>0</code></TableCell><TableCell>shorthand</TableCell></TableRow>
          <TableRow><TableCell><code>box-model.padding-inline-start</code></TableCell><TableCell><code>0</code></TableCell><TableCell><code>padding-inline-start</code></TableCell></TableRow>
          <TableRow><TableCell><code>box-model.padding-inline-end</code></TableCell><TableCell><code>0</code></TableCell><TableCell><code>padding-inline-end</code></TableCell></TableRow>
          <TableRow><TableCell><code>box-model.gap</code></TableCell><TableCell><code>0</code></TableCell><TableCell><code>gap</code></TableCell></TableRow>
          <TableRow><TableCell><code>box-model.width</code></TableCell><TableCell><code>auto</code></TableCell><TableCell><code>width</code></TableCell></TableRow>
          <TableRow><TableCell><code>box-model.min-width</code></TableCell><TableCell><code>0</code></TableCell><TableCell><code>min-width</code></TableCell></TableRow>
          <TableRow><TableCell><code>box-model.max-width</code></TableCell><TableCell><code>none</code></TableCell><TableCell><code>max-width</code></TableCell></TableRow>
          <TableRow><TableCell><code>box-model.height</code></TableCell><TableCell><code>auto</code></TableCell><TableCell><code>height</code></TableCell></TableRow>
          <TableRow><TableCell><code>box-model.min-height</code></TableCell><TableCell><code>0</code></TableCell><TableCell><code>min-height</code></TableCell></TableRow>
          <TableRow><TableCell><code>box-model.max-height</code></TableCell><TableCell><code>none</code></TableCell><TableCell><code>max-height</code></TableCell></TableRow>
        </TableBody>
      </Table>
      <p>
        Logical axes (<code>block</code>/<code>inline</code>) only — no
        physical <code>top</code>/<code>right</code>/<code>bottom</code>/<code>left</code>{" "}
        slots. RTL correctness by construction.
      </p>

      <h2>Category-driven defaults</h2>
      <p>
        Each component contract declares a <code>category</code>. The
        category determines which semantic tokens the box-model slots
        resolve to:
      </p>
      <Table contentLabel="Table content" className="props-table" ariaLabel="Component category-driven box-model defaults">
        <TableHead>
          <TableRow><TableHeaderCell>Category</TableHeaderCell><TableHeaderCell>Typical components</TableHeaderCell><TableHeaderCell>Defaults map to</TableHeaderCell></TableRow>
        </TableHead>
        <TableBody>
          <TableRow><TableCell><code>action</code></TableCell><TableCell>Button, Switch, ToggleSwitch</TableCell><TableCell><code>semantic.action.size.medium.*</code></TableCell></TableRow>
          <TableRow><TableCell><code>input</code></TableCell><TableCell>Input, Select, Checkbox, TextField</TableCell><TableCell><code>semantic.input.size.medium.*</code></TableCell></TableRow>
          <TableRow><TableCell><code>surface</code></TableCell><TableCell>Card, Sheet, Dialog, Popover</TableCell><TableCell><code>semantic.surface.size.*</code></TableCell></TableRow>
          <TableRow><TableCell><code>feedback</code></TableCell><TableCell>Alert, Banner, Progress, Skeleton</TableCell><TableCell><code>semantic.feedback.size.*</code></TableCell></TableRow>
          <TableRow><TableCell><code>glyph</code></TableCell><TableCell>Icon, Avatar, Badge, ProfileFlag</TableCell><TableCell><code>semantic.glyph.size.medium.extent</code> (square)</TableCell></TableRow>
          <TableRow><TableCell><code>display</code></TableCell><TableCell>Text, Label, Chip, Image, Links, Stat</TableCell><TableCell><code>semantic.display.size.gap</code> only (size-to-content)</TableCell></TableRow>
          <TableRow><TableCell><code>structure</code></TableCell><TableCell>Table, Tabs, Accordion, NavList</TableCell><TableCell><code>semantic.structure.size.gap</code> only (children carry padding)</TableCell></TableRow>
        </TableBody>
      </Table>
      <p>
        The taxonomy is a starting point. A component whose category default
        is wrong overrides the specific slot in its own{" "}
        <code>tokens.json</code> — author intent wins over category default.
      </p>

      <h2>The .css / .tokens.css layering rule</h2>
      <p>
        Every generated component emits two CSS files. The split is
        load-bearing:
      </p>
      <CodeBlock
        code={`/* Button.css — durable structure. Variants do not override these. */
.button {
  display: inline-flex;
  align-items: center;
  cursor: pointer;
  padding-block-start: var(--fsds-box-model-padding-block-start);
  padding-inline-start: var(--fsds-box-model-padding-inline-start);
  background-color: var(--fsds-button-color-background-default);
  color: var(--fsds-button-color-foreground-default);

  &:hover  { background-color: var(--fsds-button-color-background-hover); }
  &:active { background-color: var(--fsds-button-color-background-active); }
  &:disabled { background-color: var(--fsds-button-color-background-disabled); }
}`}
        filename="Button.css"
      />
      <CodeBlock
        code={`/* Button.tokens.css — slot RESOLUTIONS at every scope. */
.button {
  --fsds-box-model-padding-block-start: var(--fsds-semantic-action-size-medium-padding-block, 8px);
  --fsds-button-color-background-default: var(--fsds-semantic-color-action-background-primary-default);
  --fsds-button-color-background-hover:   var(--fsds-semantic-interaction-background-hover);
  --fsds-button-color-background-active:  var(--fsds-semantic-interaction-background-active);
}

.button--primary {
  --fsds-button-color-background-default: var(--fsds-semantic-color-action-background-primary-default);
  --fsds-button-color-background-hover:   var(--fsds-semantic-color-action-background-primary-hover);
  --fsds-button-color-background-active:  var(--fsds-semantic-color-action-background-primary-active);
}

.button--small {
  --fsds-box-model-padding-block-start: var(--fsds-semantic-action-size-small-padding-block, 4px);
}`}
        filename="Button.tokens.css"
      />
      <p>
        <strong>Rule of thumb:</strong> if a variant changes the rule, it
        belongs in <code>.css</code>. If a variant changes the resolved
        value, it belongs in <code>.tokens.css</code>.
      </p>
      <ul>
        <li><strong>.css</strong> holds the structural surface — layout literals (display, align-items, cursor), state pseudo-class rules (<code>:hover</code>, <code>:active</code>, <code>:focus</code>, <code>:disabled</code>, <code>:visited</code>, <code>:read-only</code>), and the CSS-property reads that consume slots.</li>
        <li><strong>.tokens.css</strong> holds the resolutions — root-scope slot declarations, plus every variant scope (<code>.button--primary</code>, <code>.button--small</code>) that redefines slots.</li>
      </ul>
      <p>
        Brand authors only ever touch the <code>.tokens.css</code>-equivalent
        surface (the global brand layer for global tokens, or per-component
        overrides via <code>@layer</code> rules). They never need to think
        about CSS property names — only slot names.
      </p>

      <h2>Portal-aware scope discipline</h2>
      <p>
        Components whose contract sets <code>behavior.portal.enabled</code>{" "}
        (Dialog, Popover, Tooltip, Toast) hoist their component-local slots
        to <code>:root</code> so the portaled content can read them from
        outside the <code>.&lt;cssPrefix&gt;</code> ancestor. But{" "}
        <strong>box-model slots stay on <code>.&lt;cssPrefix&gt;</code></strong> —{" "}
        they&apos;re unscoped names, so hoisting them to <code>:root</code>{" "}
        would let two simultaneously-open portal components race for the
        same value. Per-component override discipline is preserved.
      </p>

      <h2>How to override</h2>
      <p>
        From a component contract — author the slot in{" "}
        <code>&lt;Name&gt;.tokens.json</code>:
      </p>
      <CodeBlock
        code={`{
  "box-model.padding-inline-start": {
    "resolvesTo": "core.spacing.size.05",
    "fallback": "12px"
  },
  "box-model.min-height": {
    "resolvesTo": "core.dimension.actionMinHeight",
    "fallback": "36px"
  }
}`}
        filename="Button.tokens.json"
      />
      <p>From app code — set the CSS custom property on any ancestor:</p>
      <CodeBlock
        code={`.my-tall-button .button {
  --fsds-box-model-min-height: 64px;
}

/* Every Dialog instance gets a wider max-width: */
.dialog {
  --fsds-box-model-max-width: 720px;
}`}
        filename="app.css"
      />
      <p>
        The consumer line in <code>.css</code> reads{" "}
        <code>min-height: var(--fsds-box-model-min-height)</code>, so the
        override changes the rendered size. No <code>!important</code>, no
        specificity fight — the slot is the single read site, and the
        cascade resolves it at the most specific declaration.
      </p>
    </article>
  );
}

function VariantRedirectionPanel() {
  return (
    <article>
      <h2>State slots are first-class siblings, not scope redirections</h2>
      <p>
        A component&apos;s state-specific values live as <em>parallel
        slots</em> in <code>tokens.json</code>, not as scope-redirections
        of a single default slot:
      </p>
      <CodeBlock
        code={`// Button.tokens.json — state slots as siblings
{
  "button.color.background.default":  { "resolvesTo": "semantic.color.action.background.primary.default" },
  "button.color.background.hover":    { "resolvesTo": "semantic.interaction.background.hover" },
  "button.color.background.active":   { "resolvesTo": "semantic.interaction.background.active" },
  "button.color.background.disabled": { "resolvesTo": "semantic.color.action.background.primary.disabled" }
}`}
        filename="Button.tokens.json"
      />
      <p>
        The structural state pseudo-class rules in <code>.css</code> read
        the <em>state-specific</em> slot, not the default-scope-redirected
        slot:
      </p>
      <CodeBlock
        code={`.button {
  background-color: var(--fsds-button-color-background-default);

  &:hover    { background-color: var(--fsds-button-color-background-hover); }
  &:active   { background-color: var(--fsds-button-color-background-active); }
  &:disabled { background-color: var(--fsds-button-color-background-disabled); }
}`}
        filename="Button.css"
      />

      <h2>Variants redefine all state slots at variant scope</h2>
      <p>
        A variant selector populates every state slot for its scope at
        once — default, hover, active, disabled — in{" "}
        <code>tokens.css</code>:
      </p>
      <CodeBlock
        code={`.button--primary {
  --fsds-button-color-background-default:  var(--fsds-semantic-color-action-background-primary-default);
  --fsds-button-color-background-hover:    var(--fsds-semantic-color-action-background-primary-hover);
  --fsds-button-color-background-active:   var(--fsds-semantic-color-action-background-primary-active);
  --fsds-button-color-background-disabled: var(--fsds-semantic-color-action-background-primary-disabled);
}

.button--destructive {
  --fsds-button-color-background-default:  var(--fsds-semantic-color-action-background-danger-default);
  --fsds-button-color-background-hover:    var(--fsds-semantic-color-action-background-danger-hover);
  --fsds-button-color-background-active:   var(--fsds-semantic-color-action-background-danger-active);
}`}
        filename="Button.tokens.css"
      />

      <h2>The cascade does the work</h2>
      <p>
        When the user hovers a <code>.button.button--primary</code> element,
        three rules participate:
      </p>
      <ol>
        <li>
          <code>.button:hover</code> reads{" "}
          <code>--fsds-button-color-background-hover</code> (the structural
          rule).
        </li>
        <li>
          <code>.button--primary</code> sets{" "}
          <code>--fsds-button-color-background-hover</code> to the
          primary-hover semantic at primary scope.
        </li>
        <li>
          The cascade picks the more-specific scope (primary) → resolves
          the slot → renders the primary-hover color.
        </li>
      </ol>
      <p>
        No compound <code>.button--primary:hover</code> selector is needed.
        The intersection is implicit because state slots already exist as
        separate named slots, and variants populate all of them.
      </p>

      <h2>Why this matters</h2>
      <ul>
        <li>
          <strong>One slot name carries through the whole component.</strong>{" "}
          DevTools, app code, and brand overrides see{" "}
          <code>--fsds-button-color-background-hover</code> everywhere. No
          &ldquo;if size is small, look at this slot; if medium, look at
          that&rdquo; lookup.
        </li>
        <li>
          <strong>Density can hit one place.</strong>{" "}
          <code>[data-density=&quot;spacious&quot;] .button--primary</code>{" "}
          redefines the slot once and every primary action picks up the
          shift. With per-variant slot names, density would have to chase
          each <code>--fsds-button-size-small-min-height</code>,{" "}
          <code>--fsds-input-size-small-min-height</code> separately.
        </li>
        <li>
          <strong>Brand override stays at one tier.</strong> A brand that
          wants a different action-primary-hover writes{" "}
          <code>[data-brand=x] { "{"} --fsds-semantic-color-action-background-primary-hover: ...; {"}"}</code>{" "}
          and every action component in the category picks it up. The
          intermediate component-local slot disappears from the brand
          surface.
        </li>
      </ul>

      <h2>State taxonomy supported today</h2>
      <p>
        The codegen&apos;s state map (<code>DERIVABLE_STATE_TO_PSEUDO</code>{" "}
        in <code>ir.ts</code>) recognizes these state names in{" "}
        <code>styles.json</code> selector keys:
      </p>
      <Table contentLabel="Table content" className="props-table" ariaLabel="State taxonomy supported by codegen">
        <TableHead>
          <TableRow><TableHeaderCell>State name</TableHeaderCell><TableHeaderCell>Emits as</TableHeaderCell><TableHeaderCell>Tier</TableHeaderCell></TableRow>
        </TableHead>
        <TableBody>
          <TableRow><TableCell><code>hover</code></TableCell><TableCell><code>:hover</code></TableCell><TableCell>Interaction</TableCell></TableRow>
          <TableRow><TableCell><code>active</code></TableCell><TableCell><code>:active</code></TableCell><TableCell>Interaction</TableCell></TableRow>
          <TableRow><TableCell><code>focus</code> / <code>focus-visible</code></TableCell><TableCell><code>:focus-visible</code></TableCell><TableCell>Interaction</TableCell></TableRow>
          <TableRow><TableCell><code>focus-within</code></TableCell><TableCell><code>:focus-within</code></TableCell><TableCell>Interaction</TableCell></TableRow>
          <TableRow><TableCell><code>visited</code></TableCell><TableCell><code>:visited</code></TableCell><TableCell>Interaction</TableCell></TableRow>
          <TableRow><TableCell><code>disabled</code></TableCell><TableCell><code>:disabled</code></TableCell><TableCell>Disabled (stacked)</TableCell></TableRow>
          <TableRow><TableCell><code>read-only</code></TableCell><TableCell><code>:read-only</code></TableCell><TableCell>Disabled (stacked)</TableCell></TableRow>
          <TableRow><TableCell><code>checked</code></TableCell><TableCell><code>:checked</code></TableCell><TableCell>Stacked</TableCell></TableRow>
          <TableRow><TableCell><code>indeterminate</code></TableCell><TableCell><code>:indeterminate</code></TableCell><TableCell>Stacked</TableCell></TableRow>
          <TableRow><TableCell><code>expanded</code></TableCell><TableCell><code>[aria-expanded=&quot;true&quot;]</code></TableCell><TableCell>Stacked (ARIA)</TableCell></TableRow>
          <TableRow><TableCell><code>pressed</code></TableCell><TableCell><code>[aria-pressed=&quot;true&quot;]</code></TableCell><TableCell>Stacked (ARIA)</TableCell></TableRow>
          <TableRow><TableCell><code>selected</code></TableCell><TableCell><code>[aria-selected=&quot;true&quot;]</code></TableCell><TableCell>Stacked (ARIA)</TableCell></TableRow>
        </TableBody>
      </Table>
      <p>
        Data-state and system-state axes (loading, empty, error, server
        states, validation) currently live in component props and runtime
        logic — not in the slot taxonomy. Future work may extend the
        contract schema to model them as additional <code>state-axis</code>{" "}
        scopes.
      </p>

      <h2>Authoring template</h2>
      <p>
        When adding a color variant to a component, the pattern is
        consistent — declare the canonical and state slots once, then each
        variant block redefines all the state slots together:
      </p>
      <CodeBlock
        code={`// 1. <Name>.tokens.json — declare state slots as siblings of default
{
  "<name>.color.background.default":  { "resolvesTo": "..." },
  "<name>.color.background.hover":    { "resolvesTo": "..." },
  "<name>.color.background.active":   { "resolvesTo": "..." },
  "<name>.color.background.disabled": { "resolvesTo": "..." }
}

// 2. <Name>.styles.json — root reads default, state selectors read state slots
{
  "root":  { "background-color": { "resolvesTo": "<name>.color.background.default"  } },
  "hover": { "background-color": { "resolvesTo": "<name>.color.background.hover"    } },
  "active":{ "background-color": { "resolvesTo": "<name>.color.background.active"   } },
  "disabled":{ "background-color": { "resolvesTo": "<name>.color.background.disabled" } }
}

// 3. <Name>.styles.json — variants redefine ALL state slots at variant scope
{
  "--primary": {
    "<name>.color.background.default":  { "resolvesTo": "semantic...primary.default"  },
    "<name>.color.background.hover":    { "resolvesTo": "semantic...primary.hover"    },
    "<name>.color.background.active":   { "resolvesTo": "semantic...primary.active"   },
    "<name>.color.background.disabled": { "resolvesTo": "semantic...primary.disabled" }
  }
}`}
        filename="Pattern"
      />
    </article>
  );
}

function TokenNamingPanel() {
  return (
    <article>
      <h2>Why naming matters</h2>
      <p>
        Token names are API design. They&apos;re the interface between design
        decisions and implementation — the contract that designers, developers,
        and tooling all depend on. Unlike code variables that can be refactored
        with IDE tooling, token names propagate across design tools,
        documentation, CSS output, and TypeScript types. Renaming a token is a
        breaking change that ripples through the entire system.
      </p>

      <h2>The naming formula</h2>
      <CodeBlock
        code={`[layer].[category].[subcategory].[variant].[state]

Examples:
core.color.palette.neutral.600
semantic.color.foreground.primary
semantic.components.button.primary.background
semantic.spacing.gap.grid`}
      />

      <h3>Layer prefix (required)</h3>
      <Table contentLabel="Table content" className="props-table" ariaLabel="Token naming layer prefixes">
        <TableHead>
          <TableRow><TableHeaderCell>Prefix</TableHeaderCell><TableHeaderCell>Purpose</TableHeaderCell><TableHeaderCell>Can reference</TableHeaderCell></TableRow>
        </TableHead>
        <TableBody>
          <TableRow><TableCell><code>core.</code></TableCell><TableCell>Raw primitives with no semantic meaning</TableCell><TableCell>Nothing (leaf nodes)</TableCell></TableRow>
          <TableRow><TableCell><code>semantic.</code></TableCell><TableCell>Purpose-driven roles and aliases</TableCell><TableCell><code>core.*</code> or other <code>semantic.*</code></TableCell></TableRow>
          <TableRow><TableCell><code>semantic.components.</code></TableCell><TableCell>UI-specific bindings</TableCell><TableCell><code>semantic.*</code> or <code>core.*</code></TableCell></TableRow>
        </TableBody>
      </Table>

      <h2>Naming principles</h2>

      <h3>1. Describe purpose, not implementation</h3>
      <CodeBlock
        code={`// BAD: Describes implementation
semantic.color.blue500
semantic.color.grayText
semantic.spacing.16px

// GOOD: Describes purpose
semantic.color.foreground.link
semantic.color.foreground.secondary
semantic.spacing.gap.grid`}
      />

      <h3>2. Use nouns for tokens, verbs for utilities</h3>
      <p>
        Tokens represent values (nouns). Utilities and functions represent
        actions (verbs). This distinction keeps the mental model clear.
      </p>

      <h3>3. Maintain consistent depth</h3>
      <p>
        Tokens at the same conceptual level should have the same depth. Avoid
        skipping hierarchy levels or creating inconsistent structures.
      </p>

      <h3>4. Prefer explicit over abbreviated</h3>
      <p>
        Clarity beats brevity. Abbreviated names save a few characters but cost
        discoverability.{" "}
        <code>semantic.color.foreground.primary</code> beats{" "}
        <code>semantic.clr.fg.prim</code>.
      </p>

      <h2>Pitfalls to avoid</h2>
      <ul>
        <li><strong>Color names in semantic tokens</strong> — couples the name to a specific implementation</li>
        <li><strong>Size values in names</strong> — embeds specific values that may change</li>
        <li><strong>Inconsistent pluralization</strong> — be consistent with singular vs plural</li>
        <li><strong>Overloaded names</strong> — each token should have one clear purpose</li>
        <li><strong>Skipping hierarchy levels</strong> — creates inconsistent paths and breaks tooling</li>
      </ul>
    </article>
  );
}

function ThemingPanel() {
  return (
    <article>
      <h2>The theming model</h2>
      <p>
        Multi-brand theming works through three layers. Core tokens define raw
        primitives (palettes, scales). Semantic tokens give those primitives
        meaning (accent, background, border). Brand tokens remap semantic
        values to different core primitives.
      </p>

      <CodeBlock
        code={`Semantic Token                       Default (red)         Corporate (blue)
─────────────────                    ─────────────         ────────────────
--semantic-color-foreground-accent   → palette.red.500     → palette.blue.500
--semantic-color-background-accent   → palette.red.500     → palette.blue.500
--semantic-color-border-accent       → palette.red.500     → palette.blue.500
--semantic-shape-control-radius      → shape.radius.04     → shape.radius.02
--semantic-spacing-component-padding → spacing.size.05     → spacing.size.04
--semantic-motion-interaction-dur.   → motion.dur.short    → motion.dur.short2

Components always reference --semantic-* tokens.
Brand files remap which core primitives those tokens resolve to.`}
      />

      <h2>What changes per brand</h2>
      <p>Each brand can customize six categories of tokens:</p>
      <ul>
        <li><strong>Color</strong> — primary accent, link colors, highlights, action states</li>
        <li><strong>Shape</strong> — border radius (none, sharp, medium, rounded, pill), card borders, elevation</li>
        <li><strong>Spacing</strong> — component padding, gaps, card spacing</li>
        <li><strong>Motion</strong> — transition duration and easing curves</li>
        <li><strong>Typography</strong> — font weights for body and headings</li>
        <li><strong>Density</strong> — spacing scale multipliers (tight, compact, default, spacious)</li>
      </ul>

      <h3>Brand token structure</h3>
      <p>
        Each brand token file references core primitives using the DTCG token
        reference syntax. The <code>$extensions</code> object provides separate
        light and dark values for color tokens, enabling per-brand dark mode
        adjustments:
      </p>
      <CodeBlock
        filename="brands/corporate.tokens.json"
        code={`{
  "$brand": {
    "name": "corporate",
    "description": "Professional corporate brand with blue accents",
    "accent": "blue",
    "density": "compact"
  },
  "color": {
    "foreground": {
      "accent": {
        "$type": "color",
        "$value": "{color.palette.blue.500}",
        "$extensions": {
          "design.paths.light": "{color.palette.blue.500}",
          "design.paths.dark": "{color.palette.blue.400}"
        }
      }
    }
  },
  "shape": {
    "control": {
      "radius": {
        "default": { "$value": "{shape.radius.01}" }
      }
    }
  },
  "spacing": {
    "component": {
      "padding": { "$value": "{spacing.size.04}" },
      "gap": { "$value": "{spacing.size.03}" }
    }
  },
  "motion": {
    "interaction": {
      "duration": { "$value": "{motion.duration.short2}" }
    }
  }
}`}
      />

      <h2>CSS output with cascade layers</h2>
      <p>
        The build system generates CSS with cascade layers. Each layer has
        increasing precedence — brand overrides always win over theme defaults,
        and theme defaults win over semantic defaults:
      </p>
      <CodeBlock
        code={`@layer core, semantic, theme, brand, density;

@layer theme {
  .light {
    --semantic-color-foreground-accent: #d9292b;
    --semantic-color-background-primary: #ffffff;
  }
  .dark { /* dark mode overrides */ }

  @media (prefers-color-scheme: dark) {
    :root { /* system dark mode */ }
    .light { /* manual light override when system prefers dark */ }
  }
}

@layer brand {
  [data-brand="corporate"] {
    --semantic-color-foreground-accent: var(--core-color-palette-blue-500);
    --semantic-color-background-accent: var(--core-color-palette-blue-500);
    --semantic-shape-control-radius-default: var(--core-shape-radius-01);
    --semantic-spacing-component-padding: var(--core-spacing-size-04);
    --semantic-motion-interaction-duration: var(--core-motion-duration-short2);
  }

  @media (prefers-color-scheme: dark) {
    [data-brand="corporate"] {
      --semantic-color-foreground-accent: var(--core-color-palette-blue-400);
    }
  }
}

@layer density {
  [data-density="compact"] {
    --semantic-spacing-padding-container: var(--semantic-spacing-density-compact-lg);
    --semantic-spacing-padding-card: var(--semantic-spacing-density-compact-sm);
    --semantic-spacing-gap-grid: var(--semantic-spacing-density-compact-sm);
  }
}`}
      />

      <h2>Runtime brand switching</h2>
      <p>
        Brand and density switching at runtime is handled by updating data
        attributes on the document element. A small context provider manages
        state and persistence:
      </p>
      <CodeBlock
        code={`type BrandId = 'default' | 'corporate' | 'forest' | 'canary' |
               'monochrome' | 'streaming' | 'fintech' | 'developer' |
               'quickserve' | 'marketplace';

type DensityId = 'tight' | 'compact' | 'default' | 'spacious';

function setBrand(brand: BrandId) {
  document.documentElement.setAttribute('data-brand', brand);
  localStorage.setItem('brand', brand);
}

function setDensity(density: DensityId) {
  document.documentElement.setAttribute('data-density', density);
  localStorage.setItem('density', density);
}

setBrand('corporate');
setDensity('compact');`}
      />

      <h2>Core layer: brand-agnostic primitives</h2>
      <p>
        The core layer contains primitives that all brands share. These are
        the raw materials — color palettes, spacing scales, typography ramps —
        that brands draw from. No brand defines its own palette; each one
        references values from this shared set.
      </p>

      <h2>Pitfalls to avoid</h2>
      <h3>1. Duplicating core tokens per brand</h3>
      <CodeBlock
        code={`// BAD: Brand defines its own primitives
{ "blue": { "500": { "$value": "#0a65fe" } } }

// GOOD: Brand references core primitives
{ "background": { "brand": { "$value": "{core.color.palette.blue.500}" } } }`}
      />

      <h3>2. Inconsistent semantic structure</h3>
      <p>
        All brands must use the same semantic token structure. Components
        reference semantic paths, so those paths must exist in every brand.
      </p>

      <h3>3. Hardcoding brand logic in components</h3>
      <CodeBlock
        code={`// BAD: Brand logic in component
.button { background: var(--brand-a-blue); }

// GOOD: Brand-agnostic component
.button { background: var(--semantic-color-background-accent); }`}
      />

      <h3>4. Forgetting accessibility across brands</h3>
      <p>
        Each brand&apos;s semantic tokens must maintain accessibility
        requirements. A brand can&apos;t choose colors that fail contrast
        ratios.
      </p>
    </article>
  );
}

function DtcgFormatsPanel() {
  return (
    <article>
      <h2>Why follow DTCG?</h2>
      <p>
        The <strong>W3C Design Tokens Community Group (DTCG) 1.0 specification</strong>{" "}
        defines a standard format for design tokens that enables
        interoperability between tools, platforms, and organizations. More
        importantly, DTCG mandates structured object formats instead of simple
        strings, enabling type safety and platform flexibility that
        wouldn&apos;t be possible with primitive string values.
      </p>

      <h2>Token anatomy</h2>
      <CodeBlock
        code={`{
  "tokenName": {
    "$type": "color",                    // Required: token type
    "$value": "#0a65fe",                 // Required: token value
    "$description": "Primary brand blue", // Optional: documentation
    "$extensions": {                     // Optional: custom metadata
      "design.paths.dark": "#4d9fff"
    }
  }
}`}
      />

      <h2>DTCG type system</h2>
      <Table contentLabel="Table content" className="props-table" ariaLabel="DTCG type system token types">
        <TableHead>
          <TableRow><TableHeaderCell>Type</TableHeaderCell><TableHeaderCell>Value format</TableHeaderCell><TableHeaderCell>Example</TableHeaderCell></TableRow>
        </TableHead>
        <TableBody>
          <TableRow><TableCell><code>color</code></TableCell><TableCell>Hex or color object</TableCell><TableCell><code>&quot;#0a65fe&quot;</code></TableCell></TableRow>
          <TableRow><TableCell><code>dimension</code></TableCell><TableCell>Number with unit (px, rem)</TableCell><TableCell><code>&quot;16px&quot;</code></TableCell></TableRow>
          <TableRow><TableCell><code>number</code></TableCell><TableCell>Unitless number</TableCell><TableCell><code>1.5</code></TableCell></TableRow>
          <TableRow><TableCell><code>duration</code></TableCell><TableCell>Time with unit (ms, s)</TableCell><TableCell><code>&quot;250ms&quot;</code></TableCell></TableRow>
          <TableRow><TableCell><code>cubicBezier</code></TableCell><TableCell>Array of 4 numbers</TableCell><TableCell><code>[0.4, 0, 0.2, 1]</code></TableCell></TableRow>
          <TableRow><TableCell><code>fontFamily</code></TableCell><TableCell>String or array</TableCell><TableCell><code>&quot;Inter, sans-serif&quot;</code></TableCell></TableRow>
          <TableRow><TableCell><code>typography</code></TableCell><TableCell>Composite object</TableCell><TableCell>see below</TableCell></TableRow>
          <TableRow><TableCell><code>shadow</code></TableCell><TableCell>Composite object</TableCell><TableCell>see below</TableCell></TableRow>
        </TableBody>
      </Table>

      <h2>Composite tokens</h2>
      <p>
        Complex tokens like typography and shadows combine multiple values into
        a single token.
      </p>
      <CodeBlock
        code={`{
  "$type": "typography",
  "$value": {
    "fontFamily": "{core.typography.family.inter}",
    "fontSize": "16px",
    "fontWeight": 400,
    "lineHeight": 1.5,
    "letterSpacing": "0em"
  }
}`}
      />

      <h2>Token references</h2>
      <p>
        Tokens can reference other tokens using the{" "}
        <code>{"{token.path}"}</code> syntax. References are resolved at build
        time. The build system follows the reference chain and substitutes the
        final value.
      </p>

      <h2>Extensions for advanced features</h2>
      <p>
        The <code>$extensions</code> property provides custom metadata for
        features beyond the DTCG spec. We use it for theming and calculations.
      </p>
      <CodeBlock
        code={`{
  "$type": "color",
  "$value": "{core.color.palette.neutral.600}",
  "$extensions": {
    "design.paths.light": "{core.color.palette.neutral.600}",
    "design.paths.dark": "{core.color.palette.neutral.300}"
  }
}`}
      />

      <h2>Pitfalls to avoid</h2>
      <ul>
        <li><strong>Wrong type for value</strong> — <code>$type</code> must match <code>$value</code> format</li>
        <li><strong>Missing units on dimensions</strong> — dimensions require units (except zero)</li>
        <li><strong>Invalid unit types</strong> — DTCG 1.0 only allows <code>px</code> and <code>rem</code></li>
        <li><strong>Circular references</strong> — references cannot form cycles</li>
        <li><strong>Typos in reference paths</strong> — references must point to tokens that exist</li>
      </ul>
    </article>
  );
}

function ResolverModulePanel() {
  return (
    <article>
      <h2>Why a resolver module?</h2>
      <p>
        Simple token systems resolve references by direct substitution. But
        real-world systems need more: brand switching, theme variants,
        platform-specific values, and conditional overrides. The DTCG 1.0
        Resolver Module provides a standardized approach to context-aware token
        resolution.
      </p>

      <h2>Resolver document structure</h2>
      <CodeBlock
        code={`{
  "$schema": "resolver.schema.json",
  "name": "Design System Resolver",
  "version": "2025-01-01",
  "description": "Context-aware token resolution",

  "sets": { ... },           // Token collections
  "modifiers": { ... },      // Value transformations
  "resolutionOrder": [ ... ] // Precedence rules
}`}
      />

      <h2>Sets: token collections</h2>
      <p>
        Sets define collections of tokens that can be combined during
        resolution. Each set can reference external files or define inline
        tokens.
      </p>
      <CodeBlock
        code={`{
  "sets": {
    "foundation": {
      "description": "Core design tokens",
      "sources": [{ "$ref": "core.tokens.json" }]
    },
    "semantic": {
      "description": "Semantic tokens referencing foundation",
      "sources": [{ "$ref": "semantic.tokens.json" }]
    },
    "brand-acme": {
      "description": "Acme brand overrides",
      "sources": [{ "$ref": "brands/acme.tokens.json" }]
    }
  }
}`}
      />

      <h2>Modifiers: context dimensions</h2>
      <p>
        Modifiers define dimensions of variation like theme, platform, or
        accessibility settings.
      </p>
      <CodeBlock
        code={`{
  "modifiers": {
    "theme": {
      "default": "light",
      "contexts": {
        "light": { "sources": [{ "$ref": "#/sets/foundation" }] },
        "dark": {
          "sources": [
            { "$ref": "#/sets/foundation" },
            { "$ref": "themes/dark.tokens.json" }
          ]
        }
      }
    }
  }
}`}
      />

      <h2>Resolution order</h2>
      <p>
        The resolution order defines precedence when multiple sets define the
        same token. Later entries override earlier ones.
      </p>
      <CodeBlock
        code={`{
  "resolutionOrder": [
    { "$ref": "#/sets/foundation" },
    { "$ref": "#/sets/semantic" },
    { "$ref": "#/modifiers/theme" }
  ]
}`}
      />
      <ol>
        <li>Foundation tokens load first (base values)</li>
        <li>Semantic tokens override foundation where they conflict</li>
        <li>Theme modifier applies last, overriding both</li>
      </ol>

      <h2>Resolution contexts</h2>
      <CodeBlock
        code={`const context = {
  theme: "dark",
  platform: "ios",
  accessibility: "high-contrast"
};

const resolvedTokens = resolver.resolve(context);`}
      />

      <h2>Pitfalls to avoid</h2>
      <ul>
        <li><strong>Circular set references</strong> — sets cannot reference themselves or form cycles</li>
        <li><strong>Missing default contexts</strong> — every modifier should have a default</li>
        <li><strong>Inconsistent token coverage</strong> — all contexts within a modifier should define the same tokens</li>
        <li><strong>Wrong resolution order</strong> — more specific overrides should come later</li>
      </ul>
    </article>
  );
}

function SchemaValidationPanel() {
  return (
    <article>
      <h2>Why schema validation?</h2>
      <p>
        Design tokens are data, and data needs validation. Without it, typos
        become runtime bugs, invalid references break builds, and inconsistent
        formats cause cross-platform issues. Our validation strategy has two
        layers: JSON Schema for structural validation and IntelliSense, plus
        custom lint checks for semantic rules that JSON Schema can&apos;t
        express.
      </p>

      <h2>JSON Schema for DTCG tokens</h2>
      <CodeBlock
        code={`{
  "$schema": "./designTokens.schema.json",
  "color": {
    "palette": {
      "blue": {
        "500": {
          "$type": "color",
          "$value": "#0a65fe"
        }
      }
    }
  }
}`}
      />

      <h2>Custom lint checks</h2>
      <p>
        JSON Schema validates structure, but some rules require semantic
        analysis. Our custom validator adds these checks:
      </p>
      <ol>
        <li><strong>Circular reference detection</strong> — references cannot form cycles</li>
        <li><strong>Missing reference targets</strong> — references must point to tokens that exist</li>
        <li><strong>Type compatibility</strong> — references must resolve to compatible types</li>
        <li><strong>Unit validation</strong> — dimensions must have valid units (px, rem only)</li>
        <li><strong>Suspicious number values</strong> — large unitless numbers often indicate forgotten units</li>
      </ol>

      <h2>Editor IntelliSense</h2>
      <p>
        The schema enables rich editor support: autocomplete for{" "}
        <code>$type</code> values, inline errors for invalid values, hover
        documentation from <code>$description</code>, and go-to-definition for
        references.
      </p>

      <h2>Pitfalls to avoid</h2>
      <ul>
        <li><strong>Ignoring validation errors</strong> — don&apos;t bypass them with <code>--force</code> flags</li>
        <li><strong>Outdated schema</strong> — regenerate when adding new token types or extensions</li>
        <li><strong>Missing schema reference</strong> — token files without <code>$schema</code> lose IntelliSense</li>
        <li><strong>Overly permissive patterns</strong> — fix the token, not the schema</li>
      </ul>
    </article>
  );
}

function BuildOutputsPanel() {
  return (
    <article>
      <h2>Why build outputs matter</h2>
      <p>
        Design tokens are only valuable when they&apos;re consumable. Raw JSON
        files are the source of truth, but applications need CSS custom
        properties, SCSS variables, and TypeScript types. The build pipeline
        transforms authored tokens into these artifacts, ensuring a single
        source of truth propagates consistently across all consumers.
      </p>

      <h2>The build pipeline</h2>
      <CodeBlock
        code={`Source Files                    Build Stages                    Outputs
─────────────────              ─────────────                   ─────────
core/*.tokens.json      ──┐
                          ├──▶  Compose  ──▶  designTokens.json
semantic/*.tokens.json  ──┘         │
                                    ├──────▶  designTokens.scss (CSS vars)
                                    │
                                    ├──────▶  *.tokens.generated.scss (per-component)
                                    │
                                    └──────▶  types/designTokens.ts (TypeScript)`}
      />

      <h2>Output artifacts</h2>

      <h3>Global CSS custom properties</h3>
      <CodeBlock
        code={`:root {
  --core-color-palette-neutral-600: #555555;
  --core-color-mode-dark: #141414;
  --semantic-color-foreground-primary: var(--core-color-mode-dark);
}

[data-theme="dark"] {
  --semantic-color-foreground-primary: var(--core-color-mode-light);
}`}
      />

      <h3>Component-scoped SCSS</h3>
      <CodeBlock
        filename="Button.tokens.generated.scss"
        code={`// Auto-generated - do not edit manually
$button-primary-background: var(--semantic-components-button-primary-background);
$button-primary-foreground: var(--semantic-components-button-primary-foreground);
$button-primary-border: var(--semantic-components-button-primary-border);`}
      />

      <h3>TypeScript token paths</h3>
      <CodeBlock
        code={`export type TokenPath =
  | 'core.color.palette.neutral.100'
  | 'semantic.color.foreground.primary'
  | 'semantic.components.button.primary.background';

export function getTokenVar(path: TokenPath): string;`}
      />

      <h2>Pitfalls to avoid</h2>
      <ul>
        <li><strong>Editing generated files</strong> — changes will be overwritten on the next build</li>
        <li><strong>Forgetting to rebuild</strong> — token changes don&apos;t appear until the build runs</li>
        <li><strong>Circular references in output</strong> — caught by the validator at build time</li>
        <li><strong>Missing token types</strong> — regenerate types after adding new tokens</li>
      </ul>
    </article>
  );
}

function A11yTokensPanel() {
  return (
    <article>
      <h2>Why accessibility belongs in tokens</h2>
      <p>
        Accessibility is often treated as an afterthought — something to audit
        and fix before launch. But when accessibility decisions are encoded at
        the token level, they become defaults that every component inherits
        automatically. Teams don&apos;t have to remember to check contrast
        ratios or respect motion preferences; the system handles it.
      </p>

      <h2>Contrast-aware color tokens</h2>
      <p>
        WCAG 2.1 requires a minimum contrast ratio of 4.5:1 for normal text and
        3:1 for large text. Semantic color tokens are designed as pairs. Each
        foreground token has a corresponding background it&apos;s designed to
        work with.
      </p>
      <Table contentLabel="Table content" className="props-table" ariaLabel="Contrast-aware color token pairs">
        <TableHead>
          <TableRow><TableHeaderCell>Foreground token</TableHeaderCell><TableHeaderCell>Designed for</TableHeaderCell><TableHeaderCell>Min contrast</TableHeaderCell></TableRow>
        </TableHead>
        <TableBody>
          <TableRow><TableCell><code>foreground.primary</code></TableCell><TableCell><code>background.primary</code></TableCell><TableCell>7:1 (AAA)</TableCell></TableRow>
          <TableRow><TableCell><code>foreground.secondary</code></TableCell><TableCell><code>background.primary</code></TableCell><TableCell>4.5:1 (AA)</TableCell></TableRow>
          <TableRow><TableCell><code>foreground.tertiary</code></TableCell><TableCell><code>background.primary</code></TableCell><TableCell>4.5:1 (AA)</TableCell></TableRow>
          <TableRow><TableCell><code>foreground.inverse</code></TableCell><TableCell><code>background.brand</code></TableCell><TableCell>4.5:1 (AA)</TableCell></TableRow>
          <TableRow><TableCell><code>status.danger</code></TableCell><TableCell><code>background.primary</code></TableCell><TableCell>4.5:1 (AA)</TableCell></TableRow>
        </TableBody>
      </Table>

      <h2>Motion tokens with reduced motion</h2>
      <p>
        Some users experience vestibular disorders, motion sickness, or
        cognitive difficulties with animations. Motion duration tokens include
        reduced-motion variants:
      </p>
      <CodeBlock
        code={`{
  "motion": {
    "duration": {
      "short": {
        "$type": "duration",
        "$value": "150ms",
        "$extensions": {
          "design.paths.default": "150ms",
          "design.paths.reduced": "0ms"
        }
      }
    }
  }
}

/* Generated CSS */
:root { --motion-duration-short: 150ms; }

@media (prefers-reduced-motion: reduce) {
  :root { --motion-duration-short: 0ms; }
}`}
      />

      <h2>Minimum target sizes</h2>
      <p>
        WCAG 2.2 requires interactive targets to be at least 24x24 CSS pixels,
        with a recommendation of 44x44 for touch interfaces.
      </p>
      <CodeBlock
        code={`{
  "interaction": {
    "target": {
      "minimum":     { "$value": "24px" },
      "comfortable": { "$value": "44px" },
      "large":       { "$value": "48px" }
    }
  }
}`}
      />

      <h2>Focus indicators</h2>
      <p>
        Keyboard users rely on visible focus indicators to navigate interfaces.
        Tokens define consistent, accessible focus styles that work across all
        components.
      </p>
      <CodeBlock
        code={`:focus-visible {
  outline: var(--focus-ring-width) var(--focus-outline-style) var(--focus-ring-color);
  outline-offset: var(--focus-ring-offset);
}

@media (forced-colors: active) {
  :focus-visible { outline: 3px solid CanvasText; }
}`}
      />

      <h2>Pitfalls to avoid</h2>
      <ul>
        <li><strong>Relying on color alone</strong> — pair color with text, icons, or patterns</li>
        <li><strong>Disabling focus indicators</strong> — never remove without providing an alternative</li>
        <li><strong>Ignoring reduced motion</strong> — always respect <code>prefers-reduced-motion</code></li>
        <li><strong>Assuming contrast is enough</strong> — text also needs appropriate size, spacing, and styling</li>
      </ul>
    </article>
  );
}

interface LayerCardMeta {
  dt: string;
  dd: string;
}

interface LayerCardSpec {
  number: string;
  title: string;
  tagline: string;
  body: React.ReactNode;
  meta: LayerCardMeta[];
}

function LayerGrid({ layers }: { layers: LayerCardSpec[] }) {
  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))",
        gap: "var(--fsds-core-spacing-size-06)",
        margin: "var(--fsds-core-spacing-size-06) 0",
      }}
    >
      {layers.map((layer) => (
        <Card key={layer.title} className="showcase-card showcase-card--inset">
          <Stack
            variant="horizontal"
            className="stack-gap-05"
            style={{ alignItems: "center", marginBottom: "var(--fsds-core-spacing-size-05)" }}
          >
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                width: 28,
                height: 28,
                borderRadius: 999,
                background: "var(--fsds-semantic-color-background-subtle)",
                border: "1px solid var(--fsds-semantic-color-border-default)",
                fontSize: "var(--fsds-core-typography-ramp-2)",
                fontWeight: 600,
              }}
            >
              {layer.number}
            </span>
            <strong style={{ fontSize: "var(--fsds-core-typography-ramp-4)" }}>{layer.title}</strong>
          </Stack>
          <p
            className="muted"
            style={{
              marginTop: 0,
              marginBottom: "var(--fsds-core-spacing-size-05)",
              fontSize: "var(--fsds-core-typography-ramp-2)",
            }}
          >
            {layer.tagline}
          </p>
          <p style={{ marginTop: 0, marginBottom: "var(--fsds-core-spacing-size-06)" }}>
            {layer.body}
          </p>
          <dl style={{ margin: 0 }}>
            {layer.meta.map((m) => (
              <div
                key={m.dt}
                style={{ marginBottom: "var(--fsds-core-spacing-size-04)", fontSize: "var(--fsds-core-typography-ramp-2)" }}
              >
                <dt style={{ fontWeight: 600, display: "inline" }}>{m.dt}: </dt>
                <dd style={{ display: "inline", margin: 0, color: "var(--fsds-semantic-color-foreground-secondary)" }}>
                  {m.dd}
                </dd>
              </div>
            ))}
          </dl>
        </Card>
      ))}
    </div>
  );
}

function CodeBlock({ code, filename }: { code: string; filename?: string }) {
  return (
    <div style={{ margin: "var(--fsds-core-spacing-size-06) 0" }}>
      <CodeViewer code={code} filename={filename} />
    </div>
  );
}
