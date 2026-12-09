<script setup>
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue'

const props = defineProps({
  streaming: { type: Boolean, default: false },
})

const emit = defineEmits(['send', 'stop', 'notice'])

const HOLD_MS = 220
const API_BASE = (import.meta.env?.VITE_API_BASE ?? '').replace(/\/$/, '')

/* ------------------------------ 文字 ------------------------------ */

const text = ref('')
const input = ref(null)
const box = ref(null)

function resize() {
  const el = input.value
  if (!el) return
  el.style.height = 'auto'
  el.style.height = `${Math.min(el.scrollHeight, 132)}px`
}

function handleInput() {
  resize()
}

function submit() {
  const value = text.value.trim()
  if (!value || props.streaming || recording.value || transcribing.value) return

  emit('send', value)
  text.value = ''
  nextTick(resize)
}

function handleKeydown(event) {
  if (event.key !== 'Enter' || event.shiftKey || event.isComposing) return
  event.preventDefault()
  submit()
}

function focusInput() {
  const el = input.value
  if (!el) return
  el.focus()
  const end = el.value.length
  try {
    el.setSelectionRange(end, end)
  } catch {
    /* 忽略 */
  }
}

/* ------------------------------ 录音 + 后端识别 ------------------------------ */

const recording = ref(false)
const transcribing = ref(false)
const cancelZone = ref(false)

let holding = false
let cancelled = false
let mediaRecorder = null
let mediaStream = null
let chunks = []
let mimeType = 'audio/webm'
let uploadController = null

function resetVoiceState() {
  recording.value = false
  transcribing.value = false
  cancelZone.value = false
}

function stopTracks() {
  if (mediaStream) {
    mediaStream.getTracks().forEach((track) => track.stop())
    mediaStream = null
  }
}

function pickMimeType() {
  if (typeof MediaRecorder === 'undefined') return ''
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/ogg;codecs=opus',
    'audio/mp4',
  ]
  return candidates.find((item) => MediaRecorder.isTypeSupported?.(item)) || ''
}

async function openMicrophone() {
  const open = () => navigator.mediaDevices.getUserMedia({ audio: true })
  try {
    return await open()
  } catch (error) {
    if (error?.name !== 'NotReadableError') throw error
    // 有些 Android WebView 在音频约束或上一次占用未释放时会报 NotReadableError
    stopTracks()
    await new Promise((resolve) => setTimeout(resolve, 300))
    return await open()
  }
}

async function startRecording() {
  if (recording.value || transcribing.value || props.streaming) return

  if (!API_BASE) {
    emit('notice', '语音输入需要先启动后端服务')
    return
  }
  if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
    emit('notice', '当前浏览器不支持录音，建议使用 Chrome 或 Edge')
    return
  }

  try {
    try {
      mediaRecorder?.stop()
    } catch {
      /* 忽略 */
    }
    mediaRecorder = null
    stopTracks()
    mediaStream = await openMicrophone()
  } catch (error) {
    const messages = {
      NotAllowedError: '麦克风权限被拒绝，请在浏览器设置里允许后重试',
      NotFoundError: '没有找到可用的麦克风',
      NotReadableError: '麦克风被系统占用或无法打开，请重启手机后再试',
    }
    emit('notice', messages[error?.name] || '无法访问麦克风，请检查系统权限')
    return
  }

  // 申请权限期间用户已经松手了，就不启动录音
  if (!holding) {
    stopTracks()
    return
  }

  mimeType = pickMimeType()
  chunks = []
  cancelled = false

  const recorderOptions = { audioBitsPerSecond: 128000 }
  try {
    mediaRecorder = mimeType
      ? new MediaRecorder(mediaStream, { ...recorderOptions, mimeType })
      : new MediaRecorder(mediaStream, recorderOptions)
  } catch {
    stopTracks()
    emit('notice', '录音初始化失败，请重试')
    return
  }

  mediaRecorder.ondataavailable = (event) => {
    if (event.data && event.data.size > 0) chunks.push(event.data)
  }

  mediaRecorder.onstop = () => {
    const blob = new Blob(chunks, { type: mimeType || 'audio/webm' })
    chunks = []
    mediaRecorder = null
    stopTracks()

    const wasCancelled = cancelled
    cancelled = false

    if (wasCancelled) {
      resetVoiceState()
      return
    }

    void uploadAudio(blob)
  }

  mediaRecorder.start()
  recording.value = true
  cancelZone.value = false
  // 申请麦克风期间手指可能已经移到框外，录音一启动就补一次判断
  if (lastPointer) updateCancelZone(lastPointer)
  navigator.vibrate?.(10)
}

