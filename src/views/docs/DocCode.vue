<script setup lang="ts">
import { ref } from 'vue';

const props = withDefaults(defineProps<{ code: string; lang?: string; title?: string }>(), { lang: 'bash', title: '' });
const copied = ref(false);

async function copy(): Promise<void> {
  try {
    await navigator.clipboard.writeText(props.code);
    copied.value = true;
    setTimeout(() => { copied.value = false; }, 1800);
  } catch {
    copied.value = false;
  }
}
</script>

<template>
  <figure class="doc-code">
    <figcaption>
      <span>{{ title || lang }}</span>
      <button type="button" class="doc-code__copy" :aria-label="`Copiar ${title || 'código'}`" @click="copy">
        <i :class="copied ? 'pi pi-check' : 'pi pi-copy'" aria-hidden="true"></i>
        {{ copied ? 'Copiado' : 'Copiar' }}
      </button>
    </figcaption>
    <pre><code>{{ code }}</code></pre>
  </figure>
</template>

<style scoped lang="scss">
.doc-code { min-width: 0; max-width: 100%; margin: .9rem 0; border: 1px solid var(--app-border); border-radius: var(--app-radius); overflow: hidden; background: #0b1020; }
figcaption {
  display: flex; align-items: center; justify-content: space-between; gap: .5rem;
  padding: .4rem .75rem; color: #aeb6d3; font-size: .72rem; letter-spacing: .04em; text-transform: uppercase;
  background: rgba(255, 255, 255, .04); border-bottom: 1px solid rgba(255, 255, 255, .08);
}
.doc-code__copy {
  display: inline-flex; align-items: center; gap: .35rem; padding: .2rem .5rem; border: 0; border-radius: 6px;
  color: #d7dcf2; font: inherit; text-transform: none; letter-spacing: 0; background: transparent; cursor: pointer;
  &:hover { background: rgba(255, 255, 255, .08); }
  &:focus-visible { outline: 2px solid var(--orbit-cyan); }
}
pre { margin: 0; padding: .85rem 1rem; overflow-x: auto; color: #e8ebfa; font-size: .8rem; line-height: 1.55; }
code { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; white-space: pre; }
</style>
