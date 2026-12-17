import Button from '@fsds/Button.vue';
import AlertNotice from '@fsds/controls/AlertNotice/AlertNotice.vue';
import AlertNoticeTitle from '@fsds/controls/AlertNotice/AlertNoticeTitle.vue';
import AlertNoticeBody from '@fsds/controls/AlertNotice/AlertNoticeBody.vue';
import Badge from '@fsds/controls/Badge/Badge.vue';
import '@fsds/controls/AlertNotice/AlertNotice.css';
import '@fsds/controls/Badge/Badge.css';

export const views = { Button, AlertNotice, AlertNoticeBody, AlertNoticeTitle, Badge };
export const instanceProps = (spec, l) => Object.fromEntries(spec.fields.map(({ key }) => [key, l[key]]));
