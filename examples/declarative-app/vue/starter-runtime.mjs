// Also embedded in the standalone Vue export. Keep this factory self-contained.
export function createStarter(vue, fsds, starters, readStyle = () => ({})) {
  /** @typedef {{ [ref: string]: { props?: Record<string, unknown> & { steps?: {title:string, description:string}[], defaultMonth?: string | Date }, slots?: Record<string, unknown> } }} Tree */
  /** @type {Record<string, Tree>} */
  const recipes = starters;
  const overlays = new Set(['Dialog', 'Sheet', 'Command', 'Toast', 'Walkthrough']);
  return vue.defineComponent({
    name: 'FsdsStarter',
    props: { name: { type: String, required: true } },
    setup(props) {
      const id = 'starter-' + vue.useId().replace(/[^a-zA-Z0-9_-]/g, '-');
      // Teleports may move the whole component or a single part to body.
      // Keep the same scope across theme changes so Vue preserves live state.
      const scope = 'fsds-design-' + id;
      const rule = vue.computed(() => Object.entries(readStyle() ?? {})
        .map(([key, value]) => key + ':' + value).join(';'));
      const open = vue.ref(false);
      const step = vue.ref(0);
      function close() {
        open.value = false;
        step.value = 0;
      }
      /**
       * @param {unknown} node
       * @returns {import('vue').VNodeChild}
       */
      function render(node) {
        if (node == null || ['boolean', 'number', 'string'].includes(typeof node)) {
          return /** @type {null | undefined | boolean | number | string} */ (node);
        }
        if (Array.isArray(node)) return node.map(render);
        if (typeof node !== 'object' || Object.keys(node).length !== 1) throw Error('Invalid FSDS usage node');
        const [[ref, body]] = Object.entries(/** @type {Tree} */ (node));
        const [name, part] = ref.slice(5).split('.');
        const exportName = name + (part ? part[0].toUpperCase() + part.slice(1) : '');
        const component = /** @type {import('vue').Component} */ (
          fsds[/** @type {keyof typeof fsds} */ (exportName)]
        );
        if (!component) throw Error('Missing FSDS Vue export ' + exportName);
        const { children, ...parameters } = body.props ?? {};
        if (name === props.name && rule.value) {
          parameters.class = [parameters.class, scope].filter(Boolean).join(' ');
        }
        if (parameters.name && name !== 'Icon' && name !== 'Avatar')
          parameters.name = id + '-' + parameters.name;
        for (const key of ['id', 'htmlFor', 'postId']) {
          if (parameters[key]) parameters[key] = id + '-' + parameters[key];
        }
        if (name === 'Calendar' && typeof parameters.defaultMonth === 'string')
          parameters.defaultMonth = new Date(parameters.defaultMonth);
        if (name === 'Walkthrough') {
          if (!open.value) return null;
          if (!parameters.steps?.length) throw Error('Missing Walkthrough steps');
          const steps = parameters.steps.map((item) => ({ ...item, anchor: '#' + id }));
          const index = step.value;
          const last = index === steps.length - 1;
          return vue.h(
            component,
            {
              ...parameters,
              steps,
              index,
              previousDisabled: !index || parameters.previousDisabled === true,
              progressLabel: parameters.progressLabel ?? index + 1 + ' / ' + steps.length,
              nextLabel: parameters.nextLabel ?? (last ? 'Finish' : 'Next'),
              onSkip: close,
              onPrevious: () => {
                if (step.value && !parameters.previousDisabled) step.value--;
              },
              onNext: () => (last ? close() : step.value++),
              onStepChange: (/** @type {number} */ i) => {
                step.value = i;
              },
            },
            { title: () => steps[index].title, description: () => steps[index].description },
          );
        }
        if (overlays.has(name)) {
          delete parameters.defaultOpen;
          parameters.open = open.value;
          parameters.onOpenChange = (/** @type {boolean} */ next) => {
            open.value = next;
          };
        }
        const slots = Object.fromEntries(
          Object.entries(body.slots ?? {}).map(([key, child]) => [key, () => render(child)]),
        );
        if (name === 'Button' && ['Sheet', 'Dialog', 'Command'].includes(props.name))
          parameters.onClick = close;
        if (name === 'List' && Array.isArray(children))
          slots.default = () => children.map((item) => vue.h(fsds.Stack, { as: 'li' }, () => render(item)));
        else if (children !== undefined) slots.default = () => render(children);
        if (name === 'NavTree' && !part)
          return vue.h(fsds.List, { as: 'ul' }, () => vue.h(component, parameters, slots));
        return vue.h(component, parameters, slots);
      }
      return () => {
        if (!Object.hasOwn(recipes, props.name)) throw Error('Unknown FSDS starter ' + props.name);
        const content = render(recipes[props.name]);
        return vue.h(fsds.Stack, { id, variant: 'vertical' }, () => [
          overlays.has(props.name)
            ? vue.h(
                fsds.Button,
                {
                  variant: 'secondary',
                  onClick: () => {
                    open.value = !open.value;
                  },
                },
                () => 'Open ' + props.name,
              )
            : null,
          content,
          rule.value ? vue.h('style', '.' + scope + '{' + rule.value + '}') : null,
        ]);
      };
    },
  });
}
