/**
 * 对话引擎入口。
 *
 * - 配置了 VITE_API_BASE：走 Py-Agent 后端的 SSE 流式接口
 * - 没配置：使用本地模拟引擎（离线也能演示）
 */

import { streamChat as streamMock } from './agent.mock'
import { streamChatRemote } from './agent.remote'

const API_BASE = import.meta.env?.VITE_API_BASE ?? ''

export async function* streamChat(options = {}) {
  if (!API_BASE) {
    yield* streamMock(options)
    return
  }
  yield* streamChatRemote(options)
}
