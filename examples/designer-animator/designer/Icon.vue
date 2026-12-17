<script setup>
import FsdsIcon from '@fsds/controls/Icon/Icon.vue';
defineProps({ name: String });
const glyphs = { search: 'search', check: 'check', close: 'x', down: 'chevron-down', right: 'chevron-right' };
// Tool-specific glyphs without an equivalent in the FSDS icon catalog.
const paths = {
  status: 'M12 21a9 9 0 1 0 0-18 9 9 0 1 0 0 18M8 12l3 3 5-6',
  panel: 'M4 4h16v16H4zM4 9h16M7 6.5h.1',
  input: 'M3 6h18v12H3zM7 9v6M10 12h7',
  toggle: 'M8 6h8a6 6 0 1 1 0 12H8a6 6 0 1 1 0-12M16 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4',
  divider: 'M3 12h18M6 8v8M18 8v8',
  image: 'M3 4h18v16H3zM3 17l6-7 4 5 3-3 5 5M15 8h1',
  select: 'M5 3l15 10-7 1-4 7z',
  hand: 'M7 12V5a1.5 1.5 0 0 1 3 0v5-7a1.5 1.5 0 0 1 3 0v7-6a1.5 1.5 0 0 1 3 0v7-4a1.5 1.5 0 0 1 3 0v8a6 6 0 0 1-6 6h-1c-3 0-4-1-6-4l-3-5q0-3 3-1l1 1',
  frame: 'M7 3v18M17 3v18M3 7h18M3 17h18',
  text: 'M5 7V4h14v3M12 4v16M9 20h6',
  button: 'M12 2l4 4-4 4-4-4zM6 8l4 4-4 4-4-4zM18 8l4 4-4 4-4-4zM12 14l4 4-4 4-4-4z',
  layers: 'M12 3l10 5-10 5-10-5zM2 12l10 5 10-5M2 16l10 5 10-5',
  library: 'M4 5v14M8 5v14M12 5v14M16 5l4 14',
  eye: 'M2 12Q12-3 22 12 12 27 2 12M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  hidden: 'M3 3l18 18M2 12Q12-3 22 12 12 27 2 12',
  lock: 'M5 10h14v10H5zM8 10V7a4 4 0 0 1 8 0v3',
  open: 'M5 10h14v10H5zM8 10V7a4 4 0 0 1 8 0',
  undo: 'M9 5l-6 6 6 6M4 11h11q6 0 6 7',
  redo: 'M15 5l6 6-6 6M20 11H9q-6 0-6 7',
  play: 'M6 3l14 9-14 9z',
  code: 'M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16',
  plus: 'M5 12h14M12 5v14',
  minus: 'M5 12h14',
  fit: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',
  sun: 'M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1 1M18 18l1 1M19 5l-1 1M6 18l-1 1',
  duplicate: 'M9 9h11v11H9zM5 14H4V4h10v1',
  trash: 'M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7',
  left: 'M4 4v16M8 8h13M8 12h8M8 16h13',
  center: 'M12 3v18M3 8h18M6 12h12M3 16h18',
  end: 'M20 4v16M3 8h13M8 12h8M3 16h13',
  palette: 'M12 3a9 9 0 1 0 0 18q3 0 2-3t3-3q5 0 4-5Q19 3 12 3M7 11h.1M10 7h.1M15 8h.1',
};
</script>
<template>
  <FsdsIcon v-if="glyphs[name]" :name="glyphs[name]" size="sm" />
  <svg
    v-else
    width="16"
    height="16"
    viewBox="0 0 24 24"
    aria-hidden="true"
    fill="none"
    stroke="currentColor"
    stroke-width="1.7"
    stroke-linecap="round"
    stroke-linejoin="round"
  >
    <path :d="paths[name]" />
  </svg>
</template>
