<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import VoiceComposer from './components/VoiceComposer.vue'
import ChatHeader from './components/ChatHeader.vue'
import ChatSidebar from './components/ChatSidebar.vue'
import MessageItem from './components/MessageItem.vue'
import WelcomeView from './components/WelcomeView.vue'
import ChatBackdrop from './components/ChatBackdrop.vue'
import AppIcon from './components/AppIcon.vue'
import { useChatStore } from './stores/chat'
import { streamChat } from './services/agent'
import { deleteConversationRemote, syncAll, syncConversation } from './services/sync'
import { fetchHistory } from './services/history'
import { STORAGE_KEYS } from './config'

const store = useChatStore()

const sidebarOpen = ref(false)
const theme = ref('light')
const isStreaming = ref(false)
const controller = ref(null)
const streamingId = ref(null)
const toast = ref({ visible: false, text: '' })
const stickToBottom = ref(true)
const headerScrolled = ref(false)

const scroller = ref(null)

let toastTimer = null
let pinTimer = null
let pinUntil = 0
let bottomObserver = null

const conversation = store.current
const messages = computed(() => conversation.value?.messages ?? [])
const showWelcome = computed(() => messages.value.length === 0)

// 每条助手回答一批 20 条：第一批星光，第二批绿叶，之后交替
const assistantMarkers = computed(() => {
  const markers = new Map()
  let index = 0

  for (const message of messages.value) {
    if (message.role !== 'assistant') continue
    markers.set(message.id, index % 2 === 0 ? 'star' : 'leaf')
    index += 1
  }

  return markers
})

/* ------------------------------ 主题 ------------------------------ */

function applyTheme(next) {
  theme.value = next
  document.documentElement.dataset.theme = next
  try {
    localStorage.setItem(STORAGE_KEYS.theme, next)
  } catch {
    /* 忽略隐私模式下的写入失败 */
  }
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', next === 'dark' ? '#0e0f12' : '#ffffff')
}

function toggleTheme() {
  applyTheme(theme.value === 'dark' ? 'light' : 'dark')
}

/* ------------------------------ 提示 ------------------------------ */

function notify(text) {
  toast.value = { visible: true, text }
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => {
    toast.value = { visible: false, text: '' }
  }, 1800)
}

/* ------------------------------ 滚动 ------------------------------ */

function onScroll() {
  const el = scroller.value
  if (!el) return

  const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 96
  headerScrolled.value = el.scrollTop > 4

  // 刚进入页面 / 刚切会话的一小段时间里，浏览器可能恢复旧滚动位置，
  // 或者字体、视口尺寸还在变化。这段时间强制钉在底部。
  if (performance.now() < pinUntil && !atBottom) {
    stickToBottom.value = true
    scrollToBottom(false)
    return
  }

  stickToBottom.value = atBottom
}

function scrollToBottom(smooth = true) {
  const el = scroller.value
  if (!el) return

  if (smooth) {
    el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' })
  } else {
    // 直接赋值在移动端 Safari 上比 scrollTo 更稳
    el.scrollTop = el.scrollHeight
  }
}

function pinToBottom() {
  stickToBottom.value = true
  pinUntil = performance.now() + 900

  scrollToBottom(false)
  requestAnimationFrame(() => {
    scrollToBottom(false)
    requestAnimationFrame(() => scrollToBottom(false))
  })

  clearTimeout(pinTimer)
  pinTimer = setTimeout(() => {
    if (stickToBottom.value || performance.now() < pinUntil) scrollToBottom(false)
  }, 240)
}

function onViewportResize() {
  // 手机地址栏收起/展开会改变可视高度，底部位置也要跟着修正
  if (stickToBottom.value || performance.now() < pinUntil) scrollToBottom(false)
}

