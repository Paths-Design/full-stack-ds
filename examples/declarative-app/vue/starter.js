import * as Vue from 'vue';
import * as FSDS from '@fsds/vue';
import { starters } from '../starters.mjs';
import { createStarter, bindSurface } from './starter-runtime.mjs';
import { materialize } from '../properties.mjs';

// A private recipe per instance keeps the factory and previous screen exports
// stable. Recreate only when the effective override values change.
export const Starter = Vue.defineComponent({
  props: { name: String, edits: Object, appearance: Object },
  setup(props) {
    const identity = Vue.computed(() => JSON.stringify([props.name, props.edits]));
    const definition = Vue.computed(() => {
      const [name, edits] = JSON.parse(identity.value);
      const components = bindSurface(Vue, FSDS, name, () => props.appearance);
      return createStarter(Vue, components, { [name]: materialize(starters[name], edits) });
    });
    return () => Vue.h(definition.value, { name: props.name });
  },
});
