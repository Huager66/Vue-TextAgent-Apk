<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import AppIcon from './AppIcon.vue'
import AppLogo from './AppLogo.vue'
import StreamingReveal from './StreamingReveal.vue'
import { renderMarkdown } from '../utils/markdown'

const props = defineProps({
  message: { type: Object, required: true },
  isLast: { type: Boolean, default: false },
  streaming: { type: Boolean, default: false },
  marker: { type: String, default: 'star' },
})

const emit = defineEmits(['copy', 'regenerate', 'feedback'])

const isUser = computed(() => props.message.role === 'user')
const html = computed(() => renderMarkdown(props.message.content || ''))

// 流式时先逐字渐显；结束后稍等一下，让最后几个字把动画播完，再换成 Markdown
const revealing = ref(props.streaming)
let settleTimer = null

watch(
  () => props.streaming,
  (value) => {
    clearTimeout(settleTimer)
    if (value) {
      revealing.value = true
      return
    }
    if (!revealing.value) return
    settleTimer = setTimeout(() => {
      revealing.value = false
    }, 1500)
  },
)

const showActions = computed(
  () =>
    !isUser.value &&
    !props.streaming &&
    !revealing.value &&
    (Boolean(props.message.content) || Boolean(props.message.cancelled)),
)
const showStopped = computed(
  () => !isUser.value && !props.streaming && !props.message.content && props.message.cancelled,
)

/* ---------------------- 每段 / 每行单独的复制按钮 ---------------------- */

const mdRef = ref(null)

const COPY_ICON =
  '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="12" height="12" rx="2.4"/><path d="M5 15H4.2A2.2 2.2 0 0 1 2 12.8V4.2A2.2 2.2 0 0 1 4.2 2h8.6A2.2 2.2 0 0 1 15 4.2V5"/></svg>'

const CHECK_ICON =
  '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>'

function blockText(block) {
  const clone = block.cloneNode(true)
  clone.querySelectorAll('button').forEach((button) => button.remove())
  clone.querySelectorAll('ul, ol').forEach((list) => list.remove())
  clone.querySelectorAll('br').forEach((br) => br.replaceWith('\n'))
  return (clone.textContent || '').replace(/\n{3,}/g, '\n\n').trim()
}

async function writeClipboard(text) {
  try {
    await navigator.clipboard.writeText(text)
  } catch {
    const area = document.createElement('textarea')
    area.value = text
    area.style.position = 'fixed'
    area.style.opacity = '0'
    document.body.appendChild(area)
    area.select()
    try {
      document.execCommand('copy')
    } finally {
      area.remove()
    }
  }
}

function flashCopied(button) {
  button.classList.add('copied')
  button.innerHTML = CHECK_ICON
  clearTimeout(button._copiedTimer)
  button._copiedTimer = setTimeout(() => {
    button.classList.remove('copied')
    button.innerHTML = COPY_ICON
  }, 1200)
}

function splitLineParagraphs(root) {
  root.querySelectorAll('p').forEach((paragraph) => {
    if (paragraph.closest('blockquote') || !paragraph.querySelector('br')) return

    const wrapper = document.createElement('div')
    wrapper.className = 'md-lines'
    let line = document.createElement('div')
    line.className = 'md-line'

    Array.from(paragraph.childNodes).forEach((node) => {
      if (node.nodeName === 'BR') {
        if (line.textContent.trim()) wrapper.appendChild(line)
        line = document.createElement('div')
        line.className = 'md-line'
        return
      }
      line.appendChild(node.cloneNode(true))
    })
    if (line.textContent.trim()) wrapper.appendChild(line)

    if (wrapper.children.length) paragraph.replaceWith(wrapper)
  })
}

