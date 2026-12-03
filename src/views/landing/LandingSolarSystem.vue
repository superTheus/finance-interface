<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import OrbiAvatar from '@/components/orbitus/OrbiAvatar.vue'
import { prefersReducedMotion } from '@/services/orbitus/motion'
import LandingIcon from './LandingIcon.vue'
import { PLANETS, type Planet } from './landingContent'

// Raio de cada anel em % da caixa do sistema e velocidade angular (rad/ms).
const RADII = [22, 35, 48]
const SPEED = [0.00022, -0.00014, 0.0001]

const perRing = [0, 0, 0]
PLANETS.forEach((p) => perRing[p.ring]++)
const seen = [0, 0, 0]
const startAngle = PLANETS.map(
  (p) => (seen[p.ring]++ / perRing[p.ring]) * Math.PI * 2 + p.ring * 0.7,
)

const planetEls: HTMLButtonElement[] = []
const current = ref<Planet>(PLANETS[0])
const swapping = ref(false)
const core = ref<InstanceType<typeof OrbiAvatar> | null>(null)

const reduce = prefersReducedMotion()
let paused = false
const setPlanetEl = (el: HTMLButtonElement | null, i: number) => {
  if (el) planetEls[i] = el
}
const pause = () => (paused = true)
const resume = () => (paused = false)
let angle = 0
let last = performance.now()
let raf = 0

function place() {
  PLANETS.forEach((p, i) => {
    const el = planetEls[i]
    if (!el) return
    const a = startAngle[i] + angle * (SPEED[p.ring] / SPEED[0])
    el.style.left = `${50 + RADII[p.ring] * Math.cos(a)}%`
    el.style.top = `${50 + RADII[p.ring] * Math.sin(a)}%`
  })
}

function spin(now: number) {
  const dt = now - last
  last = now
  if (!paused && !reduce) angle += dt * SPEED[0]
  place()
  raf = requestAnimationFrame(spin)
}

function select(p: Planet) {
  if (p.key === current.value.key) return
  swapping.value = true
  window.setTimeout(async () => {
    current.value = p
    await nextTick()
    swapping.value = false
  }, 160)
  core.value?.setMood('wow')
  core.value?.wave()
  window.setTimeout(() => core.value?.setMood('happy'), 900)
}

onMounted(() => {
  place()
  raf = requestAnimationFrame(spin)
})
onBeforeUnmount(() => cancelAnimationFrame(raf))
</script>

<template>
  <div class="solar">
    <div
      class="system"
      data-reveal="zoom"
      @pointerenter="pause"
      @pointerleave="resume"
    >
      <div class="ring r1"></div>
      <div class="ring r2"></div>
      <div class="ring r3"></div>
      <div class="core">
        <OrbiAvatar
          ref="core"
          size="100%"
          :orbit="false"
          :tips="['Clique num planeta para ver detalhes!', 'Cada planeta é um módulo do app.']"
        />
      </div>
      <button
        v-for="(p, i) in PLANETS"
        :key="p.key"
        :ref="(el) => setPlanetEl(el as HTMLButtonElement, i)"
        type="button"
        class="pl"
        :class="{ 'is-active': p.key === current.key }"
        :style="{ '--c': p.color }"
        :aria-label="p.title"
        :aria-pressed="p.key === current.key"
        @click="select(p)"
        @focus="pause"
        @blur="resume"
      >
        <LandingIcon :name="p.icon" />
        <span>{{ p.name }}</span>
      </button>
    </div>

    <div class="detail" data-reveal aria-live="polite" :style="{ '--dc': current.color }">
      <div class="detail-body" :class="{ swap: swapping }">
        <span class="orb-icon" :style="{ '--accent': current.color }"><LandingIcon :name="current.icon" /></span>
        <h3>{{ current.title }}</h3>
        <p>{{ current.text }}</p>
        <ul>
          <li v-for="b in current.bullets" :key="b">{{ b }}</li>
        </ul>
      </div>
      <p class="hint">Dica: use Tab para navegar pelos planetas.</p>
    </div>
  </div>
</template>
