import { createApp, h, ref } from 'vue';
import { FsdsMessagesProvider } from '@fsds/vue';
import '@fsds/vue/styles.css';
import Design from './Design.vue';
import './project.css';
const actions = ref(/** @type {string[]} */ ([]));
const messages = { AlertNotice: { dismiss: 'Fermer le message' } };
/** @param {string} id */
function onAction(id) {
  actions.value = [...actions.value, id];
}
createApp({
  render: () =>
    h(FsdsMessagesProvider, { messages }, () => [
      h(Design, { onAction }),
      h('output', { id: 'application-action', 'aria-live': 'polite' }, JSON.stringify(actions.value)),
    ]),
}).mount('#app');
