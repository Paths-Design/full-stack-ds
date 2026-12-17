// Also embedded in the standalone Vue export. Keep this factory self-contained.
export function createStarter(vue, fsds, starters) {
  const overlays = new Set(['Dialog', 'Sheet', 'Command', 'Toast', 'Walkthrough']);
  return vue.defineComponent({
    name: 'FsdsStarter',
    props: { name: { type: String, required: true } },
    setup(props) {
      const id = 'starter-' + vue.useId().replace(/[^a-zA-Z0-9_-]/g, '-');
      const open = vue.ref(false);
      const step = vue.ref(0);
      function close() {
        open.value = false;
        step.value = 0;
      }
      function render(node) {
        if (node == null || typeof node !== 'object') return node;
        if (Array.isArray(node)) return node.map(render);
        const [[ref, body]] = Object.entries(node);
        const [name, part] = ref.slice(5).split('.');
        const exportName = name + (part ? part[0].toUpperCase() + part.slice(1) : '');
        const component = fsds[exportName];
        if (!component) throw Error('Missing FSDS Vue export ' + exportName);
        const { children, ...parameters } = body.props ?? {};
        if (parameters.name && name !== 'Icon' && name !== 'Avatar')
          parameters.name = id + '-' + parameters.name;
        for (const key of ['id', 'htmlFor', 'postId']) {
          if (parameters[key]) parameters[key] = id + '-' + parameters[key];
        }
        if (name === 'Calendar') parameters.defaultMonth = new Date(parameters.defaultMonth);
        if (name === 'Walkthrough') {
          if (!open.value) return null;
          const steps = parameters.steps.map((item) => ({ ...item, anchor: '#' + id }));
          const index = step.value;
          const last = index === steps.length - 1;
          return vue.h(
            component,
            {
              ...parameters,
              steps,
              index,
              previousDisabled: !index,
              progressLabel: index + 1 + ' / ' + steps.length,
              nextLabel: last ? 'Finish' : 'Next',
              onSkip: close,
              onPrevious: () => step.value--,
              onNext: () => (last ? close() : step.value++),
              onStepChange: (i) => {
                step.value = i;
              },
            },
            { title: () => steps[index].title, description: () => steps[index].description },
          );
        }
        if (overlays.has(name)) {
          delete parameters.defaultOpen;
          parameters.open = open.value;
          parameters.onOpenChange = (next) => {
            open.value = next;
          };
        }
        const slots = Object.fromEntries(
          Object.entries(body.slots ?? {}).map(([key, child]) => [key, () => render(child)]),
        );
        if (name === 'Button' && ['Sheet', 'Dialog', 'Command'].includes(props.name))
          parameters.onClick = close;
        if (name === 'List')
          slots.default = () => children.map((item) => vue.h(fsds.Stack, { as: 'li' }, () => render(item)));
        else if (children !== undefined) slots.default = () => render(children);
        if (name === 'NavTree' && !part)
          return vue.h(fsds.List, { as: 'ul' }, () => vue.h(component, parameters, slots));
        return vue.h(component, parameters, slots);
      }
      return () => {
        if (!Object.hasOwn(starters, props.name)) throw Error('Unknown FSDS starter ' + props.name);
        const content = render(starters[props.name]);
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
        ]);
      };
    },
  });
}
