<script setup lang="ts">
import { computed } from 'vue';
import { useConfigStore } from '@/stores/config';
import logoDark from '@/assets/images/logos/logo_dark_alternative.png';
import logoLight from '@/assets/images/logos/logo_light_alternative.png';
import DocsView from './DocsView.vue';

const config = useConfigStore();
const brandLogo = computed(() => (config.config.darkMode ? logoDark : logoLight));
const signedIn = !!sessionStorage.getItem('user');
</script>

<template>
  <div class="docs-public">
    <header class="docs-public__bar orbit-panel">
      <RouterLink to="/" class="docs-public__brand" aria-label="Orbitus, página inicial">
        <img :src="brandLogo" alt="Orbitus" />
      </RouterLink>
      <div class="docs-public__actions">
        <Button :icon="config.config.darkMode ? 'pi pi-moon' : 'pi pi-sun'" aria-label="Alternar tema"
          severity="secondary" text rounded @click="config.changeTheme" />
        <RouterLink :to="signedIn ? '/app' : '/entrar'" class="p-button docs-public__cta">
          {{ signedIn ? 'Ir para o app' : 'Entrar' }}
        </RouterLink>
      </div>
    </header>
    <main class="docs-public__main">
      <DocsView standalone />
    </main>
  </div>
</template>

<style scoped lang="scss">
.docs-public { min-height: 100vh; padding: calc(.75rem + var(--app-safe-area-top)) .75rem 2rem; background: var(--app-bg); }
.docs-public__bar { display: flex; align-items: center; justify-content: space-between; gap: 1rem; max-width: 1180px; margin: 0 auto .85rem; padding: .55rem .9rem; }
.docs-public__brand img { display: block; height: 3.4rem; margin: -.6rem 0; }
.docs-public__actions { display: flex; align-items: center; gap: .5rem; }
.docs-public__cta { text-decoration: none; }
</style>
