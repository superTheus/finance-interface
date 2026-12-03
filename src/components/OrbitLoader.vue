<script setup lang="ts">
import { useId } from 'vue';

withDefaults(defineProps<{
  label?: string;
  compact?: boolean;
}>(), {
  label: 'Traçando sua rota financeira...',
  compact: false,
});

// IDs únicos por instância: pode haver mais de um loader na mesma tela.
const uid = useId();
const id = (name: string) => `${uid}-${name}`;
const paint = (name: string) => `url(#${id(name)})`;

// Crateras distribuídas ao redor do planeta inteiro (ângulo, distância do centro, raio),
// para que sempre haja relevo passando sob os pés do astronauta enquanto ele gira.
const craters = [
  [0, 96, 7], [24, 82, 4], [47, 99, 5], [70, 76, 9], [96, 97, 3.5],
  [118, 86, 6], [142, 100, 4.5], [165, 72, 8], [190, 95, 6], [214, 84, 3.5],
  [236, 98, 7.5], [262, 74, 5], [286, 96, 4], [310, 85, 8], [336, 100, 3.5],
] as const;

const rocks = [12, 58, 103, 151, 197, 244, 291, 327] as const;

const stars = [
  { x: 28, y: 30, r: 1.1, d: 0 },
  { x: 62, y: 14, r: 0.8, d: 0.9 },
  { x: 92, y: 44, r: 0.7, d: 1.6 },
  { x: 174, y: 18, r: 1, d: 0.4 },
  { x: 214, y: 52, r: 0.8, d: 1.2 },
  { x: 226, y: 24, r: 0.6, d: 2 },
  { x: 18, y: 78, r: 0.7, d: 1.4 },
] as const;
</script>

