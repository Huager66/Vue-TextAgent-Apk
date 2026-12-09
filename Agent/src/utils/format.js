const DAY = 24 * 60 * 60 * 1000

function startOfToday() {
  const now = new Date()
  return new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()
}

/** 12:05 */
export function formatClock(timestamp) {
  const date = new Date(timestamp)
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
}

/** 用于侧边栏分组的文案 */
export function groupLabel(timestamp) {
  const base = startOfToday()
  const time = Number(timestamp) || 0
  if (time >= base) return '今天'
  if (time >= base - DAY) return '昨天'
  if (time >= base - 7 * DAY) return '7 天内'
  if (time >= base - 30 * DAY) return '30 天内'
  return '更早'
}