function finishRecording() {
  if (!recording.value) return
  recording.value = false
  transcribing.value = true
  try {
    mediaRecorder?.stop()
  } catch {
    resetVoiceState()
    emit('notice', '录音结束失败，请重试')
  }
}

function cancelRecording() {
  if (!recording.value) return
  cancelled = true
  recording.value = false
  transcribing.value = false
  try {
    mediaRecorder?.stop()
  } catch {
    stopTracks()
  }
  resetVoiceState()
}

async function uploadAudio(blob) {
  if (!blob || blob.size < 1200) {
    resetVoiceState()
    emit('notice', '没有听清，再说一次吧')
    return
  }

  uploadController = new AbortController()
  const timer = setTimeout(() => uploadController?.abort(), 120000)

  try {
    const form = new FormData()
    form.append('file', blob, 'voice.webm')

    const response = await fetch(`${API_BASE}/api/asr`, {
      method: 'POST',
      body: form,
      signal: uploadController.signal,
    })

    if (!response.ok) {
      const data = await response.json().catch(() => ({}))
      throw new Error(data.detail || `语音识别失败（${response.status}）`)
    }

    const data = await response.json()
    const value = String(data.text || '').trim()
    if (!value) {
      emit('notice', '没有听清，再说一次吧')
      return
    }

    emit('send', value)
  } catch (error) {
    if (error?.name === 'AbortError') {
      emit('notice', '语音识别超时或已取消')
    } else if (error instanceof TypeError) {
      emit('notice', '语音识别服务连接失败，请确认后端已启动')
    } else {
      emit('notice', error?.message || '语音识别失败，请重试')
    }
  } finally {
    clearTimeout(timer)
    uploadController = null
    resetVoiceState()
  }
}

/* ------------------------------ 按住输入框 ------------------------------ */

let pressTimer = null
let pressAt = 0
let pressType = ''
let activePointerId = null
let lastPointer = null

function preventTouchScroll(event) {
  if (holding || recording.value) event.preventDefault()
}

function addGestureListeners() {
  window.addEventListener('pointermove', onPointerMove, { passive: false })
  window.addEventListener('pointerup', onPointerUp, { passive: false })
  window.addEventListener('pointercancel', onPointerCancel)
  window.addEventListener('touchmove', preventTouchScroll, { passive: false })
}

function removeGestureListeners() {
  window.removeEventListener('pointermove', onPointerMove)
  window.removeEventListener('pointerup', onPointerUp)
  window.removeEventListener('pointercancel', onPointerCancel)
  window.removeEventListener('touchmove', preventTouchScroll)
}

function updateCancelZone(event) {
  if (!recording.value) return
  const rect = box.value?.getBoundingClientRect()
  if (!rect) return

  const outside =
    event.clientX < rect.left ||
    event.clientX > rect.right ||
    event.clientY < rect.top ||
    event.clientY > rect.bottom

  if (outside && !cancelZone.value) navigator.vibrate?.(8)
  cancelZone.value = outside
}

function onPointerMove(event) {
  if (activePointerId !== null && event.pointerId !== activePointerId) return
  lastPointer = { clientX: event.clientX, clientY: event.clientY }
  if (!recording.value) return
  event.preventDefault?.()
  updateCancelZone(event)
}

