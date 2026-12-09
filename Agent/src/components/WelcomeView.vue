<script setup>
import TextAssistantArt from './TextAssistantArt.vue'
import { APP_GREETING, APP_SUBTITLE } from '../config'
</script>

<template>
  <div class="welcome">
    <TextAssistantArt />
    <h2>{{ APP_GREETING }}</h2>
    <p class="sub">{{ APP_SUBTITLE }}</p>
  </div>
</template>

<style scoped>
.welcome {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 14px;
  padding: 32px 16px 24px;
  max-width: 560px;
  margin: 0 auto;
  width: 100%;
  text-align: center;
}

.welcome h2 {
  margin: 4px 0 0;
  font-size: 24px;
  font-weight: 650;
  letter-spacing: -0.02em;
  color: var(--text);
  text-shadow:
    0 2px 12px rgba(0, 0, 0, 0.5),
    0 1px 3px rgba(0, 0, 0, 0.4);
}

.sub {
  margin: 0;
  max-width: 320px;
  font-size: 14px;
  line-height: 1.75;
  color: var(--text-2);
  text-shadow: 0 1px 4px rgba(0, 0, 0, 0.5);
}

@media (max-width: 420px) {
  .welcome {
    gap: 12px;
    padding-top: 24px;
  }

  .welcome h2 {
    font-size: 22px;
  }
}
</style>
