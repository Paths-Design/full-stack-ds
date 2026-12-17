import { createApp } from 'vue';
import '@fsds/tokens/tokens.css';
import '@fsds/vue/styles.css';
import '../../declarative-app/shell.css';
import './page.css';
import PageEditor from './PageEditor.vue';
createApp(PageEditor).mount('#app');
