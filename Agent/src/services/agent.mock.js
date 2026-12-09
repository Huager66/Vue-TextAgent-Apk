/**
 * 本地模拟的「文本助手」引擎。
 *
 * 定位：写短小的文段（开头 / 结尾 / 描写 / 文案），以及攒好词好句。
 * 演示项目不内置 API Key，所以用分片流式输出模拟生成过程，交互体验一致。
 *
 * 接真实模型时，把 streamChat 换成真正的流式请求，保持事件格式即可：
 *   { type: 'content', text }   ->  正文分片
 *   { type: 'end', cancelled }  ->  结束
 */

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

/* ------------------------------------------------------------------ */
/* 素材库                                                              */
/* ------------------------------------------------------------------ */

const PARAGRAPHS = [
  '清晨的光落在窗台上，像一层很薄的蜜。杯子里的热气慢慢升起来，新的一天就这样安静地开始了。',
  '傍晚的风掠过街道，把路灯一盏一盏点亮。有人赶着回家，有人刚出门，城市在明暗之间换了一口气。',
  '雨停之后，屋檐还在滴水。空气里有泥土和青草的味道，整条街都显得干净又温柔。',
  '夜色慢慢沉下来，远处的灯像撒在水面上的碎金。风带着一点凉意，把白天没说完的话吹散在转角。',
  '秋天把树叶染成金黄，也把人的脚步放慢了一点。走在路上，连影子都显得从容。',
  '海边的风带着咸味，把头发吹得乱七八糟。远处的船慢慢靠岸，像一个迟到的句号。',
]

const PHRASES = [
  '风从窗缝里挤进来，把桌上的光吹得晃了一下。',
  '有些话不必说完，像茶凉之前的那口回甘。',
  '云被夕阳揉碎，撒了一整条街的金色。',
  '日子是一页一页翻过去的，偶尔也会想停在某一页。',
  '月亮很轻，落在水面上，连波纹都不敢大声。',
  '把心事折小一点，放进口袋，走路就轻了。',
  '风把秋天吹得很薄，一抬头就看见远山。',
  '街角的面包店亮着灯，像给晚归的人留的一句话。',
]

/* ------------------------------------------------------------------ */
/* 文案生成                                                            */
/* ------------------------------------------------------------------ */

function pick(list, count) {
  const pool = [...list]
  const picked = []
  while (pool.length && picked.length < count) {
    picked.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0])
  }
  return picked
}

// 从用户的请求里抠出一个主题词，抠不出来就返回空
function extractTopic(question) {
  let topic = String(question || '').trim()
  topic = topic.replace(/[?？。!！,，；;：:]/g, '')
  topic = topic.replace(/^(帮我|请|麻烦|给我|来|写|生成|整|搞)+/g, '')
  topic = topic.replace(/^(一段|一篇|一个|一句|几句|一些|关于|短小的|短的)+/g, '')
  topic = topic.replace(
    /(的)?(短小)?(文段|文字|文案|段落|内容|开头|结尾|描写|句子|好词好句|好句|金句|标题)+$/g,
    '',
  )
  topic = topic.replace(/的$/, '').trim()
  return topic.length > 16 ? topic.slice(0, 16) : topic
}

function greetingAnswer() {
  return `你好，我是你的**文本助手**。

可以帮你：
- 写短小的文段：开头、结尾、描写、朋友圈文案
- 攒好词好句：金句、标题、句子改写

给我一个主题就行，比如「秋天」「雨夜」「咖啡」。`
}

function thanksAnswer() {
  return '不客气。想写什么随时告诉我，一个词的主题也可以。'
}

function paragraphAnswer(topic) {
  const passage = pickPassage(topic)
  const heading = topic ? `### ${topic} · 短句成段` : '### 一段小文字'
  return `${heading}

${passage}

> 共 ${passage.length} 字。需要更短、更口语，或者换一种情绪，告诉我。`
}

// 能猜到主题就选对味的段落，猜不到就随机
function pickPassage(topic) {
  const text = String(topic || '')
  if (/秋/.test(text)) return PARAGRAPHS[4]
  if (/雨/.test(text)) return PARAGRAPHS[2]
  if (/夜|晚|灯|月/.test(text)) return PARAGRAPHS[3]
  if (/晨|早|光|窗/.test(text)) return PARAGRAPHS[0]
  if (/街|城|路|傍晚|黄昏/.test(text)) return PARAGRAPHS[1]
  if (/海|船|风/.test(text)) return PARAGRAPHS[5]
  return pick(PARAGRAPHS, 1)[0]
}

function phrasesAnswer(topic) {
  const lines = pick(PHRASES, 4)
    .map((line) => `- ${line}`)
    .join('\n')
  const intro = topic ? `围绕「${topic}」，给你几句好句：` : '给你几句好句：'
  return `${intro}

${lines}

> 想换成更温柔或更清冷的语气，跟我说一声。`
}

function titlesAnswer(topic) {
  if (!topic) {
    return '给我一个主题，比如「秋天」「雨夜」，我来帮你起几个标题。'
  }
  return `关于「${topic}」的三个标题：

1. ${topic}，是一封没有寄出的信
2. 在${topic}里，慢一点
3. 关于${topic}的三分钟

> 想要更文艺或更直白的，我再调。`
}

function pickAnswer(question) {
  const text = String(question || '').trim()
  const lower = text.toLowerCase()

  if (/^(你好|hi|hello|嗨|哈喽|在吗)/.test(lower) && text.length <= 10) return greetingAnswer()
  if (/谢谢|感谢|辛苦/.test(text)) return thanksAnswer()
  if (/标题|题目/.test(text)) return titlesAnswer(extractTopic(text))
  if (/好词|好句|金句|句子|优美|语录/.test(text)) return phrasesAnswer(extractTopic(text))
  return paragraphAnswer(extractTopic(text))
}

/* ------------------------------------------------------------------ */
/* 模拟流                                                              */
/* ------------------------------------------------------------------ */

async function* streamText(text, delay = 10) {
  let index = 0
  while (index < text.length) {
    const step = 2 + Math.floor(Math.random() * 4)
    yield text.slice(index, index + step)
    index += step
    await sleep(delay * (0.6 + Math.random() * 0.9))
  }
}

/**
 * 模拟一次流式回答。
 * @param {{ messages?: Array, signal?: { cancelled: boolean } }} options
 */
export async function* streamChat({ messages = [], signal } = {}) {
  const question = [...messages].reverse().find((item) => item.role === 'user')?.content ?? ''
  const answer = pickAnswer(question)
  const cancelled = () => Boolean(signal?.cancelled)

  await sleep(280)
  if (cancelled()) {
    yield { type: 'end', cancelled: true }
    return
  }

  for await (const chunk of streamText(answer)) {
    if (cancelled()) {
      yield { type: 'end', cancelled: true }
      return
    }
    yield { type: 'content', text: chunk }
  }

  yield { type: 'end', cancelled: false }
}
