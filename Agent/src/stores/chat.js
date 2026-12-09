import { computed, reactive, watch } from 'vue'
import { STORAGE_KEYS } from '../config'

const DEFAULT_TITLE = '新的对话'
const TITLE_MAX = 18

const uid = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`

const state = reactive({
  conversations: [],
  currentId: null,
  loaded: false,
})

const current = computed(
  () => state.conversations.find((item) => item.id === state.currentId) || null,
)

/* ------------------------------ 持久化 ------------------------------ */

let flushTimer = null

function persistNow() {
  clearTimeout(flushTimer)
  flushTimer = null
  try {
    localStorage.setItem(
      STORAGE_KEYS.conversations,
      JSON.stringify({
        version: 1,
        currentId: state.currentId,
        conversations: state.conversations,
      }),
    )
  } catch (error) {
    console.warn('[chat] 会话保存失败：', error)
  }
}

function persistSoon() {
  clearTimeout(flushTimer)
  flushTimer = setTimeout(persistNow, 600)
}

watch(state, persistSoon, { deep: true })

if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', persistNow)
}

/* ------------------------------ 数据规整 ------------------------------ */

function normalizeMessage(message = {}) {
  const role = message.role === 'assistant' ? 'assistant' : 'user'
  return {
    id: typeof message.id === 'string' ? message.id : uid(),
    role,
    content: typeof message.content === 'string' ? message.content : '',
    status: 'done',
    feedback: message.feedback === 'up' || message.feedback === 'down' ? message.feedback : null,
    cancelled: Boolean(message.cancelled),
    createdAt: Number(message.createdAt) || Date.now(),
  }
}

function normalizeConversation(conversation = {}) {
  const createdAt = Number(conversation.createdAt) || Date.now()
  return {
    id: typeof conversation.id === 'string' ? conversation.id : uid(),
    title:
      typeof conversation.title === 'string' && conversation.title.trim()
        ? conversation.title.trim()
        : DEFAULT_TITLE,
    createdAt,
    updatedAt: Number(conversation.updatedAt) || createdAt,
    serverOnly: Boolean(conversation.serverOnly),
    messages: Array.isArray(conversation.messages)
      ? conversation.messages.map(normalizeMessage).filter((item) => item.content || item.cancelled)
      : [],
  }
}

/* ------------------------------ 公开方法 ------------------------------ */

function load() {
  if (state.loaded) return
  state.loaded = true

  try {
    const raw = localStorage.getItem(STORAGE_KEYS.conversations)
    if (!raw) return

    const data = JSON.parse(raw)
    const list = Array.isArray(data?.conversations) ? data.conversations : []

    state.conversations = list
      .filter((item) => item && Array.isArray(item.messages))
      .map(normalizeConversation)

    state.currentId = state.conversations.some((item) => item.id === data.currentId)
      ? data.currentId
      : (state.conversations[0]?.id ?? null)
  } catch (error) {
    console.warn('[chat] 会话读取失败：', error)
  }
}

function mergeRemote(remoteList = []) {
  if (!Array.isArray(remoteList) || remoteList.length === 0) return state.conversations

  const existing = new Map(state.conversations.map((item) => [item.id, item]))
  const merged = []

  for (const server of remoteList) {
    const id =
      typeof server.client_id === 'string' && server.client_id ? server.client_id : server.id
    if (!id) continue

    const createdAt = Date.parse(server.created_at) || Date.now()
    const messages = (Array.isArray(server.messages) ? server.messages : []).map((message) => ({
      id: message.client_id || message.id,
      role: message.role,
      content: message.content,
      cancelled: message.cancelled,
      feedback: message.feedback,
      createdAt: Date.parse(message.created_at) || Date.now(),
    }))

    // 数据库 updated_at 可能被同步/触发器刷新，按最后一条消息时间排序更准
    const updatedAt = Math.max(createdAt, ...messages.map((message) => message.createdAt))

    const remote = normalizeConversation({
      id,
      serverOnly: !server.client_id,
      title: server.title,
      createdAt,
      updatedAt,
      messages,
    })

    const local = existing.get(id)
    if (!local) {
      merged.push(remote)
      existing.delete(id)
      continue
    }

    const localStreaming = local.messages.some((item) => item.status === 'streaming')
    const localCount = local.messages.length
    const remoteCount = remote.messages.length
    const localTime = Number(local.updatedAt) || 0
    const remoteTime = Number(remote.updatedAt) || 0

    // 本地还有在生成的回答时不要覆盖；否则消息更全/更新的一方优先
    const useRemote =
      !localStreaming &&
      (remoteCount > localCount ||
        (remoteCount === localCount && remoteTime > localTime + 1000))

    merged.push(useRemote ? remote : local)
    existing.delete(id)
  }

  // 本地独有的会话保留（稍后由 syncAll 补传）
  for (const local of existing.values()) merged.push(local)

  merged.sort((a, b) => (Number(b.updatedAt) || 0) - (Number(a.updatedAt) || 0))
  state.conversations = merged

  if (!merged.some((item) => item.id === state.currentId)) {
    state.currentId = merged[0]?.id ?? null
  }

  persistNow()
  return merged
}

function createConversation() {
  const now = Date.now()
  state.conversations.unshift({
    id: uid(),
    title: DEFAULT_TITLE,
    createdAt: now,
    updatedAt: now,
    messages: [],
  })
  state.currentId = state.conversations[0].id
  return state.conversations[0]
}

function ensureConversation() {
  return current.value || createConversation()
}

function select(id) {
  state.currentId = state.conversations.some((item) => item.id === id) ? id : null
}

function remove(id) {
  const index = state.conversations.findIndex((item) => item.id === id)
  if (index < 0) return

  state.conversations.splice(index, 1)
  if (state.currentId === id) {
    state.currentId = state.conversations[0]?.id ?? null
  }
}

function clearAll() {
  state.conversations.splice(0, state.conversations.length)
  state.currentId = null
  persistNow()
}

function addMessage(conversation, role, content = '', extra = {}) {
  const now = Date.now()
  conversation.messages.push({
    id: uid(),
    role,
    content,
    status: 'done',
    feedback: null,
    cancelled: false,
    createdAt: now,
    ...extra,
  })
  conversation.updatedAt = now
  // 必须返回响应式代理，直接操作原始对象不会触发视图更新
  return conversation.messages[conversation.messages.length - 1]
}

function autoTitle(conversation, text) {
  if (conversation.title && conversation.title !== DEFAULT_TITLE) return

  const clean = String(text).replace(/\s+/g, ' ').trim()
  if (!clean) return

  conversation.title =
    clean.length > TITLE_MAX ? `${clean.slice(0, TITLE_MAX)}…` : clean
}

function removeFrom(conversation, messageId) {
  const index = conversation.messages.findIndex((item) => item.id === messageId)
  if (index < 0) return null
  conversation.messages.splice(index, conversation.messages.length - index)
  conversation.updatedAt = Date.now()
  return index
}

export function useChatStore() {
  return {
    state,
    current,
    load,
    mergeRemote,
    createConversation,
    ensureConversation,
    select,
    remove,
    clearAll,
    addMessage,
    autoTitle,
    removeFrom,
    persistNow,
  }
}
