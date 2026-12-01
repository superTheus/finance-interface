<script setup lang="ts">
withDefaults(defineProps<{ type?: 'info' | 'tip' | 'warn' | 'danger'; title?: string }>(), { type: 'info', title: '' });
const icons = { info: 'pi-info-circle', tip: 'pi-lightbulb', warn: 'pi-exclamation-triangle', danger: 'pi-shield' };
</script>

<template>
  <aside :class="['doc-callout', `doc-callout--${type}`]">
    <i :class="['pi', icons[type]]" aria-hidden="true"></i>
    <div>
      <strong v-if="title">{{ title }}</strong>
      <slot />
    </div>
  </aside>
</template>

<style scoped lang="scss">
.doc-callout {
  --tone: var(--orbit-purple);
  display: grid; grid-template-columns: auto minmax(0, 1fr); gap: .7rem; margin: .9rem 0; padding: .8rem 1rem;
  border: 1px solid color-mix(in srgb, var(--tone) 35%, transparent); border-left: 4px solid var(--tone);
  border-radius: var(--app-radius); background: color-mix(in srgb, var(--tone) 8%, transparent);
  font-size: .88rem; line-height: 1.55;
  > i { margin-top: .15rem; color: var(--tone); }
  strong { display: block; margin-bottom: .15rem; color: var(--app-text); }
  :deep(p) { margin: 0; }
}
.doc-callout--tip { --tone: var(--orbit-cyan); }
.doc-callout--warn { --tone: var(--orbit-amber); }
.doc-callout--danger { --tone: var(--orbit-pink); }
</style>