function decorateBlocks() {
  const root = mdRef.value
  if (!root) return

  // 一个段落里用 <br> 分了好几行时，拆成独立的行，每行一个复制按钮
  splitLineParagraphs(root)

  const blocks = root.querySelectorAll('.md-line, p, li, h1, h2, h3, h4, h5, h6, blockquote')
  blocks.forEach((block) => {
    if (block.closest('pre')) return
    // 引用里的 p 不单独加，整个引用一个按钮
    if (block.tagName === 'P' && block.closest('blockquote')) return
    if (block.querySelector(':scope > .block-copy')) return

    block.classList.add('md-block')

    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'block-copy'
    button.setAttribute('aria-label', '复制这一行')
    button.title = '复制这一行'
    button.innerHTML = COPY_ICON
    button.addEventListener('click', (event) => {
      event.stopPropagation()
      const text = blockText(block)
      if (!text) return
      void writeClipboard(text)
      flashCopied(button)
    })

    block.appendChild(button)
  })
}

function scheduleDecorate() {
  void nextTick(decorateBlocks)
}

onMounted(scheduleDecorate)
watch(html, scheduleDecorate)
watch(revealing, (value) => {
  if (!value) scheduleDecorate()
})

// 复制成功后把图标换成对勾，比弹提示更轻
const copied = ref(false)
let copyTimer = null

function copyMessage(text) {
  emit('copy', text, { silent: true })
  copied.value = true
  clearTimeout(copyTimer)
  copyTimer = setTimeout(() => {
    copied.value = false
  }, 1500)
}

onBeforeUnmount(() => {
  clearTimeout(copyTimer)
  clearTimeout(settleTimer)
})

function onContentClick(event) {
  const button = event.target.closest?.('.code-copy')
  if (!button) return

  const code = button.closest('.code-block')?.querySelector('code')?.textContent ?? ''
  if (!code) return

  emit('copy', code, { silent: true })
  button.textContent = '已复制'
  window.setTimeout(() => {
    button.textContent = '复制'
  }, 1500)
}
</script>

<template>
  <article v-if="isUser" class="msg user">
    <div class="bubble">{{ message.content }}</div>
    <div class="user-tools">
      <button
        class="tool"
        type="button"
        :aria-label="copied ? '已复制' : '复制消息'"
        :title="copied ? '已复制' : '复制'"
        @click="copyMessage(message.content)"
      >
        <AppIcon :name="copied ? 'check' : 'copy'" :size="14" />
      </button>
    </div>
  </article>

  <article v-else class="msg assistant">
    <AppLogo :size="26" class="avatar" />

    <div class="body">
      <StreamingReveal
        v-if="message.content && revealing"
        :text="message.content"
        class="reveal-body"
      />

      <div
        v-else-if="message.content"
        ref="mdRef"
        class="md"
        :class="`marker-${marker}`"
        v-html="html"
        @click="onContentClick"
      />

      <div v-else-if="streaming" class="typing" aria-label="正在生成">
        <span class="dot"></span><span class="dot"></span><span class="dot"></span>
        <span v-if="message.statusText" class="typing-status">{{ message.statusText }}</span>
      </div>

      <p v-if="showStopped" class="stopped">已停止生成</p>

      <p v-if="message.error" class="error">
        <AppIcon name="alert" :size="14" />
        {{ message.error }}
      </p>

      <div v-if="showActions" class="actions">
        <button
          v-if="message.content"
          class="tool"
          type="button"
          :aria-label="copied ? '已复制' : '复制回答'"
          :title="copied ? '已复制' : '复制'"
          @click="copyMessage(message.content)"
        >
          <AppIcon :name="copied ? 'check' : 'copy'" :size="15" />
        </button>

        <button
          v-if="isLast"
          class="tool"
          type="button"
          aria-label="重新生成"
          title="重新生成"
          @click="emit('regenerate', message)"
        >
          <AppIcon name="refresh" :size="15" />
        </button>

        <button
          class="tool"
          type="button"
          aria-label="有帮助"
          title="有帮助"
          :class="{ active: message.feedback === 'up' }"
          @click="emit('feedback', message, 'up')"
        >
          <AppIcon name="thumb-up" :size="15" />
        </button>

        <button
          class="tool"
          type="button"
          aria-label="没帮助"
          title="没帮助"
          :class="{ active: message.feedback === 'down' }"
          @click="emit('feedback', message, 'down')"
        >
          <AppIcon name="thumb-down" :size="15" />
        </button>
      </div>
    </div>
  </article>