function setupBottomObserver() {
  const content = scroller.value?.firstElementChild
  if (!content || typeof ResizeObserver === 'undefined') return

  bottomObserver?.disconnect()
  bottomObserver = new ResizeObserver(() => {
    if (stickToBottom.value || performance.now() < pinUntil) scrollToBottom(false)
  })
  bottomObserver.observe(content)
}

const growth = computed(() => {
  const list = messages.value
  const last = list[list.length - 1]
  return `${list.length}:${last ? last.content.length : 0}:${last?.status ?? ''}`
})

watch(growth, async () => {
  if (!stickToBottom.value) return
  await nextTick()
  scrollToBottom(false)
})

watch(
  () => store.state.currentId,
  async () => {
    await nextTick()
    pinToBottom()
    setupBottomObserver()
  },
)

async function restoreHistory() {
  const remote = await fetchHistory()
  // null = 读取失败，先不补传，避免用旧本地数据覆盖云端新消息
  if (remote === null) return

  if (remote.length > 0) {
    store.mergeRemote(remote)
  }

  // 合并完成后再补传：此时本地/云端已经是取较全的一方，不会误删
  syncAll(store.state.conversations)

  await nextTick()
  setupBottomObserver()
  if (stickToBottom.value || performance.now() < pinUntil) {
    pinToBottom()
  }
}

/* ------------------------------ 会话动作 ------------------------------ */

async function handleSend(text) {
  const target = store.ensureConversation()
  store.addMessage(target, 'user', text)
  store.autoTitle(target, text)

  stickToBottom.value = true
  await nextTick()
  scrollToBottom(false)

  await generateReply(target)
}

async function generateReply(target) {
  const reply = store.addMessage(target, 'assistant', '', { status: 'streaming' })
  reply.statusText = ''

  isStreaming.value = true
  const signal = { cancelled: false }
  controller.value = signal
  streamingId.value = target.id

  const history = target.messages
    .filter((item) => item.role === 'user' || (item.role === 'assistant' && item.status === 'done' && item.content))
    .slice(-12)
    .map((item) => ({ role: item.role, content: item.content }))

  try {
    for await (const event of streamChat({ messages: history, signal })) {
      if (event.type === 'status') {
        reply.statusText = event.text
      } else if (event.type === 'content') {
        reply.statusText = ''
        reply.content += event.text
      } else if (event.type === 'end') {
        reply.cancelled = Boolean(event.cancelled)
      }
    }
  } catch (error) {
    reply.error = error?.message || '生成失败，请稍后重试'
  } finally {
    reply.status = 'done'
    reply.statusText = ''
    isStreaming.value = false
    controller.value = null
    streamingId.value = null
    store.persistNow()

    // 会话还在（没被删掉）时，镜像到后端数据库
    if (store.state.conversations.some((item) => item.id === target.id)) {
      syncConversation(target)
    }
  }
}

function handleStop() {
  if (!controller.value) return
  controller.value.cancelled = true
}

async function handleRegenerate(message) {
  if (isStreaming.value) return
  const target = conversation.value
  if (!target) return
  if (store.removeFrom(target, message.id) === null) return
  await generateReply(target)
}

function handleFeedback(message, type) {
  message.feedback = message.feedback === type ? null : type
  if (message.feedback) notify('感谢反馈')
  if (conversation.value) syncConversation(conversation.value)
}

function handleNewChat() {
  // 不立即创建空会话，等用户发出第一条语音时再建，避免历史里堆一堆空对话
  store.select(null)
  sidebarOpen.value = false
}

function handleSelect(id) {
  store.select(id)
  sidebarOpen.value = false
}

// 删除 / 清空时先把正在进行的生成停掉，避免回复写进已删除的会话
function stopStreamFor(id) {
  if (!isStreaming.value || !controller.value) return
  if (id && streamingId.value !== id) return
  controller.value.cancelled = true
}

function handleDelete(id) {
  stopStreamFor(id)
  const target = store.state.conversations.find((item) => item.id === id)
  store.remove(id)
  deleteConversationRemote(id, Boolean(target?.serverOnly))
  notify('已删除对话')
}

