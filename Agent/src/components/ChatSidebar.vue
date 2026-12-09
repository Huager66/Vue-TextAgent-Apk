<script setup>
import { computed, onBeforeUnmount, ref } from 'vue'
import AppIcon from './AppIcon.vue'
import AppLogo from './AppLogo.vue'
import { APP_NAME, APP_VERSION } from '../config'
import { groupLabel } from '../utils/format'

const props = defineProps({
  open: { type: Boolean, default: false },
  conversations: { type: Array, default: () => [] },
  currentId: { type: String, default: null },
  theme: { type: String, default: 'light' },
})

const emit = defineEmits(['close', 'new-chat', 'select', 'delete', 'clear-all', 'toggle-theme'])

const groups = computed(() => {
  const buckets = new Map()
  const sorted = [...props.conversations].sort((a, b) => b.updatedAt - a.updatedAt)

  for (const conversation of sorted) {
    const label = groupLabel(conversation.updatedAt)
    if (!buckets.has(label)) buckets.set(label, [])
    buckets.get(label).push(conversation)
  }

  return Array.from(buckets, ([label, items]) => ({ label, items }))
})

const confirming = ref(false)
let confirmTimer = null

function handleClear() {
  if (!confirming.value) {
    confirming.value = true
    clearTimeout(confirmTimer)
    confirmTimer = setTimeout(() => {
      confirming.value = false
    }, 3200)
    return
  }

  clearTimeout(confirmTimer)
  confirming.value = false
  emit('clear-all')
}

onBeforeUnmount(() => clearTimeout(confirmTimer))
</script>

<template>
  <div class="layer" :class="{ open }">
    <div class="scrim" @click="emit('close')"></div>

    <aside class="sidebar" aria-label="历史对话">
      <div class="top">
        <div class="brand">
          <AppLogo :size="26" />
          <span class="name">{{ APP_NAME }}</span>
        </div>
        <button class="icon-btn" type="button" aria-label="关闭侧边栏" @click="emit('close')">
          <AppIcon name="close" :size="19" />
        </button>
      </div>

      <button class="new-chat" type="button" @click="emit('new-chat')">
        <AppIcon name="plus" :size="17" />
        <span>新建对话</span>
      </button>

      <nav class="list">
        <template v-for="group in groups" :key="group.label">
          <p class="group-label">{{ group.label }}</p>

          <div
            v-for="conversation in group.items"
            :key="conversation.id"
            class="item"
            :class="{ active: conversation.id === currentId }"
          >
            <button class="item-main" type="button" @click="emit('select', conversation.id)">
              <AppIcon name="message" :size="15" class="item-icon" />
              <span class="item-title">{{ conversation.title }}</span>
            </button>
            <button
              class="item-del"
              type="button"
              aria-label="删除对话"
              @click.stop="emit('delete', conversation.id)"
            >
              <AppIcon name="trash" :size="14" />
            </button>
          </div>
        </template>

        <p v-if="!groups.length" class="empty">还没有对话记录</p>
      </nav>

      <div class="bottom">
        <button class="row" type="button" @click="emit('toggle-theme')">
          <AppIcon :name="theme === 'dark' ? 'sun' : 'moon'" :size="16" />
          <span>{{ theme === 'dark' ? '浅色模式' : '深色模式' }}</span>
        </button>

        <button
          class="row danger"
          type="button"
          :disabled="!conversations.length"
          @click="handleClear"
        >
          <AppIcon name="trash" :size="16" />
          <span>{{ confirming ? '再点一次确认清空' : '清空全部对话' }}</span>
        </button>

        <p class="version">{{ APP_NAME }} {{ APP_VERSION }}</p>
      </div>
    </aside>
  </div>
</template>

<style scoped>
.layer {
  position: absolute;
  inset: 0;
  z-index: 40;
  pointer-events: none;
}

.scrim {
  position: absolute;
  inset: 0;
  background: rgba(14, 15, 20, 0.42);
  opacity: 0;
  transition: opacity 0.28s ease;
  -webkit-backdrop-filter: blur(2px);
  backdrop-filter: blur(2px);
}

.sidebar {
  position: absolute;
  top: 0;
  bottom: 0;
  left: 0;
  width: min(84vw, 320px);
  display: flex;
  flex-direction: column;
  background: var(--bg-subtle);
  border-right: 1px solid var(--border);
  transform: translateX(-102%);
  transition: transform 0.3s cubic-bezier(0.22, 1, 0.36, 1);
  will-change: transform;
}

.open {
  pointer-events: auto;
}

.open .scrim {
  opacity: 1;
}

.open .sidebar {
  transform: translateX(0);
  box-shadow: var(--shadow-lg);
}

.top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: calc(10px + env(safe-area-inset-top)) 8px 4px 14px;
}

.brand {
  display: flex;
  align-items: center;
  gap: 9px;
}

.name {
  font-size: 15px;
  font-weight: 650;
  letter-spacing: -0.01em;
}

.new-chat {
  display: flex;
  align-items: center;
  gap: 7px;
  margin: 6px 12px 4px;
  padding: 0 12px;
  height: 42px;
  border: 1px solid var(--border);
  border-radius: 12px;
  background: var(--bg);
  color: var(--text);
  font-size: 13.5px;
  font-weight: 500;
  transition:
    border-color 0.16s ease,
    box-shadow 0.16s ease;
}

.new-chat:hover {
  border-color: var(--border-strong);
  box-shadow: var(--shadow-sm);
}

.list {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: 4px 8px 12px;
  scrollbar-width: thin;
}

.group-label {
  margin: 13px 8px 4px;
  font-size: 11px;
  letter-spacing: 0.02em;
  color: var(--text-3);
}

.item {
  display: flex;
  align-items: center;
  border-radius: 10px;
  transition: background-color 0.15s ease;
}

.item:hover {
  background: var(--surface);
}

.item.active {
  background: var(--bg);
  box-shadow: var(--shadow-sm);
}

.item-main {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 1;
  min-width: 0;
  padding: 8px 6px 8px 9px;
  color: var(--text-2);
  font-size: 13px;
  text-align: left;
}

.item.active .item-main {
  color: var(--text);
  font-weight: 500;
}

.item-icon {
  flex: none;
  color: var(--text-3);
}

.item-title {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.item-del {
  display: grid;
  place-items: center;
  width: 26px;
  height: 26px;
  margin-right: 4px;
  border-radius: 7px;
  color: var(--text-3);
  opacity: 0;
  transition:
    opacity 0.15s ease,
    color 0.15s ease,
    background-color 0.15s ease;
}

.item:hover .item-del,
.item.active .item-del {
  opacity: 1;
}

.item-del:hover {
  color: var(--danger);
  background: rgba(229, 72, 77, 0.08);
}

.empty {
  margin: 40px 0 0;
  text-align: center;
  font-size: 12.5px;
  color: var(--text-3);
}

.bottom {
  flex: none;
  display: flex;
  flex-direction: column;
  gap: 1px;
  padding: 6px 8px calc(10px + env(safe-area-inset-bottom));
  border-top: 1px solid var(--border);
}

.row {
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 9px 9px;
  border-radius: 9px;
  color: var(--text-2);
  font-size: 12.5px;
  text-align: left;
  transition:
    background-color 0.15s ease,
    color 0.15s ease;
}

.row:hover {
  background: var(--surface);
  color: var(--text);
}

.row.danger:hover {
  color: var(--danger);
}

.row:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.version {
  margin: 6px 0 0;
  padding: 0 9px;
  font-size: 10.5px;
  color: var(--text-3);
}

@media (hover: none) {
  .item-del {
    opacity: 0.6;
  }
}
</style>