<template>
  <div :class="['orbit-loader', { 'orbit-loader_compact': compact }]" role="status" aria-live="polite">
    <svg class="orbit-loader__scene" viewBox="0 0 240 170" aria-hidden="true" focusable="false">
      <defs>
        <radialGradient :id="id('planet')" cx="38%" cy="22%" r="80%">
          <stop offset="0" stop-color="#8f7dff" />
          <stop offset="0.45" stop-color="#5a46d6" />
          <stop offset="1" stop-color="#21185f" />
        </radialGradient>
        <radialGradient :id="id('atmo')" r="50%">
          <stop offset="0.86" stop-color="#7c67ff" stop-opacity="0.5" />
          <stop offset="1" stop-color="#7c67ff" stop-opacity="0" />
        </radialGradient>
        <radialGradient :id="id('shade')" cx="30%" cy="15%" r="85%">
          <stop offset="0.55" stop-color="#0b1020" stop-opacity="0" />
          <stop offset="1" stop-color="#0b1020" stop-opacity="0.55" />
        </radialGradient>
        <radialGradient :id="id('helmet')" cx="35%" cy="28%" r="75%">
          <stop offset="0" stop-color="#ffffff" />
          <stop offset="0.6" stop-color="#eeebff" />
          <stop offset="1" stop-color="#bdb3ee" />
        </radialGradient>
        <linearGradient :id="id('visor')" x1="0" y1="0" x2="0.4" y2="1">
          <stop offset="0" stop-color="#2a2366" />
          <stop offset="0.55" stop-color="#0c0b24" />
          <stop offset="1" stop-color="#05060f" />
        </linearGradient>
        <linearGradient :id="id('cape')" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="#8a76ff" />
          <stop offset="1" stop-color="#4b37c4" />
        </linearGradient>
        <clipPath :id="id('clip')">
          <circle r="110" />
        </clipPath>
      </defs>

      <!-- estrelas -->
      <g class="orbit-loader__stars">
        <circle v-for="(s, i) in stars" :key="i" class="orbit-loader__star" :cx="s.x" :cy="s.y" :r="s.r"
          :style="{ animationDelay: `-${s.d}s` }" />
        <path class="orbit-loader__sparkle" d="M196 34 l1.6 4.4 4.4 1.6 -4.4 1.6 -1.6 4.4 -1.6 -4.4 -4.4 -1.6 4.4 -1.6z" />
        <path class="orbit-loader__sparkle orbit-loader__sparkle_late" d="M46 52 l1.1 3 3 1.1 -3 1.1 -1.1 3 -1.1 -3 -3 -1.1 3 -1.1z" />
      </g>

      <!-- planeta -->
      <g transform="translate(120 228)">
        <circle r="124" :fill="paint('atmo')" />
        <circle r="110" :fill="paint('planet')" />
        <g class="orbit-loader__spin">
          <g :clip-path="paint('clip')">
            <g v-for="([a, d, r], i) in craters" :key="i" :transform="`rotate(${a}) translate(0 ${-d})`">
              <circle :r="r" class="orbit-loader__crater" />
              <circle :r="r * 0.72" :cy="r * 0.2" class="orbit-loader__crater-floor" />
            </g>
          </g>
          <g v-for="a in rocks" :key="a" :transform="`rotate(${a}) translate(0 -109)`">
            <ellipse rx="3.2" ry="2.2" class="orbit-loader__rock" />
          </g>
        </g>
        <circle r="110" :fill="paint('shade')" />
        <circle r="109.4" class="orbit-loader__rim" />
      </g>

      <!-- poeira e rastros de velocidade -->
      <g transform="translate(110 117)">
        <circle r="3" class="orbit-loader__puff" />
        <circle r="2.4" class="orbit-loader__puff orbit-loader__puff_late" />
      </g>
      <g class="orbit-loader__speed">
        <line x1="70" y1="74" x2="86" y2="74" />
        <line x1="62" y1="88" x2="82" y2="88" style="animation-delay: -0.35s" />
        <line x1="74" y1="101" x2="88" y2="101" style="animation-delay: -0.6s" />
      </g>

      <!-- astronauta (pés na origem, olhando para a direita) -->
      <g transform="translate(120 118)">
        <g class="orbit-loader__runner">
          <!-- anel orbital em volta do capacete -->
          <g transform="translate(3 -60)">
            <g class="orbit-loader__halo">
              <circle r="25" class="orbit-loader__halo-ring" />
              <circle cx="-16" cy="-19" r="3.8" class="orbit-loader__halo-moon" />
            </g>
          </g>

          <!-- capa -->
          <g transform="translate(-6 -40)">
            <path class="orbit-loader__cape" :fill="paint('cape')"
              d="M0 -1 C-8 0 -18 6 -27 17 C-22 18 -17 15 -13 19 C-10 13 -6 10 2 8 Z" />
          </g>

          <!-- braço de trás -->
          <g transform="translate(-2 -37)">
            <g class="orbit-loader__arm orbit-loader__arm_back">
              <rect x="-3.2" y="-2" width="6.4" height="10" rx="3.2" class="orbit-loader__suit orbit-loader__suit_back" />
              <g transform="translate(0 7) rotate(-75)">
                <rect x="-3" y="-1" width="6" height="8" rx="3" class="orbit-loader__suit orbit-loader__suit_back" />
                <circle cy="8.5" r="3.6" class="orbit-loader__suit orbit-loader__suit_back" />
              </g>
            </g>
          </g>

          <!-- perna de trás -->
          <g transform="translate(-1 -22)">
            <g class="orbit-loader__leg orbit-loader__leg_back">
              <rect x="-4.5" y="-2" width="9" height="13" rx="4.5" class="orbit-loader__suit orbit-loader__suit_back" />
              <g transform="translate(0 10)">
                <g class="orbit-loader__shin orbit-loader__shin_back">
                  <rect x="-4" y="-1" width="8" height="11" rx="4" class="orbit-loader__suit orbit-loader__suit_back" />
                  <path d="M-4.5 8 h7 a4.5 4 0 0 1 4.5 4 v0.8 h-11.5 z" class="orbit-loader__boot orbit-loader__boot_back" />
                </g>
              </g>
            </g>
          </g>

          <!-- tronco -->
          <rect x="-10" y="-43" width="20" height="23" rx="8" class="orbit-loader__suit" />
          <rect x="-10" y="-27" width="20" height="3.2" class="orbit-loader__accent" />
          <g transform="translate(3 -35)">
            <circle r="3.4" class="orbit-loader__logo" />
            <ellipse rx="6" ry="1.8" transform="rotate(-22)" class="orbit-loader__logo orbit-loader__logo_ring" />
          </g>

          <!-- perna da frente -->
          <g transform="translate(1 -22)">
            <g class="orbit-loader__leg orbit-loader__leg_front">
              <rect x="-4.5" y="-2" width="9" height="13" rx="4.5" class="orbit-loader__suit" />
              <g transform="translate(0 10)">
                <g class="orbit-loader__shin orbit-loader__shin_front">
                  <rect x="-4" y="-1" width="8" height="11" rx="4" class="orbit-loader__suit" />
                  <rect x="-4.3" y="5.5" width="8.6" height="2.4" class="orbit-loader__accent" />
                  <path d="M-4.5 8 h7 a4.5 4 0 0 1 4.5 4 v0.8 h-11.5 z" class="orbit-loader__boot" />
                </g>
              </g>
            </g>
          </g>

          <!-- capacete -->
          <g transform="translate(3 -60)">
            <circle r="19" :fill="paint('helmet')" class="orbit-loader__outline" />
            <ellipse cx="-15.5" cy="1.5" rx="4" ry="6.5" class="orbit-loader__ear" />
            <ellipse cx="4" cy="0.5" rx="13.5" ry="12" :fill="paint('visor')" class="orbit-loader__visor" />
            <path d="M-4.5 -6.5 Q0 -10.5 7 -10" class="orbit-loader__shine" />
            <path class="orbit-loader__eye" d="M0.5 -4.2 l1 2.6 2.6 1 -2.6 1 -1 2.6 -1 -2.6 -2.6 -1 2.6 -1z" />
            <path class="orbit-loader__wink" d="M8.5 -0.5 l3 -1.6 -3 -1.6" />
            <path class="orbit-loader__smile" d="M3 4.5 q3.5 3.2 7 0" />
          </g>

          <!-- braço da frente -->
          <g transform="translate(1 -37)">
            <g class="orbit-loader__arm orbit-loader__arm_front">
              <rect x="-3.2" y="-2" width="6.4" height="10" rx="3.2" class="orbit-loader__suit" />
              <g transform="translate(0 7) rotate(-75)">
                <rect x="-3" y="-1" width="6" height="8" rx="3" class="orbit-loader__suit" />
                <rect x="-3.1" y="4" width="6.2" height="2" class="orbit-loader__accent" />
                <circle cy="8.5" r="3.6" class="orbit-loader__suit" />
              </g>
            </g>
          </g>
        </g>
      </g>
    </svg>
    <p>{{ label }}</p>
  </div>