function onPointerDown(event) {
  if (holding) return
  if (event.target.closest?.('button')) return
  if (recording.value || transcribing.value) return
  if (props.streaming) return
  if (event.button !== undefined && event.button !== 0) return

  activePointerId = event.pointerId
  lastPointer = { clientX: event.clientX, clientY: event.clientY }
  pressType = event.pointerType
  pressAt = performance.now()
  holding = true

  // 捕获到外层 box：录音开始时内部 textarea 会被替换掉，
  // 如果捕获留在 textarea 上，触屏移动会触发 pointercancel
  try {
    box.value?.setPointerCapture?.(event.pointerId)
  } catch {
    /* 合成事件无法捕获，忽略 */
  }

  // 触屏按住时不要弹出键盘，也不要让页面跟着手指滚
  if (pressType === 'touch') event.preventDefault()

  removeGestureListeners()
  addGestureListeners()

  clearTimeout(pressTimer)
  pressTimer = setTimeout(() => {
    pressTimer = null
    void startRecording()
  }, HOLD_MS)
}

function onPointerUp(event) {
  if (activePointerId !== null && event.pointerId !== activePointerId) return

  try {
    box.value?.releasePointerCapture?.(event.pointerId)
  } catch {
    /* 忽略 */
  }

  clearTimeout(pressTimer)
  pressTimer = null
  holding = false
  activePointerId = null
  removeGestureListeners()

  if (recording.value) {
    // 松手的瞬间以最后记录的位置为准：在框外就是取消
    updateCancelZone(lastPointer || event)
    if (cancelZone.value) cancelRecording()
    else finishRecording()
    lastPointer = null
    return
  }

  lastPointer = null
}

function onPointerCancel(event) {
  if (activePointerId !== null && event?.pointerId !== activePointerId) return

  clearTimeout(pressTimer)
  pressTimer = null
  holding = false
  activePointerId = null
  removeGestureListeners()
  if (recording.value) cancelRecording()
  lastPointer = null
}

function onWindowKeydown(event) {
  if (event.key !== 'Escape') return
  if (recording.value) {
    cancelRecording()
  } else if (transcribing.value) {
    uploadController?.abort()
    uploadController = null
    resetVoiceState()
  }
}

function onPageHidden() {
  if (!document.hidden) return
  if (recording.value) cancelRecording()
  else stopTracks()
}

onMounted(() => {
  window.addEventListener('keydown', onWindowKeydown)
  document.addEventListener('visibilitychange', onPageHidden)
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onWindowKeydown)
  document.removeEventListener('visibilitychange', onPageHidden)
  removeGestureListeners()
  holding = false
  cancelled = true
  try {
    mediaRecorder?.stop()
  } catch {
    /* 忽略 */
  }
  stopTracks()
  uploadController?.abort()
  uploadController = null
})
</script>

<template>
  <footer class="composer">
    <div
      ref="box"
      class="box"
      :class="{ recording, cancel: cancelZone, transcribing }"
      @pointerdown="onPointerDown"
      @contextmenu.prevent
    >
      <div v-if="recording || transcribing" class="voice-row">
        <span v-if="recording" class="wave" aria-hidden="true">
          <i
            v-for="bar in 5"
            :key="bar"
            :style="{
              animationDelay: `${bar * 0.08}s`,
              animationDuration: `${0.55 + (bar % 3) * 0.12}s`,
            }"
          ></i>
        </span>
        <span v-else class="spinner" aria-hidden="true"></span>

        <span class="live-text">
          <template v-if="transcribing">正在识别…</template>
          <template v-else>{{ cancelZone ? '松开取消' : '正在聆听…' }}</template>
        </span>
      </div>

      <textarea
        v-if="!streaming"
        ref="input"
        v-model="text"
        class="input"
        :class="{ 'input-hidden': recording || transcribing }"
        rows="1"
        readonly
        inputmode="none"
        tabindex="-1"
        placeholder="按住说话"
        aria-label="按住说话"
      ></textarea>

      <p v-if="streaming" class="answering">
        正在回答…
        <button class="stop-link" type="button" @click="emit('stop')">停止</button>
      </p>
    </div>

    <p class="disclaimer">内容由 AI 生成，请仔细甄别</p>
  </footer>
</template>

<style scoped>
.composer {
  position: relative;
  z-index: 1;
  flex: none;
  padding: 6px 12px calc(10px + env(safe-area-inset-bottom));
  background: transparent;
}

