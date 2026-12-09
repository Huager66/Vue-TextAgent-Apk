<script setup>
const props = defineProps({
  size: { type: Number, default: 28 },
})
</script>

<template>
  <span class="app-logo" :style="{ width: `${size}px`, height: `${size}px` }">
    <svg :width="size" :height="size" viewBox="0 0 24 24" aria-hidden="true">
      <g stroke="#fffdf7" stroke-width="0.55">
        <ellipse cx="12" cy="6.5" rx="3.1" ry="4.35" fill="#ff6f91" />
        <ellipse
          cx="12"
          cy="6.5"
          rx="3.1"
          ry="4.35"
          fill="#ffa94d"
          transform="rotate(72 12 12)"
        />
        <ellipse
          cx="12"
          cy="6.5"
          rx="3.1"
          ry="4.35"
          fill="#ffd43b"
          transform="rotate(144 12 12)"
        />
        <ellipse
          cx="12"
          cy="6.5"
          rx="3.1"
          ry="4.35"
          fill="#38d9a9"
          transform="rotate(216 12 12)"
        />
        <ellipse
          cx="12"
          cy="6.5"
          rx="3.1"
          ry="4.35"
          fill="#7c8cff"
          transform="rotate(288 12 12)"
        />
      </g>
      <circle cx="12" cy="12" r="2.7" fill="#fffdf7" />
      <circle cx="12" cy="12" r="1.25" fill="#ffc94d" />
    </svg>
  </span>
</template>

<style scoped>
.app-logo {
  display: inline-grid;
  place-items: center;
  flex: none;
  border-radius: 50%;
  background: radial-gradient(circle at 30% 25%, #ffffff 0%, #fff8ef 58%, #ffeede 100%);
  box-shadow:
    0 3px 10px rgba(20, 20, 30, 0.13),
    inset 0 0 0 1px rgba(20, 20, 30, 0.05);
}

.app-logo svg {
  display: block;
}
</style>
