import { createApp, h, ref } from 'vue';
import Design from './Design.vue';

// Application behavior lives outside the generated view.
const last = ref('');
createApp({
  render: () => [
    h(Design, {
      onAction: (id) => {
        last.value = id;
      },
    }),
    h('output', { 'aria-live': 'polite' }, last.value ? 'Activated ' + last.value : ''),
  ],
}).mount('#app');
