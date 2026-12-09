/**
 * 把本地会话镜像到后端数据库。
 *
 * 启动时还会通过 /api/history 把云端会话合并回前端；
 * 这里负责把本地新增/修改的会话补传，失败不影响界面。
 */

const API_BASE = (import.meta.env?.VITE_API_BASE ?? '').replace(/\/$/, '')

function messageStatus(message) {
  if (message.cancelled) return 'cancelled'
  if (message.error) return 'error'
  return 'done'
}

function toPayload(conversation) {
  return {
    title: conversation.title || '新的对话',
    updated_at: new Date(conversation.updatedAt || Date.now()).toISOString(),
    messages: (conversation.messages || []).map((message) => ({
      client_id: message.id,
      role: message.role,
      content: message.content || '',
      status: messageStatus(message),
      cancelled: Boolean(message.cancelled),
      feedback:
        message.feedback === 'up' || message.feedback === 'down' ? message.feedback : null,
      created_at: new Date(message.createdAt || Date.now()).toISOString(),
    })),
  }
}

async function request(path, options) {
  if (!API_BASE) return false

  try {
    const response = await fetch(`${API_BASE}${path}`, options)
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`)
    }
    return true
  } catch (error) {
    // 数据库同步失败不影响本地使用，只记录
    console.warn('[sync] 会话同步失败：', error)
    return false
  }
}

export function syncConversation(conversation) {
  if (!API_BASE || !conversation || conversation.serverOnly) return
  void request(`/api/conversations/by-client/${encodeURIComponent(conversation.id)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(toPayload(conversation)),
  })
}

export function syncAll(conversations = []) {
  for (const conversation of conversations) {
    if (!conversation.serverOnly) syncConversation(conversation)
  }
}

export function deleteConversationRemote(conversationId, serverOnly = false) {
  if (!API_BASE || !conversationId) return

  const path = serverOnly
    ? `/api/conversations/${encodeURIComponent(conversationId)}`
    : `/api/conversations/by-client/${encodeURIComponent(conversationId)}`

  void request(path, { method: 'DELETE' })
}