</template>

<style scoped>
.msg {
  animation: rise 0.28s ease both;
}

@keyframes rise {
  from {
    opacity: 0;
    transform: translateY(6px);
  }
}

/* ---------------- 用户消息 ---------------- */
.user {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 1px;
  padding-left: 14%;
}

.bubble {
  max-width: 100%;
  padding: 10px 14px;
  border-radius: 18px;
  background: var(--user-bubble);
  color: var(--user-bubble-text);
  font-size: 15.5px;
  line-height: 1.7;
  white-space: pre-wrap;
  word-break: break-word;
  overflow-wrap: anywhere;
}

.user-tools {
  opacity: 0;
  transition: opacity 0.16s ease;
}

.user:hover .user-tools,
.user:focus-within .user-tools {
  opacity: 1;
}

/* ---------------- 助手消息 ---------------- */
.assistant {
  display: grid;
  grid-template-columns: 26px minmax(0, 1fr);
  gap: 11px;
  align-items: start;
}

.avatar {
  margin-top: 1px;
}

.body {
  min-width: 0;
  padding: 11px 14px 9px;
  border-radius: 18px;
  background: var(--user-bubble);
  color: var(--user-bubble-text);
}

/* 逐字渐显结束、切换到 Markdown 时轻轻淡入，避免生硬跳变 */
.md {
  animation: md-in 0.22s ease both;
  text-shadow:
    0 1px 3px rgba(0, 0, 0, 0.48),
    0 0 14px rgba(0, 0, 0, 0.2);
}

@keyframes md-in {
  from {
    opacity: 0.72;
  }
}

/* 列表前：一颗大星光 + 两颗小星光 / 带露珠的绿叶，按每条回答交替 */
.md.marker-star :deep(ul),
.md.marker-leaf :deep(ul) {
  list-style: none;
  padding-left: 0;
}

.md.marker-star :deep(ul > li),
.md.marker-leaf :deep(ul > li) {
  position: relative;
  padding-left: 30px;
}

.md.marker-leaf :deep(ul > li) {
  padding-left: 32px;
}

.md.marker-star :deep(ul > li)::before,
.md.marker-star :deep(ul > li)::after,
.md.marker-leaf :deep(ul > li)::before,
.md.marker-leaf :deep(ul > li)::after {
  content: '';
  position: absolute;
  pointer-events: none;
  background-repeat: no-repeat;
  background-position: center;
  background-size: contain;
  transform-origin: center;
}

/* 大星光 */
.md.marker-star :deep(ul > li)::before {
  left: 0;
  top: 0.3em;
  width: 20px;
  height: 20px;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cdefs%3E%3ClinearGradient id='g' x1='0' y1='0' x2='1' y2='1'%3E%3Cstop offset='0' stop-color='%23ffe89a'/%3E%3Cstop offset='1' stop-color='%23f2a51a'/%3E%3C/linearGradient%3E%3C/defs%3E%3Cpath fill='url(%23g)' d='M12 1.6c1.2 6.5 4.2 9.5 10.7 10.7-6.5 1.2-9.5 4.2-10.7 10.7C10.8 16.5 7.8 13.5 1.3 12.3 7.8 11.1 10.8 8.1 12 1.6Z'/%3E%3Ccircle cx='12' cy='12' r='1.7' fill='%23fff7d6' opacity='.95'/%3E%3C/svg%3E");
  filter: drop-shadow(0 0 3px rgba(242, 165, 26, 0.38));
  animation: star-breathe 3s ease-in-out infinite;
}