function handleClearAll() {
  stopStreamFor()
  const targets = store.state.conversations.map((item) => ({
    id: item.id,
    serverOnly: Boolean(item.serverOnly),
  }))
  store.clearAll()
  targets.forEach(({ id, serverOnly }) => deleteConversationRemote(id, serverOnly))
  sidebarOpen.value = false
  notify('已清空全部对话')
}

async function copyText(text, options = {}) {
  if (!text) return
  try {
    await navigator.clipboard.writeText(text)
    if (!options.silent) notify('已复制')
  } catch {
    const area = document.createElement('textarea')
    area.value = text
    area.style.position = 'fixed'
    area.style.opacity = '0'
    document.body.appendChild(area)
    area.select()
    try {
      document.execCommand('copy')
      if (!options.silent) notify('已复制')
    } catch {
      notify('复制失败，请手动选择')
    }
    area.remove()
  }
}

/* ------------------------------ 快捷键 ------------------------------ */

function handleGlobalKey(event) {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault()
    handleNewChat()
    return
  }
  if (event.key === 'Escape') sidebarOpen.value = false
}

/* ------------------------------ 生命周期 ------------------------------ */

onMounted(() => {
  const saved = localStorage.getItem(STORAGE_KEYS.theme)
  const prefersDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false
  applyTheme(saved === 'dark' || saved === 'light' ? saved : prefersDark ? 'dark' : 'light')

  // 不要恢复上一次的滚动位置，进入会话应该直接看最新消息
  try {
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual'
  } catch {
    /* 忽略 */
  }

  store.load()
  void restoreHistory()

  window.addEventListener('keydown', handleGlobalKey)
  window.addEventListener('resize', onViewportResize)
  window.addEventListener('load', onViewportResize)
  window.visualViewport?.addEventListener('resize', onViewportResize)

  nextTick(() => {
    pinToBottom()
    setupBottomObserver()
    nextTick(() => scrollToBottom(false))

    document.fonts?.ready
      ?.then(() => {
        if (stickToBottom.value || performance.now() < pinUntil) scrollToBottom(false)
      })
      .catch(() => {})
  })
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleGlobalKey)
  window.removeEventListener('resize', onViewportResize)
  window.removeEventListener('load', onViewportResize)
  window.visualViewport?.removeEventListener('resize', onViewportResize)
  bottomObserver?.disconnect()
  clearTimeout(pinTimer)
  clearTimeout(toastTimer)
  store.persistNow()
})
</script>

<template>
  <div class="app">
    <ChatSidebar
      :open="sidebarOpen"
      :conversations="store.state.conversations"
      :current-id="store.state.currentId"
      :theme="theme"
      @close="sidebarOpen = false"
      @new-chat="handleNewChat"
      @select="handleSelect"
      @delete="handleDelete"
      @clear-all="handleClearAll"
      @toggle-theme="toggleTheme"
    />

    <div class="stage">
      <ChatBackdrop />

      <ChatHeader
        :scrolled="headerScrolled"
        @menu="sidebarOpen = true"
        @new-chat="handleNewChat"
      />

      <main ref="scroller" class="chat-scroll" @scroll.passive="onScroll">
        <div class="chat-inner">
          <WelcomeView v-if="showWelcome" />

          <div v-else class="messages">
            <MessageItem
              v-for="(message, index) in messages"
              :key="message.id"
              :message="message"
              :is-last="index === messages.length - 1"
              :streaming="
                isStreaming && conversation?.id === streamingId && index === messages.length - 1
              "
              :marker="assistantMarkers.get(message.id) || 'star'"
              @copy="copyText"
              @regenerate="handleRegenerate"
              @feedback="handleFeedback"
            />
          </div>
        </div>
      </main>

      <Transition name="pop">
        <button
          v-if="!stickToBottom"
          class="to-bottom"
          type="button"
          aria-label="回到底部"
          @click="scrollToBottom(true)"
        >
          <AppIcon name="chevron-down" :size="20" />
        </button>
      </Transition>

      <VoiceComposer
        :streaming="isStreaming"
        @send="handleSend"
        @stop="handleStop"
        @notice="notify"
      />
    </div>

    <Transition name="toast">
      <div v-if="toast.visible" class="toast" role="status">{{ toast.text }}</div>
    </Transition>
  </div>
