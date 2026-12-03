<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import StarSky from '@/components/orbitus/StarSky.vue'
import { formatBRL, prefersReducedMotion } from '@/services/orbitus/motion'

const GOALS = [
  { label: '✈️ Viagem', name: 'Viagem dos sonhos', value: 7000 },
  { label: '🛟 Reserva', name: 'Reserva de emergência', value: 10000 },
  { label: '💻 Notebook', name: 'Novo notebook', value: 4000 },
  { label: '🚗 Carro', name: 'Entrada do carro', value: 25000 },
]
const ROUTE = 'M80 262 C 190 262, 210 150, 330 160 S 460 100, 500 104'

const goalName = ref(GOALS[0].name)
const goal = ref(7000)
const monthly = ref(600)
const saved = ref(3200)

const rest = computed(() => Math.max(0, goal.value - Math.min(saved.value, goal.value)))
const months = computed(() => Math.ceil(rest.value / monthly.value))
const progress = computed(() => Math.min(saved.value, goal.value) / goal.value)
const arrival = computed(() => {
  const d = new Date()
  d.setMonth(d.getMonth() + months.value)
  return d.toLocaleDateString('pt-BR', { month: 'short', year: 'numeric' }).replace('.', '')
})
const fill = (v: number, min: number, max: number) => ({ '--fill': `${((v - min) / (max - min)) * 100}%` })

function pick(g: (typeof GOALS)[number]) {
  goalName.value = g.name
  goal.value = g.value
}

const routePath = ref<SVGPathElement | null>(null)
const routeDone = ref<SVGPathElement | null>(null)
const rocket = ref<SVGGElement | null>(null)
const reduce = prefersReducedMotion()
let shown = 0
let raf = 0

function animate() {
  const path = routePath.value
  if (path && routeDone.value && rocket.value) {
    const L = path.getTotalLength()
    shown += (progress.value - shown) * (reduce ? 1 : 0.08)
    const p = Math.max(0.0001, Math.min(1, shown))
    const pt = path.getPointAtLength(L * p)
    const pt2 = path.getPointAtLength(Math.min(L, L * p + 1))
    const ang = (Math.atan2(pt2.y - pt.y, pt2.x - pt.x) * 180) / Math.PI
    rocket.value.setAttribute('transform', `translate(${pt.x.toFixed(1)} ${pt.y.toFixed(1)}) rotate(${ang.toFixed(1)})`)
    routeDone.value.style.strokeDasharray = `${L}`
    routeDone.value.style.strokeDashoffset = `${L * (1 - p)}`
  }
  raf = requestAnimationFrame(animate)
}

onMounted(() => (raf = requestAnimationFrame(animate)))
onBeforeUnmount(() => cancelAnimationFrame(raf))
</script>

<template>
  <div class="sim">
    <div class="sim-form" data-reveal>
      <div>
        <div class="field"><label>Meta</label></div>
        <div class="goals" role="group" aria-label="Metas sugeridas">
          <button
            v-for="g in GOALS"
            :key="g.name"
            type="button"
            class="goal"
            :aria-pressed="goalName === g.name"
            @click="pick(g)"
          >
            {{ g.label }}
          </button>
        </div>
      </div>
      <div class="field">
        <label for="lp-goal">Valor da meta <output>{{ formatBRL(goal) }}</output></label>
        <input id="lp-goal" v-model.number="goal" type="range" min="1000" max="50000" step="500" :style="fill(goal, 1000, 50000)" />
      </div>
      <div class="field">
        <label for="lp-month">Guardar por mês <output>{{ formatBRL(monthly) }}</output></label>
        <input id="lp-month" v-model.number="monthly" type="range" min="100" max="5000" step="50" :style="fill(monthly, 100, 5000)" />
      </div>
      <div class="field">
        <label for="lp-saved">Já guardado <output>{{ formatBRL(saved) }}</output></label>
        <input id="lp-saved" v-model.number="saved" type="range" min="0" max="20000" step="100" :style="fill(saved, 0, 20000)" />
      </div>
    </div>

    <div class="sim-space" data-reveal="zoom">
      <StarSky :density="4200" :parallax="12" :shooting="false" />
      <svg class="route" viewBox="0 0 600 360" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
        <path ref="routePath" :d="ROUTE" />
        <path ref="routeDone" class="done" :d="ROUTE" />
        <circle cx="80" cy="262" r="24" fill="#00d4c8" opacity=".9" />
        <circle cx="80" cy="262" r="24" fill="none" stroke="#00d4c8" stroke-opacity=".35" stroke-width="10" />
        <circle cx="510" cy="104" r="34" fill="#6c5ce7" />
        <ellipse cx="510" cy="104" rx="54" ry="12" fill="none" stroke="#ffb020" stroke-width="4" transform="rotate(-18 510 104)" />
        <g ref="rocket">
          <g transform="scale(1.6) rotate(90) translate(-16 -11)">
            <path d="M16 0 C 26 6 30 14 30 22 L 2 22 C 2 14 6 6 16 0Z" fill="#f4f5fc" />
            <circle cx="16" cy="12" r="4" fill="#00d4c8" />
            <path d="M6 22 L 26 22 L 22 28 L 10 28Z" fill="#6c5ce7" />
            <path d="M11 28 L 21 28 L 16 40Z" fill="#ffb020" />
          </g>
        </g>
      </svg>
      <p class="sim-note">
        <strong>{{ goalName }}</strong>: faltam {{ formatBRL(rest) }}. Guardando {{ formatBRL(monthly) }}
        por mês, o foguete pousa em {{ months }} {{ months === 1 ? 'mês' : 'meses' }}.
      </p>
      <div class="sim-result" aria-live="polite">
        <div><small>Tempo até a meta</small><strong>{{ months === 0 ? 'Chegou! 🎉' : `${months} ${months === 1 ? 'mês' : 'meses'}` }}</strong></div>
        <div><small>Previsão de chegada</small><strong>{{ months === 0 ? 'Hoje' : arrival }}</strong></div>
        <div><small>Progresso</small><strong class="up">{{ Math.round(progress * 100) }}%</strong></div>
      </div>
    </div>
  </div>
</template>
