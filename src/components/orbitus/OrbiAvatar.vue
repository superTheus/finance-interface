<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useId } from 'vue'
import { clamp, lerp, prefersReducedMotion } from '@/services/orbitus/motion'

type Mood = 'happy' | 'wow' | 'focus'

const props = withDefaults(
  defineProps<{
    /** Largura em px ou em qualquer unidade CSS; a altura segue a proporção 260 × 280. */
    size?: number | string
    /** Anel de órbita com uma lua passando por trás e pela frente. */
    orbit?: boolean
    /** Olhos seguem o ponteiro. */
    track?: boolean
    /** Clique ou Enter: piscadinha, aceno e a próxima dica. */
    interactive?: boolean
    mood?: Mood
    /** Dicas curtas (até ~60 caracteres), faladas em sequência a cada clique. */
    tips?: string[]
  }>(),
  { size: 260, orbit: true, track: true, interactive: true, mood: 'happy', tips: () => [] },
)

const uid = useId()
const id = (name: string) => `${uid}-${name}`
const paint = (name: string) => `url(#${id(name)})`

const width = computed(() => (typeof props.size === 'number' ? `${props.size}px` : props.size))
const currentMood = ref<Mood>(props.mood)
const blinking = ref(false)
const winking = ref(false)
const waving = ref(false)
const bubbleText = ref('')
const bubbleOn = ref(false)
const moonFront = ref(false)

const root = ref<HTMLElement | null>(null)
const svg = ref<SVGSVGElement | null>(null)
const face = ref<SVGGElement | null>(null)
const moonBack = ref<SVGCircleElement | null>(null)
const moonFrontEl = ref<SVGCircleElement | null>(null)

const reduce = prefersReducedMotion()
const look = { tx: 0, ty: 0, x: 0, y: 0 }
let angle = Math.PI * 1.1
let raf = 0
let blinkTimer = 0
let bubbleTimer = 0
let tipIndex = 0
let alive = true

function onPointerMove(e: PointerEvent) {
  if (!props.track || !svg.value) return
  const r = svg.value.getBoundingClientRect()
  const dx = e.clientX - (r.left + r.width * 0.5)
  const dy = e.clientY - (r.top + r.height * 0.38)
  const d = Math.hypot(dx, dy) || 1
  const k = clamp(d / 260, 0, 1)
  look.tx = (dx / d) * 8 * k
  look.ty = (dy / d) * 6 * k
}

function frame() {
  if (!alive) return
  look.x = lerp(look.x, look.tx, 0.12)
  look.y = lerp(look.y, look.ty, 0.12)
  face.value?.setAttribute('transform', `translate(${look.x.toFixed(2)} ${look.y.toFixed(2)})`)
  if (props.orbit) {
    if (!reduce) angle += 0.012
    const mx = (130 + 120 * Math.cos(angle)).toFixed(2)
    const my = (128 + 34 * Math.sin(angle)).toFixed(2)
    for (const m of [moonBack.value, moonFrontEl.value]) {
      m?.setAttribute('cx', mx)
      m?.setAttribute('cy', my)
    }
    const front = Math.sin(angle) > 0
    if (front !== moonFront.value) moonFront.value = front
  }
  raf = requestAnimationFrame(frame)
}

function blink() {
  if (!alive) return
  blinking.value = true
  window.setTimeout(() => (blinking.value = false), 140)
  blinkTimer = window.setTimeout(blink, 2600 + Math.random() * 3200)
}

function wink() {
  winking.value = true
  window.setTimeout(() => (winking.value = false), 900)
}

function wave() {
  waving.value = false
  requestAnimationFrame(() => (waving.value = true))
}

function say(text: string, ms = 3600) {
  bubbleText.value = text
  bubbleOn.value = true
  clearTimeout(bubbleTimer)
  bubbleTimer = window.setTimeout(() => (bubbleOn.value = false), ms)
}

function setMood(m: Mood) {
  currentMood.value = m
}

