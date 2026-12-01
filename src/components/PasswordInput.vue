<script setup lang="ts">
import { ref } from 'vue';

defineOptions({ inheritAttrs: false });

const model = defineModel<string>({ default: '' });

withDefaults(defineProps<{
  fieldClass?: string;
  toggleLabel?: string;
}>(), {
  fieldClass: '',
  toggleLabel: 'senha',
});

const visible = ref(false);
</script>

<template>
  <div class="password-field" :class="fieldClass">
    <InputText v-bind="$attrs" v-model="model" :type="visible ? 'text' : 'password'" class="password-field__input" />
    <button type="button" class="password-field__toggle"
      :aria-label="`${visible ? 'Ocultar' : 'Mostrar'} ${toggleLabel}`"
      :aria-pressed="visible" @click="visible = !visible">
      <i :class="visible ? 'pi pi-eye-slash' : 'pi pi-eye'" aria-hidden="true"></i>
    </button>
  </div>
</template>

<style scoped>
.password-field {
  position: relative;
  width: 100%;
}
.password-field__input {
  width: 100%;
  padding-right: 2.75rem;
}
.password-field__toggle {
  display: grid;
  place-items: center;
  position: absolute;
  top: 0;
  right: 0;
  width: 2.75rem;
  height: 100%;
  border: 0;
  color: var(--p-text-muted-color);
  background: transparent;
  cursor: pointer;
  transition: color 0.2s ease;
}
.password-field__toggle:hover {
  color: var(--p-text-color);
}
.password-field__toggle:focus-visible {
  outline: 2px solid var(--p-primary-color);
  outline-offset: -4px;
  border-radius: var(--p-border-radius-md, 6px);
}
</style>