.box {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  max-width: 760px;
  min-height: 54px;
  margin: 0 auto;
  padding: 0 18px;
  border: 1px solid var(--voice-border);
  border-radius: var(--radius-lg);
  background: var(--voice-bg);
  color: var(--voice-fg);
  /* 按住说话时手指可能会移出输入框，必须禁止页面跟着滚动，
     否则移动端会触发 pointercancel，红框和取消都收不到 */
  touch-action: none;
  transition:
    border-color 0.18s ease,
    box-shadow 0.18s ease,
    background-color 0.18s ease;
}

.box:focus-within {
  background: var(--voice-bg);
  border-color: var(--voice-border);
  box-shadow: 0 0 0 3px var(--voice-focus-ring);
}

/* 录音 / 识别中：整体变蓝 */
.box.recording,
.box.transcribing {
  background: var(--brand);
  border-color: var(--brand);
  color: #fff;
}

.box.recording {
  touch-action: none;
  animation: recording-glow 1.7s ease-in-out infinite;
}

@keyframes recording-glow {
  0%,
  100% {
    box-shadow: 0 8px 22px rgba(77, 107, 254, 0.3);
  }
  50% {
    box-shadow: 0 10px 32px rgba(77, 107, 254, 0.52);
  }
}

.box.transcribing {
  animation: recording-glow 2.4s ease-in-out infinite;
}

/* 移出输入框：整体变红，松手即取消 */
.box.cancel {
  background: var(--danger);
  border-color: var(--danger);
  color: #fff;
  animation: cancel-glow 1.2s ease-in-out infinite;
}

@keyframes cancel-glow {
  0%,
  100% {
    box-shadow: 0 8px 22px rgba(229, 72, 77, 0.3);
  }
  50% {
    box-shadow: 0 10px 32px rgba(229, 72, 77, 0.5);
  }
}

/* 录音行：波形 / 旋转 + 状态文字 */
.voice-row {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 14px 0;
}

.wave {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  height: 20px;
  flex: none;
  color: #fff;
}

.wave i {
  width: 3px;
  height: 6px;
  border-radius: 2px;
  background: currentColor;
  animation: wave 0.7s ease-in-out infinite;
}

@keyframes wave {
  0%,
  100% {
    height: 5px;
    opacity: 0.55;
  }
  50% {
    height: 18px;
    opacity: 1;
  }
}

.spinner {
  width: 16px;
  height: 16px;
  flex: none;
  border: 2px solid rgba(255, 255, 255, 0.35);
  border-top-color: #fff;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

.live-text {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  font-size: 16px;
  line-height: 1.55;
  color: #fff;
}

.input {
  width: 100%;
  max-height: 132px;
  padding: 14px 0;
  border: 0;
  outline: none;
  resize: none;
  background: transparent;
  font-size: 16px;
  line-height: 1.55;
  color: var(--voice-fg);
  caret-color: var(--voice-fg);
  overflow-y: auto;
  overscroll-behavior: contain;
  -webkit-touch-callout: none;
  pointer-events: none;
}

/* 录音时只把 textarea 视觉隐藏，不能从 DOM 移除：
   它是触屏 pointerdown 的原始目标，移除了浏览器会触发 pointercancel */
.input.input-hidden {
  position: absolute;
  left: 0;
  top: 0;
  width: 1px;
  height: 1px;
  min-height: 0;
  padding: 0;
  opacity: 0;
  pointer-events: none;
  overflow: hidden;
}

/* 空状态时提示文字居中显示 */
.input:placeholder-shown {
  text-align: center;
}

.input::placeholder {
  color: var(--voice-placeholder);
}

.answering {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0;
  padding: 15px 0;
  font-size: 15px;
  color: var(--voice-fg);
}

.stop-link {
  font-size: 13px;
  color: var(--voice-link);
  font-weight: 500;
}

.stop-link:hover {
  text-decoration: underline;
}

.disclaimer {
  max-width: 760px;
  margin: 7px auto 0;
  text-align: center;
  font-size: 11px;
  letter-spacing: 0.01em;
  color: var(--text-3);
  text-shadow: 0 1px 3px rgba(0, 0, 0, 0.5);
}
</style>
