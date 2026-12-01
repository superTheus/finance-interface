<script setup lang="ts">
import { Routers } from '@/constants/routers';
import { useConfigStore } from '@/stores/config';
import { useUserStore } from '@/stores/user';
import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import logoDark from '@/assets/images/logos/logo_dark_alternative.png';
import logoLight from '@/assets/images/logos/logo_light_alternative.png';
import UserAvatar from '@/components/UserAvatar.vue';

const router = useRouter();
const route = useRoute();
const userStore = useUserStore();
const config = useConfigStore();
const brandLogo = computed(() => (config.config.darkMode ? logoDark : logoLight));

const emits = defineEmits(['close']);

const navigateTo = (path: string) => {
  router.push(`/app/${path}`);
  emits('close');
};

const isActive = (path: string) => route.path === `/app/${path}`;
</script>

<template>
  <div class="mobile-menu">
    <img :src="brandLogo" alt="Orbitus" class="mobile-brand" />

    <div class="menu-container">
      <button
        v-for="item in Routers"
        :key="item.path"
        type="button"
        :class="['menu-item', { active: isActive(item.path) }]"
        @click="navigateTo(item.path)"
      >
        <span class="icon-container">
          <i :class="['pi', item.icon]"></i>
        </span>
        <span class="menu-label">{{ item.name }}</span>
      </button>
    </div>

    <button type="button" :class="['mobile-profile', { active: isActive('profile') }]" @click="navigateTo('profile')">
      <UserAvatar :name="userStore.user?.nome || 'Usuário'" :photo="userStore.user?.foto" />
      <span class="mobile-profile-details"><strong :title="userStore.user?.nome">{{ userStore.user?.nome || 'Usuário' }}</strong><small :title="userStore.user?.email">{{ userStore.user?.email }}</small></span>
      <i class="pi pi-chevron-right"></i>
    </button>

    <div class="actions">
      <Button
        :icon="config.config.darkMode ? 'pi pi-moon' : 'pi pi-sun'"
        aria-label="Alternar tema"
        class="btn"
        @click="config.changeTheme"
        severity="secondary"
        text
      />
      <Button
        icon="pi pi-book"
        aria-label="Documentação"
        class="btn"
        @click="navigateTo('documentacao')"
        severity="secondary"
        text
      />
      <Button
        icon="pi pi-sign-out"
        aria-label="Sair"
        class="btn"
        @click="userStore.logout"
        severity="secondary"
        text
      />
    </div>
  </div>
</template>

<style scoped lang="scss">
.mobile-menu {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
  gap: 0.75rem;
}

.mobile-brand {
  flex: 0 0 auto;
  width: 100%;
  height: 3.85rem;
  object-fit: contain;
}

.menu-container {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  min-height: 0;
  gap: 0.35rem;
  overflow-y: auto;
  padding-right: 0.1rem;
}

.menu-item {
  display: flex;
  align-items: center;
  flex: 0 0 auto;
  gap: 0.65rem;
  width: 100%;
  min-height: 3rem;
  padding: 0.65rem 0.6rem;
  border: 1px solid transparent;
  border-radius: 8px;
  color: var(--app-text-muted);
  background: transparent;
  cursor: pointer;
  text-align: left;
}

.menu-item.active,
.menu-item:hover {
  border-color: var(--app-border);
  color: var(--app-text);
  background: var(--app-surface-soft);
}

.icon-container {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 1.9rem;
  height: 1.9rem;
  border-radius: 8px;
  color: var(--orbit-cyan);
}

.menu-label {
  font-size: 0.84rem;
  font-weight: 700;
}

.mobile-profile { display: flex; align-items: center; width: 100%; gap: .65rem; padding: .65rem; border: 1px solid var(--app-border); border-radius: 8px; background: var(--app-surface-soft); color: var(--app-text); text-align: left; cursor: pointer; }
.mobile-profile.active { border-color: var(--orbit-purple); }
.mobile-profile-details { display: grid; min-width: 0; flex: 1; gap: .1rem; }
.mobile-profile strong, .mobile-profile small { overflow-wrap: anywhere; }
.mobile-profile small { color: var(--app-text-muted); font-size: .72rem; }
.mobile-profile > i { color: var(--app-text-muted); font-size: .75rem; }

.actions {
  display: flex;
  flex: 0 0 auto;
  gap: 0.5rem;
  padding-top: 0.75rem;
  border-top: 1px solid var(--app-border);
}

.actions .btn {
  flex: 1;
}
</style>
