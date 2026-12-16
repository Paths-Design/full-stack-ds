import { createApp, h, ref } from 'vue';
import Design from './Design.vue';

// Application behavior lives outside the generated view.
const last = ref('');
/** @param {string} id */
function onAction(id) {
  last.value = id;
}
createApp({
  render: () => [
    h(Design, { onAction }),
    h('output', { 'aria-live': 'polite' }, last.value ? 'Activated ' + last.value : ''),
  ],
}).mount('#app');