</template>

<style scoped lang="scss">
$stride: 0.56s;

.orbit-loader {
  display: grid;
  place-items: center;
  align-content: center;
  gap: 0.35rem;
  min-height: 16rem;
  color: var(--app-text-muted);
  text-align: center;
}

.orbit-loader_compact {
  min-height: 9rem;
}

.orbit-loader__scene {
  display: block;
  width: min(15rem, 70vw);
  height: auto;
  overflow: visible;
  // o planeta se dissolve no fundo em vez de terminar num corte reto
  mask-image: linear-gradient(to bottom, #000 72%, transparent 100%);
}

.orbit-loader_compact .orbit-loader__scene {
  width: min(11rem, 60vw);
}

.orbit-loader p {
  margin: 0;
  font-size: 0.92rem;
  font-weight: 600;
  animation: orbit-label 1.8s ease-in-out infinite;
}

/* ---------- cenário ---------- */

.orbit-loader__star {
  fill: var(--orbit-purple);
  animation: orbit-twinkle 2.4s ease-in-out infinite;
}

.orbit-loader__sparkle {
  fill: #b9adff;
  transform-box: fill-box;
  transform-origin: center;
  animation: orbit-sparkle 2.8s ease-in-out infinite;
}

.orbit-loader__sparkle_late {
  animation-delay: -1.4s;
}

.orbit-loader__spin {
  animation: orbit-spin 10s linear infinite;
}

.orbit-loader__crater {
  fill: #2c2180;
  opacity: 0.75;
}

.orbit-loader__crater-floor {
  fill: #4634b8;
  opacity: 0.85;
}

.orbit-loader__rock {
  fill: #4a39c2;
}

.orbit-loader__rim {
  fill: none;
  stroke: #b3a7ff;
  stroke-width: 1.2;
  stroke-opacity: 0.55;
}

.orbit-loader__puff {
  fill: #b9adff;
  opacity: 0;
  animation: orbit-puff $stride ease-out infinite;
}

.orbit-loader__puff_late {
  animation-delay: calc($stride / -2);
}

.orbit-loader__speed line {
  stroke: var(--orbit-purple);
  stroke-width: 1.6;
  stroke-linecap: round;
  opacity: 0;
  animation: orbit-speed 0.9s linear infinite;
}

/* ---------- astronauta ---------- */

.orbit-loader__runner {
  // dois quiques por passada, no ponto mais baixo quando cada pé toca o chão
  animation: orbit-bob calc($stride / 4) ease-in-out calc($stride * -0.23) infinite alternate;
}

.orbit-loader__suit,
.orbit-loader__outline,
.orbit-loader__boot {
  stroke: #2a2366;
  stroke-opacity: 0.35;
  stroke-width: 0.9;
}

.orbit-loader__suit {
  fill: #f4f2ff;
}

.orbit-loader__suit_back {
  fill: #cfc7f2;
}

.orbit-loader__boot {
  fill: #e4dfff;
}

.orbit-loader__boot_back {
  fill: #b8adeb;
}

.orbit-loader__accent {
  fill: #7c67ff;
}

.orbit-loader__logo {
  fill: none;
  stroke: #6c5ce7;
  stroke-width: 1.4;
}

.orbit-loader__logo_ring {
  stroke-width: 1;
}

.orbit-loader__ear {
  fill: #b5a9f5;
  stroke: #2a2366;
  stroke-opacity: 0.35;
  stroke-width: 0.9;
}

.orbit-loader__visor {
  stroke: #d9d2ff;
  stroke-width: 1.4;
}

.orbit-loader__shine {
  fill: none;
  stroke: #fff;
  stroke-opacity: 0.45;
  stroke-width: 1.6;
  stroke-linecap: round;
}

.orbit-loader__eye {
  fill: #c8f3ff;
  filter: drop-shadow(0 0 1.5px #7fe3ff);
  transform-box: fill-box;
  transform-origin: center;
  animation: orbit-blink 3.2s ease-in-out infinite;
}

.orbit-loader__wink,
.orbit-loader__smile {
  fill: none;
  stroke-width: 1.5;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.orbit-loader__wink {
  stroke: #c8f3ff;
}

.orbit-loader__smile {
  stroke: #a99bff;
}

.orbit-loader__halo {
  animation: orbit-spin-reverse 7s linear infinite;
}

.orbit-loader__halo-ring {
  fill: none;
  stroke: #7c67ff;
  stroke-width: 1.3;
  stroke-dasharray: 104 53;
  stroke-linecap: round;
  opacity: 0.85;
}

.orbit-loader__halo-moon {
  fill: #7c67ff;
  stroke: #b9adff;
  stroke-width: 0.8;
}

.orbit-loader__cape {
  animation: orbit-cape calc($stride / 2) ease-in-out infinite alternate;
}

// ciclo de corrida: cada membro balança em volta da articulação (origem do grupo)
.orbit-loader__leg {
  animation: orbit-leg $stride linear infinite;
}

.orbit-loader__shin {
  animation: orbit-knee $stride linear infinite;
}

.orbit-loader__arm {
  animation: orbit-arm $stride ease-in-out infinite;
}

.orbit-loader__leg_back,
.orbit-loader__shin_back,
.orbit-loader__arm_front {
  animation-delay: calc($stride / -2);
}

@keyframes orbit-leg {
  0%, 100% { transform: rotate(-38deg); }
  50% { transform: rotate(32deg); }
}

@keyframes orbit-knee {
  0%, 100% { transform: rotate(8deg); }
  30% { transform: rotate(18deg); }
  50% { transform: rotate(40deg); }
  75% { transform: rotate(82deg); }
}

@keyframes orbit-arm {
  0%, 100% { transform: rotate(42deg); }
  50% { transform: rotate(-38deg); }
}

@keyframes orbit-bob {
  from { transform: translateY(0.8px) rotate(7deg); }
  to { transform: translateY(-3px) rotate(8.5deg); }
}

@keyframes orbit-cape {
  from { transform: rotate(-7deg) scale(1, 0.92); }
  to { transform: rotate(5deg) scale(1.06, 1.04); }
}

@keyframes orbit-spin {
  to { transform: rotate(-360deg); }
}

@keyframes orbit-spin-reverse {
  to { transform: rotate(360deg); }
}

@keyframes orbit-puff {
  0% { opacity: 0.7; transform: translate(0, 0) scale(0.4); }
  100% { opacity: 0; transform: translate(-16px, -7px) scale(1.5); }
}

@keyframes orbit-speed {
  0% { opacity: 0; transform: translateX(8px); }
  30% { opacity: 0.55; }
  100% { opacity: 0; transform: translateX(-22px); }
}

@keyframes orbit-twinkle {
  0%, 100% { opacity: 0.25; }
  50% { opacity: 0.9; }
}

@keyframes orbit-sparkle {
  0%, 100% { opacity: 0.35; transform: scale(0.7) rotate(0deg); }
  50% { opacity: 1; transform: scale(1.1) rotate(45deg); }
}

@keyframes orbit-blink {
  0%, 90%, 100% { transform: scaleY(1); }
  95% { transform: scaleY(0.15); }
}

@keyframes orbit-label {
  0%, 100% { opacity: 0.7; }
  50% { opacity: 1; }
}

@media (prefers-reduced-motion: reduce) {
  .orbit-loader *,
  .orbit-loader p {
    animation: none !important;
  }
}
</style>