function onActivate() {
  if (!props.interactive) return
  wink()
  wave()
  if (props.tips.length) {
    say(props.tips[tipIndex % props.tips.length])
    tipIndex++
  }
}

onMounted(() => {
  window.addEventListener('pointermove', onPointerMove, { passive: true })
  raf = requestAnimationFrame(frame)
  if (!reduce) blinkTimer = window.setTimeout(blink, 1800)
})

onBeforeUnmount(() => {
  alive = false
  cancelAnimationFrame(raf)
  clearTimeout(blinkTimer)
  clearTimeout(bubbleTimer)
  window.removeEventListener('pointermove', onPointerMove)
})

defineExpose({ say, wave, wink, setMood })
</script>

<template>
  <div
    ref="root"
    class="orbi"
    :class="{
      'orbi--interactive': interactive,
      'is-blinking': blinking,
      'is-winking': winking,
      'is-waving': waving,
    }"
    :style="{ width }"
    :data-mood="currentMood"
    :role="interactive ? 'button' : undefined"
    :tabindex="interactive ? 0 : undefined"
    :aria-label="interactive ? 'Orbi: clique para uma dica' : undefined"
    @click="onActivate"
    @keydown.enter.prevent="onActivate"
    @keydown.space.prevent="onActivate"
    @animationend="waving = false"
  >
    <svg
      ref="svg"
      class="orbi-svg"
      viewBox="0 0 260 280"
      :role="interactive ? undefined : 'img'"
      :aria-label="interactive ? undefined : 'Orbi, o astronauta do Orbitus'"
      :aria-hidden="interactive ? 'true' : undefined"
    >
      <defs>
        <radialGradient :id="id('visor')" cx="38%" cy="30%" r="80%">
          <stop offset="0" stop-color="#2a3150" />
          <stop offset=".55" stop-color="#121830" />
          <stop offset="1" stop-color="#060a18" />
        </radialGradient>
        <linearGradient :id="id('suit')" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="#ffffff" />
          <stop offset="1" stop-color="#dfe2f3" />
        </linearGradient>
        <linearGradient :id="id('cape')" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#7c67ff" />
          <stop offset="1" stop-color="#4a3bc4" />
        </linearGradient>
        <filter :id="id('glow')" x="-60%" y="-60%" width="220%" height="220%">
          <feGaussianBlur stdDeviation="3" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      <g v-if="orbit" transform="rotate(-16 130 128)">
        <path d="M10 128 A120 34 0 0 1 250 128" fill="none" stroke="#6c5ce7" stroke-width="3" stroke-linecap="round" opacity=".55" />
        <circle ref="moonBack" class="orbi-moon" r="9" :visibility="moonFront ? 'hidden' : 'visible'" />
      </g>

      <g class="orbi-figure">
        <path d="M94 176 Q66 232 82 258 L130 240 L178 258 Q194 232 166 176 Z" :fill="paint('cape')" />
        <rect x="104" y="222" width="22" height="32" rx="10" :fill="paint('suit')" stroke="#c9cde3" stroke-width="2" />
        <rect x="134" y="222" width="22" height="32" rx="10" :fill="paint('suit')" stroke="#c9cde3" stroke-width="2" />
        <rect x="104" y="236" width="22" height="5" fill="#6c5ce7" />
        <rect x="134" y="236" width="22" height="5" fill="#6c5ce7" />
        <rect x="99" y="248" width="31" height="15" rx="7.5" fill="#d7dbef" />
        <rect x="130" y="248" width="31" height="15" rx="7.5" fill="#d7dbef" />

        <line x1="90" y1="184" x2="76" y2="220" stroke="#c9cde3" stroke-width="24" stroke-linecap="round" />
        <line x1="90" y1="184" x2="76" y2="220" stroke="#f4f5fc" stroke-width="20" stroke-linecap="round" />
        <circle cx="75" cy="224" r="11" fill="#f4f5fc" stroke="#c9cde3" stroke-width="2" />
        <circle cx="75" cy="224" r="11" fill="none" stroke="#6c5ce7" stroke-width="3" stroke-dasharray="14 60" transform="rotate(-120 75 224)" />

        <rect x="92" y="166" width="76" height="66" rx="26" :fill="paint('suit')" stroke="#c9cde3" stroke-width="2" />
        <rect x="93" y="212" width="74" height="8" fill="#6c5ce7" />
        <circle cx="130" cy="190" r="13" fill="#6c5ce7" />
        <circle cx="130" cy="190" r="5" fill="#ffffff" />
        <ellipse cx="130" cy="190" rx="10.5" ry="3.2" fill="none" stroke="#ffffff" stroke-width="2" transform="rotate(-24 130 190)" />

        <g class="orbi-arm">
          <line x1="170" y1="184" x2="196" y2="140" stroke="#c9cde3" stroke-width="24" stroke-linecap="round" />
          <line x1="170" y1="184" x2="196" y2="140" stroke="#f4f5fc" stroke-width="20" stroke-linecap="round" />
          <circle cx="199" cy="134" r="12" fill="#f4f5fc" stroke="#c9cde3" stroke-width="2" />
          <rect x="196" y="112" width="7" height="16" rx="3.5" fill="#f4f5fc" stroke="#c9cde3" stroke-width="2" />
          <path d="M187 146 L208 150" stroke="#6c5ce7" stroke-width="4" stroke-linecap="round" />
        </g>

        <ellipse cx="130" cy="167" rx="34" ry="8" fill="#c9cde3" />
        <line x1="130" y1="44" x2="130" y2="26" stroke="#c9cde3" stroke-width="4" stroke-linecap="round" />
        <path class="orbi-spark" d="M130 6 L133.5 15.5 L143 19 L133.5 22.5 L130 32 L126.5 22.5 L117 19 L126.5 15.5 Z" fill="#ffb020" :filter="paint('glow')" />
        <rect x="55" y="86" width="18" height="42" rx="9" fill="#6c5ce7" />
        <rect x="187" y="86" width="18" height="42" rx="9" fill="#6c5ce7" />
        <circle cx="130" cy="106" r="64" :fill="paint('suit')" stroke="#c9cde3" stroke-width="3" />
        <path d="M72 128 A64 64 0 0 0 188 128" fill="none" stroke="#dfe2f3" stroke-width="6" opacity=".9" />

        <ellipse cx="130" cy="108" rx="49" ry="41" :fill="paint('visor')" stroke="#2d3550" stroke-width="3" />
        <g ref="face">
          <ellipse cx="104" cy="124" rx="7" ry="4" fill="#ff5470" opacity=".45" />
          <ellipse cx="156" cy="124" rx="7" ry="4" fill="#ff5470" opacity=".45" />
          <g class="orbi-eye" :filter="paint('glow')">
            <ellipse cx="113" cy="104" rx="8" ry="11" fill="#00d4c8" />
            <circle cx="116" cy="99" r="3" fill="#ffffff" />
          </g>
          <g class="orbi-eye orbi-eye--r" :filter="paint('glow')">
            <ellipse cx="147" cy="104" rx="8" ry="11" fill="#00d4c8" />
            <circle cx="150" cy="99" r="3" fill="#ffffff" />
          </g>
          <path class="orbi-wink" d="M139 106 Q147 97 155 106" fill="none" stroke="#00d4c8" stroke-width="4" stroke-linecap="round" :filter="paint('glow')" />
          <path v-if="currentMood === 'happy'" d="M119 124 Q130 135 141 124" fill="none" stroke="#00d4c8" stroke-width="4" stroke-linecap="round" />
          <ellipse v-else-if="currentMood === 'wow'" cx="130" cy="127" rx="5" ry="6" fill="#00d4c8" />
          <path v-else d="M121 126 L139 126" fill="none" stroke="#00d4c8" stroke-width="4" stroke-linecap="round" />
        </g>
        <path d="M98 82 Q108 70 124 70" fill="none" stroke="#ffffff" stroke-width="5" stroke-linecap="round" opacity=".35" />
        <circle cx="94" cy="92" r="3" fill="#ffffff" opacity=".35" />
      </g>

      <g v-if="orbit" transform="rotate(-16 130 128)">
        <path d="M10 128 A120 34 0 0 0 250 128" fill="none" stroke="#6c5ce7" stroke-width="3" stroke-linecap="round" />
        <circle ref="moonFrontEl" class="orbi-moon" r="9" :visibility="moonFront ? 'visible' : 'hidden'" />
      </g>
    </svg>

    <div class="orbi-bubble" :class="{ 'is-on': bubbleOn }" role="status">{{ bubbleText }}</div>
  </div>
