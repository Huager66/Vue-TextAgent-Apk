/**
 * 启动时从 PostgreSQL 拉取云端历史，用来恢复 localStorage 里没有的会话。
 * 失败时静默回退本地，不阻塞页面。
 */

const API_BASE = (import.meta.env?.VITE_API_BASE ?? '').replace(/\/$/, '')

export async function fetchHistory() {
  if (!API_BASE) return []

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 10000)

  try {
    const response = await fetch(`${API_BASE}/api/history`, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    })
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`)
    }

    const data = await response.json()
    return Array.isArray(data) ? data : []
  } catch (error) {
    console.warn('[history] 读取云端历史失败，使用本地缓存：', error)
    // null 表示「读取失败」，[] 表示「读取成功但云端为空」
    return null
  } finally {
    clearTimeout(timer)
  }
}
