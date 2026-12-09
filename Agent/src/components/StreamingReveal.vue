<script setup>
import { ref, watch } from 'vue'

const props = defineProps({
  text: { type: String, default: '' },
})

/**
 * 每个字一个 span，key 固定。
 * 后续 chunk 只追加新节点，旧节点保留，所以每个字的渐显动画能完整播完。
 */
const chars = ref([])
let nextId = 0
let previous = ''

function sync(value) {
  const text = value || ''

  // 重新生成 / 内容被替换时重置
  if (!text.startsWith(previous)) {
    chars.value = []
    previous = ''
  }

  const added = text.slice(previous.length)
  if (!added) return

  const batch = Array.from(added).map((char, index) => ({
    id: nextId++,
    char,
    // 同一批字稍微错开，形成波浪感
    delay: Math.min(index * 36, 280),
  }))

  chars.value = chars.value.concat(batch)
  previous = text
}

watch(() => props.text, sync, { immediate: true })
</script>

<template>
  <div class="reveal">
    <span
      v-for="item in chars"
      :key="item.id"
      class="char"
      :style="{ animationDelay: `${item.delay}ms` }"
      >{{ item.char }}</span
    >
  </div>
</template>

<style scoped>
.reveal {
  font-size: 15.5px;
  line-height: 1.78;
  color: var(--text);
  white-space: pre-wrap;
  word-break: break-word;
  overflow-wrap: anywhere;
}

.char {
  animation: char-in 1.15s cubic-bezier(0.22, 0.61, 0.36, 1) both;
}

@keyframes char-in {
  from {
    opacity: 0;
    filter: blur(2.5px);
  }
  to {
    opacity: 1;
    filter: blur(0);
  }
}

@media (prefers-reduced-motion: reduce) {
  .char {
    animation: none;
  }
}
</style>
