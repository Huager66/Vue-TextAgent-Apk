<script setup>
import AppIcon from './AppIcon.vue'
import AppLogo from './AppLogo.vue'
import { APP_NAME } from '../config'

defineProps({
  scrolled: { type: Boolean, default: false },
})

defineEmits(['menu', 'new-chat'])
</script>

<template>
  <header class="chat-header" :class="{ scrolled }">
    <button class="icon-btn" type="button" aria-label="历史对话" @click="$emit('menu')">
      <AppIcon name="menu" :size="21" />
    </button>

    <h1 class="brand">
      <AppLogo :size="22" class="brand-avatar" />
      <span class="brand-name">{{ APP_NAME }}</span>
    </h1>

    <button class="icon-btn" type="button" aria-label="新建对话" @click="$emit('new-chat')">
      <AppIcon name="square-pen" :size="19" />
    </button>
  </header>
</template>

<style scoped>
.chat-header {
  position: relative;
  z-index: 10;
  display: flex;
  align-items: center;
  gap: 4px;
  height: 54px;
  padding: 0 6px;
  flex: none;
  background: transparent;
  border-bottom: 1px solid transparent;
  transition: border-color 0.2s ease;
  padding-top: env(safe-area-inset-top);
  box-sizing: content-box;
}

.chat-header.scrolled {
  border-bottom-color: var(--border);
}

.chat-header .icon-btn {
  color: #fff;
  filter: drop-shadow(0 1px 2px rgba(0, 0, 0, 0.45));
}

.brand {
  flex: 1;
  min-width: 0;
  margin: 0;
  padding: 0 4px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  color: var(--text);
}

.brand-avatar {
  filter: drop-shadow(0 1px 2px rgba(0, 0, 0, 0.32));
}

.brand-name {
  min-width: 0;
  font-size: 15.5px;
  font-weight: 650;
  letter-spacing: -0.01em;
  color: #fff;
  text-shadow:
    0 1px 3px rgba(0, 0, 0, 0.5),
    0 0 14px rgba(0, 0, 0, 0.22);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
</style>
