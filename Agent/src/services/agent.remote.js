/**
 * 后端流式对话：POST /api/chat/stream（SSE）
 *
 * 事件格式与后端约定一致：
 *   { type: 'status', text }     // 比如「正在联网检索…」
 *   { type: 'content', text }
 *   { type: 'error', message }
 *   { type: 'end', cancelled }
 *
 * signal 是 App.vue 传入的 { cancelled } 普通对象，这里转换成 AbortController。
 */

const API_BASE = (import.meta.env?.VITE_API_BASE ?? 'http://127.0.0.1:8000').replace(/\/$/, '')

export async function* streamChatRemote({ messages = [], signal } = {}) {
  const abort = new AbortController()
  const watcher = setInterval(() => {
    if (signal?.cancelled) abort.abort()
  }, 200)

  try {
    const response = await fetch(`${API_BASE}/api/chat/stream`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messages: messages.map(({ role, content }) => ({ role, content })),
      }),
      signal: abort.signal,
    })

    if (!response.ok || !response.body) {
      throw new Error(`后端返回 ${response.status}`)
    }

    const reader = response.body.getReader()
    const decoder = new TextDecoder()
    let buffer = ''

    try {
      while (true) {
        const { done, value } = await reader.read()
        if (done) break

        buffer += decoder.decode(value, { stream: true })
        const blocks = buffer.split('\n\n')
        buffer = blocks.pop() ?? ''

        for (const block of blocks) {
          const dataLine = block.split('\n').find((line) => line.startsWith('data:'))
          if (!dataLine) continue

          let event
          try {
            event = JSON.parse(dataLine.slice(5).trim())
          } catch {
            continue
          }

          if (event.type === 'status') {
            yield { type: 'status', text: event.text || '' }
          } else if (event.type === 'content') {
            yield { type: 'content', text: event.text }
          } else if (event.type === 'error') {
            throw new Error(event.message || '生成失败')
          } else if (event.type === 'end') {
            yield { type: 'end', cancelled: Boolean(event.cancelled) }
            return
          }
        }
      }
    } catch (error) {
      if (error?.name === 'AbortError' || signal?.cancelled) {
        yield { type: 'end', cancelled: true }
        return
      }
      throw error
    }
  } finally {
    clearInterval(watcher)
    abort.abort()
  }
}