</template>

<style scoped>
.app {
  position: relative;
  display: flex;
  width: 100%;
  max-width: 980px;
  height: 100vh;
  height: 100dvh;
  margin: 0 auto;
  overflow: hidden;
  background: var(--bg);
}

.stage {
  position: relative;
  flex: 1;
  min-width: 0;
  height: 100%;
  display: flex;
  flex-direction: column;
  overflow: hidden;

  /* 视频背景上的文字统一为白色 */
  --text: #ffffff;
  --text-2: rgba(255, 255, 255, 0.84);
  --text-3: rgba(255, 255, 255, 0.62);
  --border: rgba(255, 255, 255, 0.16);
  --border-strong: rgba(255, 255, 255, 0.24);
  --user-bubble: rgba(4, 18, 11, 0.46);
  --user-bubble-text: #ffffff;
  --code-bg: rgba(4, 18, 11, 0.52);
  --header-bg: transparent;
}

.chat-scroll {
  position: relative;
  z-index: 1;
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-width: none;
  -ms-overflow-style: none;
}

.chat-scroll::-webkit-scrollbar {
  display: none;
  width: 0;
  height: 0;
}

.chat-scroll::-webkit-scrollbar-track {
  background: transparent;
}

.chat-scroll::-webkit-scrollbar-thumb {
  background: var(--surface-hover);
  border: 2px solid var(--bg);
  border-radius: 8px;
}

.chat-inner {
  width: 100%;
  max-width: 760px;
  min-height: 100%;
  margin: 0 auto;
  padding: 4px 16px 8px;
  display: flex;
  flex-direction: column;
}

.messages {
  display: flex;
  flex-direction: column;
  gap: 22px;
  padding: 14px 0 10px;
}

.to-bottom {
  position: absolute;
  left: 50%;
  bottom: 148px;
  transform: translateX(-50%);
  width: 36px;
  height: 36px;
  display: grid;
  place-items: center;
  border: 1px solid rgba(255, 255, 255, 0.22);
  border-radius: 50%;
  background: rgba(4, 18, 11, 0.52);
  color: #fff;
  box-shadow: var(--shadow-md);
  -webkit-backdrop-filter: blur(10px);
  backdrop-filter: blur(10px);
  z-index: 6;
}

.to-bottom:hover {
  color: #fff;
  background: rgba(4, 18, 11, 0.72);
}

.pop-enter-active,
.pop-leave-active {
  transition:
    opacity 0.18s ease,
    transform 0.18s ease;
}

.pop-enter-from,
.pop-leave-to {
  opacity: 0;
  transform: translate(-50%, 8px) scale(0.92);
}

.toast {
  position: absolute;
  left: 50%;
  bottom: 132px;
  transform: translateX(-50%);
  z-index: 60;
  padding: 8px 15px;
  border-radius: 999px;
  background: rgba(26, 27, 33, 0.92);
  color: #fff;
  font-size: 12.5px;
  white-space: nowrap;
  pointer-events: none;
  box-shadow: var(--shadow-md);
}

.toast-enter-active,
.toast-leave-active {
  transition:
    opacity 0.2s ease,
    transform 0.2s ease;
}

.toast-enter-from,
.toast-leave-to {
  opacity: 0;
  transform: translate(-50%, 8px);
}

@media (min-width: 900px) {
  .app {
    border-inline: 1px solid var(--border);
    box-shadow: var(--shadow-md);
  }
}
</style>