/* 两颗小星光 */
.md.marker-star :deep(ul > li)::after {
  left: 12px;
  top: 0.15em;
  width: 14px;
  height: 14px;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath fill='%23ffd35e' d='M8.2 1.8c.8 3.9 2.5 5.6 6.4 6.4-3.9.8-5.6 2.5-6.4 6.4C7.4 10.7 5.7 9 1.8 8.2 5.7 7.4 7.4 5.7 8.2 1.8Z'/%3E%3Cpath fill='%23fff0b8' d='M18.4 11.6c.4 2.2 1.4 3.2 3.6 3.6-2.2.4-3.2 1.4-3.6 3.6-.4-2.2-1.4-3.2-3.6-3.6 2.2-.4 3.2-1.4 3.6-3.6Z'/%3E%3C/svg%3E");
  animation: star-twinkle 2.6s ease-in-out infinite;
  animation-delay: 0.35s;
}

/* 三片宽叶的小枝 */
.md.marker-leaf :deep(ul > li)::before {
  left: 0;
  top: 0.06em;
  width: 26px;
  height: 26px;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cdefs%3E%3ClinearGradient id='g' x1='0' y1='0' x2='1' y2='1'%3E%3Cstop offset='0' stop-color='%23b7f7c3'/%3E%3Cstop offset='.55' stop-color='%234cc76a'/%3E%3Cstop offset='1' stop-color='%23218c46'/%3E%3C/linearGradient%3E%3C/defs%3E%3Cpath d='M10.6 22c.6-4.6 1.7-8.3 4.2-12.2' stroke='%233f9f51' stroke-width='1.1' fill='none' stroke-linecap='round'/%3E%3Cg stroke='%23e9fbe9' stroke-width='.35'%3E%3Cpath fill='url(%23g)' d='M0 0C-2.6-3.8-2.3-7.7.2-10.2 2.7-7.7 3-3.8.4 0Z' transform='translate(14.2 10.5) rotate(20) scale(.85)'/%3E%3Cpath fill='url(%23g)' d='M0 0C-2.6-3.8-2.3-7.7.2-10.2 2.7-7.7 3-3.8.4 0Z' transform='translate(13.2 13.6) rotate(-58) scale(.8)'/%3E%3Cpath fill='url(%23g)' d='M0 0C-2.6-3.8-2.3-7.7.2-10.2 2.7-7.7 3-3.8.4 0Z' transform='translate(14.4 15.6) rotate(56) scale(.8)'/%3E%3C/g%3E%3Cellipse cx='17.8' cy='4.4' rx='.75' ry='1' fill='%23e8fbff' opacity='.9' transform='rotate(20 17.8 4.4)'/%3E%3Cellipse cx='9.4' cy='14.5' rx='.6' ry='.85' fill='%23e8fbff' opacity='.85' transform='rotate(-40 9.4 14.5)'/%3E%3C/svg%3E");
  filter: drop-shadow(0 2px 2px rgba(35, 120, 70, 0.24));
  animation: leaf-sway 3.8s ease-in-out infinite;
}

/* 叶尖露珠 */
.md.marker-leaf :deep(ul > li)::after {
  left: 20px;
  top: 0.7em;
  width: 5px;
  height: 6px;
  border-radius: 50%;
  background: radial-gradient(
    circle at 35% 30%,
    #fff 0 30%,
    rgba(220, 255, 245, 0.8) 55%,
    transparent 75%
  );
  box-shadow: 0 0 5px rgba(255, 255, 255, 0.8);
  animation: dew-glint 3s ease-in-out infinite;
}

@keyframes star-breathe {
  0%,
  100% {
    transform: scale(0.9) rotate(-4deg);
    opacity: 0.84;
  }
  50% {
    transform: scale(1.08) rotate(3deg);
    opacity: 1;
  }
}

