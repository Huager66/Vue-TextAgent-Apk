<template>
  <svg class="art" viewBox="0 0 200 160" role="img" aria-label="文本助手">
    <defs>
      <linearGradient id="pen-body" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#93a6ff" />
        <stop offset="0.55" stop-color="#4d6bfe" />
        <stop offset="1" stop-color="#3550d8" />
      </linearGradient>
      <linearGradient id="paper-bg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#ffffff" />
        <stop offset="1" stop-color="#f5f7ff" />
      </linearGradient>
    </defs>

    <ellipse cx="100" cy="86" rx="86" ry="60" fill="#4d6bfe" opacity="0.08" />
    <ellipse cx="98" cy="140" rx="52" ry="7" fill="#4d6bfe" opacity="0.07" />

    <g transform="rotate(-6 100 84)">
      <rect
        x="48"
        y="26"
        width="104"
        height="114"
        rx="14"
        fill="url(#paper-bg)"
        stroke="#e2e7f6"
      />
      <rect x="64" y="50" width="60" height="8" rx="4" fill="#dce3f6" />
      <rect x="64" y="70" width="72" height="8" rx="4" fill="#e9eef9" />
      <rect x="64" y="90" width="54" height="8" rx="4" fill="#e9eef9" />
      <rect x="64" y="110" width="66" height="8" rx="4" fill="#eff3fb" />
    </g>

    <g transform="rotate(38 146 92)">
      <rect x="139" y="24" width="14" height="80" rx="7" fill="url(#pen-body)" />
      <rect x="139" y="24" width="14" height="16" rx="7" fill="#a9b6ff" />
      <path d="M139 104 h14 l-7 17 z" fill="#2f46c9" />
      <circle cx="146" cy="121" r="1.6" fill="#ffffff" opacity="0.9" />
    </g>

    <path
      d="M37 38 l2.6 6.6 6.6 2.6-6.6 2.6-2.6 6.6-2.6-6.6-6.6-2.6 6.6-2.6Z"
      fill="#7a90ff"
      opacity="0.9"
    />
    <path
      d="M168 112 l1.9 4.8 4.8 1.9-4.8 1.9-1.9 4.8-1.9-4.8-4.8-1.9 4.8-1.9Z"
      fill="#9fb0ff"
      opacity="0.8"
    />
  </svg>
</template>

<style scoped>
.art {
  display: block;
  width: 176px;
  max-width: 52vw;
  height: auto;
  margin: 0 auto;
}
</style>
