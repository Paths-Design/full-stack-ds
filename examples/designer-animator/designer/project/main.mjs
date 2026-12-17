import { createApp, h, ref } from 'vue';
import Design from './Design.vue';

// Application behavior lives outside the generated view.
const last = ref('');
const prefersDark = matchMedia('(prefers-color-scheme: dark)');
const theme = ref(prefersDark.matches ? 'night' : 'day');
prefersDark.addEventListener('change', (event) => {
  theme.value = event.matches ? 'night' : 'day';
});
/** @param {string} id */
function onAction(id) {
  last.value = id;
}
createApp({
  render: () => [
    h(Design, {
      onAction,
      ...('props' in Design && Design.props && 'theme' in Design.props ? { theme: theme.value } : {}),
    }),
    h('output', { 'aria-live': 'polite' }, last.value ? 'Activated ' + last.value : ''),
  ],
}).mount('#app');