@keyframes star-twinkle {
  0%,
  100% {
    transform: scale(0.72) rotate(-10deg);
    opacity: 0.32;
  }
  50% {
    transform: scale(1.08) rotate(8deg);
    opacity: 1;
  }
}

@keyframes leaf-sway {
  0%,
  100% {
    transform: rotate(-7deg) translateY(0);
  }
  50% {
    transform: rotate(6deg) translateY(-2px);
  }
}

@keyframes dew-glint {
  0%,
  100% {
    transform: scale(0.78);
    opacity: 0.32;
  }
  50% {
    transform: scale(1.16);
    opacity: 1;
  }
}

@media (prefers-reduced-motion: reduce) {
  .md.marker-star :deep(ul > li)::before,
  .md.marker-star :deep(ul > li)::after,
  .md.marker-leaf :deep(ul > li)::before,
  .md.marker-leaf :deep(ul > li)::after {
    animation: none;
  }
}

/* 每一段 / 每一行右侧的单独复制按钮 */
.md :deep(.md-lines) {
  margin: 0 0 10px;
}

.md :deep(.md-block) {
  position: relative;
  padding-right: 26px;
}

.md :deep(.md-block > .block-copy) {
  position: absolute;
  top: 0;
  right: -1px;
  width: 26px;
  height: 26px;
  padding: 0;
  display: grid;
  place-items: center;
  border-radius: 6px;
  color: #fff;
  background: transparent;
  opacity: 0.55;
  filter: drop-shadow(0 1px 2px rgba(0, 0, 0, 0.5));
  transition:
    opacity 0.15s ease,
    background-color 0.15s ease,
    color 0.15s ease;
}

.md :deep(.md-block > .block-copy:hover),
.md :deep(.md-block > .block-copy:focus-visible) {
  opacity: 1;
  background: rgba(0, 0, 0, 0.28);
  color: #fff;
}

.md :deep(.md-block > .block-copy.copied) {
  opacity: 1;
  color: #cfe0ff;
}

.md :deep(.md-block > .block-copy svg) {
  width: 13px;
  height: 13px;
}

@media (hover: none) {
  .md :deep(.md-block > .block-copy) {
    opacity: 0.72;
  }
}

.actions {
  display: flex;
  align-items: center;
  gap: 1px;
  margin: 6px 0 0 -7px;
}

.tool {
  width: 29px;
  height: 29px;
  display: grid;
  place-items: center;
  border-radius: 8px;
  color: rgba(255, 255, 255, 0.72);
  filter: drop-shadow(0 1px 2px rgba(0, 0, 0, 0.5));
  transition:
    background-color 0.15s ease,
    color 0.15s ease;
}

.tool:hover {
  background: rgba(0, 0, 0, 0.28);
  color: #fff;
}

.tool.active {
  color: #cfe0ff;
  background: rgba(185, 208, 255, 0.16);
}

.typing {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 10px 0 6px;
}

.typing .dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--text-3);
  animation: blink 1.25s infinite ease-in-out;
}

.typing .dot:nth-child(2) {
  animation-delay: 0.16s;
}

.typing .dot:nth-child(3) {
  animation-delay: 0.32s;
}

.typing-status {
  flex: 1;
  margin-left: 7px;
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  font-size: 12.5px;
  line-height: 1.5;
  color: var(--text-3);
}

@keyframes blink {
  0%,
  80%,
  100% {
    opacity: 0.28;
    transform: translateY(0);
  }
  40% {
    opacity: 1;
    transform: translateY(-2px);
  }
}

.error {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 8px 0 0;
  padding: 8px 10px;
  border-radius: 10px;
  background: rgba(229, 72, 77, 0.08);
  color: var(--danger);
  font-size: 12.5px;
}

.stopped {
  margin: 2px 0 0;
  font-size: 13px;
  color: var(--text-3);
}

/* 触屏设备没有 hover，直接弱化显示 */
@media (hover: none) {
  .user-tools {
    opacity: 0.55;
  }
}
</style>
