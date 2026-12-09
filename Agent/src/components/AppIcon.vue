<script setup>
import { computed } from 'vue'

const props = defineProps({
  name: { type: String, required: true },
  size: { type: [Number, String], default: 20 },
  stroke: { type: [Number, String], default: 1.8 },
})

const ICONS = {
  menu: '<rect x="3" y="3" width="18" height="18" rx="2.5"/><path d="M9 3v18"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  close: '<path d="M18 6 6 18M6 6l12 12"/>',
  'chevron-down': '<path d="m6 9 6 6 6-6"/>',
  'chevron-right': '<path d="m9 6 6 6-6 6"/>',
  'square-pen':
    '<path d="M12 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.4 2.6a2.1 2.1 0 0 1 3 3L12 15l-4 1 1-4Z"/>',
  bulb:
    '<path d="M9 18h6"/><path d="M10 22h4"/><path d="M12 2a7 7 0 0 0-4.2 12.6c.5.4.8 1 .8 1.6V17h6.8v-.8c0-.6.3-1.2.8-1.6A7 7 0 0 0 12 2Z"/>',
  globe:
    '<circle cx="12" cy="12" r="9.2"/><path d="M2.8 12h18.4"/><path d="M12 2.8a15.4 15.4 0 0 1 3.9 9.2A15.4 15.4 0 0 1 12 21.2a15.4 15.4 0 0 1-3.9-9.2A15.4 15.4 0 0 1 12 2.8Z"/>',
  paperclip:
    '<path d="m21.4 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48"/>',
  'arrow-up': '<path d="M12 19V5"/><path d="m5 12 7-7 7 7"/>',
  stop: '<rect x="6.5" y="6.5" width="11" height="11" rx="2.4" fill="currentColor" stroke="none"/>',
  copy: '<rect x="9" y="9" width="12" height="12" rx="2.4"/><path d="M5 15H4.2A2.2 2.2 0 0 1 2 12.8V4.2A2.2 2.2 0 0 1 4.2 2h8.6A2.2 2.2 0 0 1 15 4.2V5"/>',
  refresh:
    '<path d="M20.5 12a8.5 8.5 0 1 1-2.6-6.1"/><path d="M20.5 3.5V9H15"/>',
  'thumb-up':
    '<path d="M7 10.5V21"/><path d="M14.6 6 13.7 9.8h5.2a2 2 0 0 1 1.95 2.45l-1.9 7.4A2.2 2.2 0 0 1 16.8 21.4H4.4a1.6 1.6 0 0 1-1.6-1.6v-7.7a1.6 1.6 0 0 1 1.6-1.6h2.2a1.8 1.8 0 0 0 1.63-1.06L11.6 2.8A3.2 3.2 0 0 1 14.6 6Z"/>',
  'thumb-down':
    '<path d="M17 13.5V3"/><path d="M9.4 18 10.3 14.2H5.1a2 2 0 0 1-1.95-2.45l1.9-7.4A2.2 2.2 0 0 1 7.2 2.6h12.4A1.6 1.6 0 0 1 21.2 4.2v7.7a1.6 1.6 0 0 1-1.6 1.6h-2.2a1.8 1.8 0 0 0-1.63 1.06L12.4 21.2A3.2 3.2 0 0 1 9.4 18Z"/>',
  trash:
    '<path d="M3.5 6h17"/><path d="M18.5 6v13.2A2.3 2.3 0 0 1 16.2 21.5H7.8a2.3 2.3 0 0 1-2.3-2.3V6"/><path d="M8.6 6V4.3A2.3 2.3 0 0 1 10.9 2h2.2a2.3 2.3 0 0 1 2.3 2.3V6"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2.2M12 19.8V22M4.2 4.2l1.6 1.6M18.2 18.2l1.6 1.6M2 12h2.2M19.8 12H22M6.4 17.6l-1.6 1.6M19.4 4.6l-1.6 1.6"/>',
  moon: '<path d="M20.5 14.3A8.7 8.7 0 0 1 9.7 3.5a8.8 8.8 0 1 0 10.8 10.8Z"/>',
  message:
    '<path d="M21 14.6a2.4 2.4 0 0 1-2.4 2.4H7.8L3 21.4V5.4A2.4 2.4 0 0 1 5.4 3h13.2A2.4 2.4 0 0 1 21 5.4Z"/>',
  sparkle:
    '<path d="M12 3.2c1.1 3.3 2.4 4.6 5.7 5.7-3.3 1.1-4.6 2.4-5.7 5.7-1.1-3.3-2.4-4.6-5.7-5.7 3.3-1.1 4.6-2.4 5.7-5.7Z"/><path d="M18 16.4c.5 1.5 1.1 2.1 2.6 2.6-1.5.5-2.1 1.1-2.6 2.6-.5-1.5-1.1-2.1-2.6-2.6 1.5-.5 2.1-1.1 2.6-2.6Z"/>',
  code: '<path d="m16 18 6-6-6-6"/><path d="m8 6-6 6 6 6"/>',
  pen: '<path d="M17 3a2.83 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
  alert: '<path d="M10.3 3.6 1.9 18a2 2 0 0 0 1.7 3h16.8a2 2 0 0 0 1.7-3L13.7 3.6a2 2 0 0 0-3.4 0Z"/><path d="M12 9v4.5"/><path d="M12 17.2h.01"/>',
  mic: '<rect x="9" y="2.5" width="6" height="11.5" rx="3"/><path d="M5 11.5a7 7 0 0 0 14 0"/><path d="M12 18.5V22"/><path d="M8.5 22h7"/>',
}

const inner = computed(() => ICONS[props.name] || '')
</script>

<template>
  <svg
    class="icon"
    :width="size"
    :height="size"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    :stroke-width="stroke"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
    focusable="false"
    v-html="inner"
  />
</template>
