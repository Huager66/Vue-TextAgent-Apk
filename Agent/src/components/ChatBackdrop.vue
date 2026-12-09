<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'

const videoRef = ref(null)
const posterUrl = './media/leaf-rain-poster.jpg'
const videoUrl = './media/leaf-rain.mp4'
let visibilityHandler = null
let gestureHandler = null

onMounted(() => {
  const video = videoRef.value
  if (!video) return

  const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)')

  if (reduceMotion?.matches) {
    video.pause()
  } else {
    video.play?.().catch(() => {
      // 自动播放被拦截时，用户第一次触摸页面再启动
      gestureHandler = () => {
        video.play?.().catch(() => {})
      }
      document.addEventListener('pointerdown', gestureHandler, {
        once: true,
        passive: true,
      })
    })
  }

  visibilityHandler = () => {
    if (document.hidden) {
      video.pause()
    } else if (!reduceMotion?.matches) {
      video.play?.().catch(() => {})
    }
  }
  document.addEventListener('visibilitychange', visibilityHandler)
})

onBeforeUnmount(() => {
  if (visibilityHandler) {
    document.removeEventListener('visibilitychange', visibilityHandler)
  }
  if (gestureHandler) {
    document.removeEventListener('pointerdown', gestureHandler)
  }
})
</script>

<template>
  <div class="scene" aria-hidden="true">
    <video
      ref="videoRef"
      class="video"
      autoplay
      muted
      loop
      playsinline
      preload="auto"
      :poster="posterUrl"
      disablepictureinpicture
      tabindex="-1"
    >
      <source :src="videoUrl" type="video/mp4" />
    </video>
  </div>
</template>

<style scoped>
.scene {
  position: absolute;
  inset: 0;
  z-index: 0;
  overflow: hidden;
  pointer-events: none;
  background: var(--video-fallback-bg);
}

.video {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  object-position: 50% 45%;
}
</style>