</template>

<style scoped lang="scss">
.orbi {
  position: relative;
  display: inline-block;
  aspect-ratio: 260 / 280;
  outline: none;
}

.orbi-svg {
  display: block;
  width: 100%;
  height: 100%;
  overflow: visible;
}

.orbi--interactive {
  cursor: pointer;

  &:focus-visible {
    outline: 2px solid #00d4c8;
    outline-offset: 6px;
    border-radius: 24px;
  }
}

.orbi-figure {
  animation: orbi-bob 4.2s ease-in-out infinite;
}

.orbi-moon {
  fill: #00d4c8;
  filter: drop-shadow(0 0 6px rgba(0, 212, 200, 0.8));
}

.orbi-spark {
  transform-box: fill-box;
  transform-origin: center;
  animation: orbi-spark 2.4s ease-in-out infinite;
}

.orbi-eye {
  transform-box: fill-box;
  transform-origin: center;
  transition: transform 90ms ease;
}

.is-blinking .orbi-eye {
  transform: scaleY(0.12);
}

.orbi-wink {
  opacity: 0;
}

.is-winking .orbi-eye--r {
  opacity: 0;
}

.is-winking .orbi-wink {
  opacity: 1;
}

.orbi-arm {
  transform-box: view-box;
  transform-origin: 170px 184px;
}

