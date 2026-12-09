/**
 * 极简 Markdown 渲染器（无第三方依赖）
 * 支持：标题 / 段落 / 有序·无序列表 / 引用 / 分割线 / 围栏代码块 / 行内代码 / 粗斜体 / 链接 / 删除线
 * 安全策略：先整体 HTML 转义，再做标记替换，因此不会执行用户输入里的标签或脚本。
 */

const ESCAPES = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
}

export function escapeHtml(value = '') {
  return String(value).replace(/[&<>"']/g, (char) => ESCAPES[char])
}

function renderInline(text = '') {
  let out = escapeHtml(text)
  const codeSpans = []

  // 行内代码先摘出来，避免里面的 * _ 等符号被后续规则误伤
  out = out.replace(/`([^`\n]+)`/g, (_, code) => {
    codeSpans.push(`<code>${code}</code>`)
    return `\u0000${codeSpans.length - 1}\u0000`
  })

  out = out.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>')
  out = out.replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>')
  out = out.replace(/~~([^~\n]+)~~/g, '<del>$1</del>')
  out = out.replace(
    /\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)/g,
    '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>',
  )

  return out.replace(/\u0000(\d+)\u0000/g, (_, index) => codeSpans[Number(index)] ?? '')
}

function renderCodeBlock(code, lang) {
  const language = (lang || 'text')
    .trim()
    .replace(/[^\w+#.-]/g, '')
    .slice(0, 20)
  return [
    '<div class="code-block">',
    '<div class="code-head">',
    `<span class="code-lang">${escapeHtml(language || 'text')}</span>`,
    '<button class="code-copy" type="button">复制</button>',
    '</div>',
    `<pre><code>${escapeHtml(code)}</code></pre>`,
    '</div>',
  ].join('')
}

const RE = {
  fence: /^\s*```/,
  heading: /^\s{0,3}(#{1,6})\s+(.*?)\s*#*\s*$/,
  hr: /^\s{0,3}([-*_])\s*(?:\1\s*){2,}$/,
  quote: /^\s{0,3}>\s?/,
  ul: /^\s*[-*+]\s+/,
  ol: /^\s*\d+[.)]\s+/,
}

function isBlockStart(line) {
  return (
    RE.fence.test(line) ||
    RE.heading.test(line) ||
    RE.hr.test(line) ||
    RE.quote.test(line) ||
    RE.ul.test(line) ||
    RE.ol.test(line)
  )
}

export function renderMarkdown(source = '') {
  if (!source) return ''

  const lines = String(source).replace(/\r\n?/g, '\n').split('\n')
  const blocks = []
  let index = 0

  while (index < lines.length) {
    const line = lines[index]

    if (!line.trim()) {
      index += 1
      continue
    }

    // 围栏代码块
    if (RE.fence.test(line)) {
      const lang = line.replace(/^\s*```/, '').trim()
      const code = []
      index += 1
      while (index < lines.length && !RE.fence.test(lines[index])) {
        code.push(lines[index])
        index += 1
      }
      if (index < lines.length) index += 1 // 跳过结束围栏
      blocks.push(renderCodeBlock(code.join('\n'), lang))
      continue
    }

    // 标题
    const heading = line.match(RE.heading)
    if (heading) {
      const level = heading[1].length
      blocks.push(`<h${level}>${renderInline(heading[2])}</h${level}>`)
      index += 1
      continue
    }

    // 分割线
    if (RE.hr.test(line)) {
      blocks.push('<hr />')
      index += 1
      continue
    }

    // 引用
    if (RE.quote.test(line)) {
      const quote = []
      while (index < lines.length && RE.quote.test(lines[index])) {
        quote.push(lines[index].replace(RE.quote, ''))
        index += 1
      }
      blocks.push(`<blockquote><p>${renderInline(quote.join(' '))}</p></blockquote>`)
      continue
    }

    // 无序列表
    if (RE.ul.test(line)) {
      const items = []
      while (index < lines.length && RE.ul.test(lines[index])) {
        items.push(`<li>${renderInline(lines[index].replace(RE.ul, ''))}</li>`)
        index += 1
      }
      blocks.push(`<ul>${items.join('')}</ul>`)
      continue
    }

    // 有序列表
    if (RE.ol.test(line)) {
      const items = []
      while (index < lines.length && RE.ol.test(lines[index])) {
        items.push(`<li>${renderInline(lines[index].replace(RE.ol, ''))}</li>`)
        index += 1
      }
      blocks.push(`<ol>${items.join('')}</ol>`)
      continue
    }

    // 普通段落
    const paragraph = []
    while (index < lines.length && lines[index].trim() && !isBlockStart(lines[index])) {
      paragraph.push(lines[index].trim())
      index += 1
    }

    if (paragraph.length) {
      blocks.push(`<p>${paragraph.map(renderInline).join('<br />')}</p>`)
    } else {
      index += 1 // 兜底，避免死循环
    }
  }

  return blocks.join('\n')
}
