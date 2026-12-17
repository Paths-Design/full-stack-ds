import * as Vue from 'vue';
import * as FSDS from '@fsds/vue';
import { starters } from '../starters.mjs';
import { createStarter } from './starter-runtime.mjs';

export const Starter = createStarter(Vue, FSDS, starters);