.is-waving .orbi-arm {
  animation: orbi-wave 900ms ease-in-out;
}

.orbi--interactive:hover .orbi-arm {
  animation: orbi-wave 1.2s ease-in-out infinite;
}

.orbi-bubble {
  position: absolute;
  left: 58%;
  bottom: 86%;
  width: max-content;
  max-width: 230px;
  padding: 12px 16px;
  border-radius: 14px 14px 14px 4px;
  background: #232a3e;
  border: 1px solid rgba(0, 212, 200, 0.36);
  color: #f7f7fb;
  font: 500 13px/1.45 Montserrat, system-ui, sans-serif;
  box-shadow: 0 22px 55px rgba(0, 0, 0, 0.32);
  opacity: 0;
  transform: translateY(8px) scale(0.92);
  transform-origin: bottom left;
  transition:
    opacity 320ms ease,
    transform 320ms cubic-bezier(0.3, 1.5, 0.6, 1);
  pointer-events: none;
  z-index: 2;

  &.is-on {
    opacity: 1;
    transform: none;
  }

  @media (max-width: 640px) {
    left: auto;
    right: -8px;
    max-width: 170px;
  }
}

@keyframes orbi-bob {
  0%,
  100% {
    transform: translateY(0);
  }
  50% {
    transform: translateY(-7px);
  }
}

@keyframes orbi-spark {
  0%,
  100% {
    transform: scale(1) rotate(0);
  }
  50% {
    transform: scale(1.25) rotate(45deg);
  }
}

@keyframes orbi-wave {
  0%,
  100% {
    transform: rotate(0);
  }
  20% {
    transform: rotate(-14deg);
  }
  45% {
    transform: rotate(10deg);
  }
  70% {
    transform: rotate(-10deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .orbi-figure,
  .orbi-spark,
  .orbi-arm {
    animation: none !important;
  }
}
</style>
