<script setup lang="ts">
import { watch } from 'vue';
import OrbitLoader from '@/components/OrbitLoader.vue';
import { isGlobalLoading } from '@/services/requestLoader';

// Enquanto carrega, a página de trás não rola (o overlay já bloqueia os cliques).
watch(isGlobalLoading, (loading) => {
  document.documentElement.classList.toggle('global-loading', loading);
}, { immediate: true });
</script>

<template>
  <Teleport to="body">
    <Transition name="global-loader">
      <div v-if="isGlobalLoading" class="global-loader">
        <OrbitLoader />
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped lang="scss">
.global-loader {
  position: fixed;
  inset: 0;
  // acima de diálogos, menus e toasts do PrimeVue
  z-index: 5000;
  display: grid;
  place-items: center;
  padding: 1.5rem;
  background:
    radial-gradient(circle at 50% 45%, color-mix(in srgb, var(--orbit-purple) 14%, transparent), transparent 55%),
    color-mix(in srgb, var(--app-bg) 86%, transparent);
  backdrop-filter: blur(6px);
  -webkit-backdrop-filter: blur(6px);
}

.global-loader :deep(.orbit-loader__scene) {
  width: min(17rem, 72vw);
}

.global-loader-enter-active {
  transition: opacity 0.15s ease-out;
}

.global-loader-leave-active {
  transition: opacity 0.3s ease-in;
}

.global-loader-enter-from,
.global-loader-leave-to {
  opacity: 0;
}
</style>

<style lang="scss">
html.global-loading {
  overflow: hidden;
}
</style>
