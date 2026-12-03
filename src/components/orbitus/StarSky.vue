<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { starfield, type StarfieldController } from '@/services/orbitus/starfield'

const props = withDefaults(
  defineProps<{ density?: number; parallax?: number; shooting?: boolean }>(),
  { density: 5200, parallax: 28, shooting: true },
)

const canvas = ref<HTMLCanvasElement | null>(null)
let sky: StarfieldController | null = null

onMounted(() => {
  if (canvas.value) sky = starfield(canvas.value, { ...props })
})
onBeforeUnmount(() => sky?.destroy())

/** Dispara estrelas cadentes (use em conquistas e confirmações). */
defineExpose({ burst: (count?: number) => sky?.burst(count) })
</script>

<template>
  <div class="star-sky" aria-hidden="true"><canvas ref="canvas"></canvas></div>
</template>

<style scoped>
.star-sky {
  position: absolute;
  inset: 0;
  overflow: hidden;
  pointer-events: none;
}

.star-sky canvas {
  display: block;
}
</style>
