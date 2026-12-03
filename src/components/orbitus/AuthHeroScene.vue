<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, useId, watch } from 'vue';
import OrbiAvatar from '@/components/orbitus/OrbiAvatar.vue';
import { prefersReducedMotion } from '@/services/orbitus/motion';

// Cena animada das telas de login e cadastro: o Orbi em cima do planeta,
// com órbitas, luas e a marca entrando letra por letra.

type Mode = 'login' | 'register';

const props = withDefaults(defineProps<{ mode?: Mode }>(), { mode: 'login' });

const GREETINGS: Record<Mode, string> = {
  login: 'Que bom te ver de novo! ✦',
  register: 'Bem-vindo a bordo! Vamos decolar? 🚀',
};

const TIPS: Record<Mode, string[]> = {
  login: [
    'Suas contas e metas estão te esperando.',
    'Dica: me chama no Telegram com /resumo.',
    'Um minutinho por dia mantém tudo em órbita.',
  ],
  register: [
    'Leva menos de um minuto, prometo!',
    'Depois a gente traça a rota das suas metas.',
    'Contas, cartões e faturas num só universo.',
  ],
};

const LETTERS = ['O', 'r', 'b', 'ı', 't', 'u', 's'] as const;

// Crateras (ângulo, distância do centro, raio) espalhadas pelo planeta inteiro,
// para que sempre haja relevo passando enquanto ele gira.
const CRATERS = [
  [0, 150, 11], [22, 128, 6], [44, 156, 8], [68, 118, 14], [92, 150, 6],
  [116, 132, 9], [140, 158, 7], [164, 112, 12], [188, 148, 9], [212, 130, 6],
  [236, 154, 11], [260, 116, 8], [284, 150, 6], [308, 132, 12], [334, 156, 6],
] as const;

const uid = useId();
const id = (name: string) => `${uid}-${name}`;
const paint = (name: string) => `url(#${id(name)})`;

const reduce = prefersReducedMotion();
const orbi = ref<InstanceType<typeof OrbiAvatar> | null>(null);
let greetTimer = 0;

const greet = (delay: number) => {
  clearTimeout(greetTimer);
  greetTimer = window.setTimeout(() => {
    orbi.value?.say(GREETINGS[props.mode], 4200);
    orbi.value?.wave();
  }, delay);
};

watch(() => props.mode, () => greet(250));

onMounted(() => greet(reduce ? 0 : 1100));
onBeforeUnmount(() => clearTimeout(greetTimer));
</script>

<template>
  <div class="auth-hero" :data-mode="mode">
    <div class="auth-hero__stage">
      <!-- órbitas de fundo com luas percorrendo o trajeto -->
      <svg class="auth-hero__orbits" viewBox="0 0 400 400" aria-hidden="true" focusable="false">
        <defs>
          <radialGradient :id="id('glow')" r="50%">
            <stop offset="0" stop-color="#7c67ff" stop-opacity="0.42" />
            <stop offset="1" stop-color="#7c67ff" stop-opacity="0" />
          </radialGradient>
        </defs>
        <circle cx="200" cy="190" r="190" :fill="paint('glow')" class="auth-hero__halo" />
        <g transform="rotate(-18 200 190)">
          <ellipse :id="id('ring-a')" cx="200" cy="190" rx="186" ry="62" class="auth-hero__ring" />
          <circle r="7" class="auth-hero__moon auth-hero__moon_cyan">
            <animateMotion v-if="!reduce" dur="14s" repeatCount="indefinite">
              <mpath :href="`#${id('ring-a')}`" />
            </animateMotion>
          </circle>
        </g>
        <g transform="rotate(24 200 190)">
          <ellipse :id="id('ring-b')" cx="200" cy="190" rx="150" ry="44" class="auth-hero__ring auth-hero__ring_dashed" />
          <circle r="4.5" class="auth-hero__moon auth-hero__moon_amber">
            <animateMotion v-if="!reduce" dur="9s" repeatCount="indefinite" keyPoints="1;0" keyTimes="0;1" calcMode="linear">
              <mpath :href="`#${id('ring-b')}`" />
            </animateMotion>
          </circle>
        </g>
        <path class="auth-hero__sparkle" d="M330 70 l3 8.5 8.5 3 -8.5 3 -3 8.5 -3 -8.5 -8.5 -3 8.5 -3z" />
        <path class="auth-hero__sparkle auth-hero__sparkle_late" d="M62 120 l2 5.6 5.6 2 -5.6 2 -2 5.6 -2 -5.6 -5.6 -2 5.6 -2z" />
        <path class="auth-hero__sparkle auth-hero__sparkle_slow" d="M352 250 l1.6 4.4 4.4 1.6 -4.4 1.6 -1.6 4.4 -1.6 -4.4 -4.4 -1.6 4.4 -1.6z" />
      </svg>

      <!-- planeta girando -->
      <svg class="auth-hero__planet" viewBox="0 0 400 170" aria-hidden="true" focusable="false">
        <defs>
          <radialGradient :id="id('planet')" cx="40%" cy="8%" r="75%">
            <stop offset="0" stop-color="#9a88ff" />
            <stop offset="0.42" stop-color="#5a46d6" />
            <stop offset="1" stop-color="#1b1452" />
          </radialGradient>
          <radialGradient :id="id('atmo')" r="50%">
            <stop offset="0.9" stop-color="#7c67ff" stop-opacity="0.55" />
            <stop offset="1" stop-color="#7c67ff" stop-opacity="0" />
          </radialGradient>
          <radialGradient :id="id('shade')" cx="35%" cy="5%" r="85%">
            <stop offset="0.5" stop-color="#05060f" stop-opacity="0" />
            <stop offset="1" stop-color="#05060f" stop-opacity="0.7" />
          </radialGradient>
          <clipPath :id="id('clip')">
            <circle r="170" />
          </clipPath>
        </defs>
        <g transform="translate(200 214)">
          <circle r="186" :fill="paint('atmo')" />
          <circle r="170" :fill="paint('planet')" />
          <g :clip-path="paint('clip')">
            <g class="auth-hero__spin">
              <g v-for="([a, d, r], i) in CRATERS" :key="i" :transform="`rotate(${a}) translate(0 ${-d})`">
                <circle :r="r" class="auth-hero__crater" />
                <circle :r="r * 0.7" :cy="r * 0.22" class="auth-hero__crater-floor" />
              </g>
            </g>
          </g>
          <circle r="170" :fill="paint('shade')" />
          <circle r="169.4" class="auth-hero__rim" />
        </g>
      </svg>

      <div class="auth-hero__orbi">
        <OrbiAvatar ref="orbi" size="100%" :tips="TIPS[mode]" />
      </div>

      <!-- cartões flutuando em volta -->
      <div class="auth-hero__chip auth-hero__chip_a" aria-hidden="true">
        <i class="pi pi-arrow-up-right"></i>
        <span><small>Saldo</small><strong>+8,2%</strong></span>
      </div>
      <div class="auth-hero__chip auth-hero__chip_b" aria-hidden="true">
        <i class="pi pi-flag"></i>
        <span><small>Meta</small><strong>76%</strong></span>
      </div>
    </div>

    <div class="auth-hero__brand">
      <span class="auth-hero__wordmark" role="img" aria-label="Orbitus">
        <span v-for="(letter, i) in LETTERS" :key="i" class="auth-hero__letter" :class="{ 'auth-hero__letter_i': letter === 'ı' }"
          :style="{ animationDelay: `${0.25 + i * 0.07}s` }" aria-hidden="true">{{ letter }}<svg v-if="letter === 'ı'"
            viewBox="0 0 24 24"><path d="M12 0l3 9 9 3-9 3-3 9-3-9-9-3 9-3z" /></svg></span>
      </span>
      <span class="auth-hero__tagline">Suas finanças. Seu universo.</span>
    </div>
  </div>
</template>

<style scoped lang="scss">
.auth-hero {
  --stage: clamp(15rem, 25vw, 21rem);

  display: flex;
  align-items: center;
  gap: clamp(0.5rem, 2vw, 1.5rem);
  width: 100%;
}

.auth-hero__stage {
  position: relative;
  flex: none;
  width: var(--stage);
  aspect-ratio: 1 / 1.08;
  animation: hero-rise 0.9s cubic-bezier(0.2, 0.8, 0.2, 1) both;
}

.auth-hero__orbits {
  position: absolute;
  inset: -12% -14% auto;
  width: 128%;
  overflow: visible;
}

.auth-hero__halo {
  animation: hero-breathe 6s ease-in-out infinite alternate;
  transform-origin: 200px 190px;
}

.auth-hero__ring {
  fill: none;
  stroke: rgba(124, 103, 255, 0.4);
  stroke-width: 1.6;
}

.auth-hero__ring_dashed {
  stroke: rgba(0, 212, 200, 0.28);
  stroke-dasharray: 3 9;
  animation: hero-dash 30s linear infinite;
}

.auth-hero__moon_cyan {
  fill: #00d4c8;
  filter: drop-shadow(0 0 6px rgba(0, 212, 200, 0.85));
}

.auth-hero__moon_amber {
  fill: #ffb020;
  filter: drop-shadow(0 0 5px rgba(255, 176, 32, 0.85));
}

.auth-hero__sparkle {
  fill: #ffffff;
  transform-box: fill-box;
  transform-origin: center;
  animation: hero-twinkle 2.8s ease-in-out infinite;
}

.auth-hero__sparkle_late {
  fill: #ffb020;
  animation-delay: -1.2s;
}

.auth-hero__sparkle_slow {
  animation-duration: 4.2s;
  animation-delay: -2s;
}

.auth-hero__planet {
  position: absolute;
  left: -12%;
  bottom: 0;
  width: 124%;
  overflow: visible;
  -webkit-mask-image: linear-gradient(to bottom, #000 62%, transparent 100%);
  mask-image: linear-gradient(to bottom, #000 62%, transparent 100%);
}

.auth-hero__spin {
  animation: hero-spin 70s linear infinite;
}

.auth-hero__crater {
  fill: rgba(17, 11, 60, 0.42);
}

.auth-hero__crater-floor {
  fill: rgba(140, 124, 255, 0.22);
}

.auth-hero__rim {
  fill: none;
  stroke: rgba(196, 186, 255, 0.55);
  stroke-width: 1.4;
}

.auth-hero__orbi {
  position: absolute;
  left: 50%;
  bottom: 27%;
  width: 68%;
  transform: translateX(-50%);
  animation: hero-land 1.1s cubic-bezier(0.25, 1.3, 0.4, 1) 0.15s both;
}

.auth-hero__orbi :deep(.orbi) {
  display: block;
}

.auth-hero__chip {
  position: absolute;
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.45rem 0.7rem 0.45rem 0.5rem;
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 0.8rem;
  background: rgba(18, 23, 39, 0.72);
  box-shadow: 0 16px 36px rgba(0, 0, 0, 0.34);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  pointer-events: none;
  white-space: nowrap;

  i {
    display: grid;
    place-items: center;
    width: 1.75rem;
    height: 1.75rem;
    border-radius: 0.55rem;
    font-size: 0.8rem;
  }

  span {
    display: grid;
    line-height: 1.15;
  }

  small {
    color: rgba(247, 247, 251, 0.56);
    font-size: 0.66rem;
    font-weight: 600;
  }

  strong {
    color: #ffffff;
    font-size: 0.86rem;
  }
}

.auth-hero__chip_a {
  left: -14%;
  top: 46%;
  animation:
    hero-pop 0.6s ease-out 1.3s both,
    hero-float 5.5s ease-in-out 1.9s infinite;

  i {
    color: #00d4c8;
    background: rgba(0, 212, 200, 0.14);
  }
}

.auth-hero__chip_b {
  right: -2%;
  top: 72%;
  animation:
    hero-pop 0.6s ease-out 1.6s both,
    hero-float 6.5s ease-in-out 2.2s infinite reverse;

  i {
    color: #ffb020;
    background: rgba(255, 176, 32, 0.14);
  }
}

.auth-hero__brand {
  display: grid;
  gap: 0.35rem;
  min-width: 0;
  padding-top: 1.5rem;
  padding-left: 0.5rem;
}

.auth-hero__wordmark {
  display: inline-flex;
  color: #ffffff;
  font-size: clamp(2.8rem, 5.6vw, 4.6rem);
  font-weight: 800;
  line-height: 1;
  letter-spacing: -0.03em;
  text-shadow: 0 18px 45px rgba(0, 0, 0, 0.45);
}

.auth-hero__letter {
  position: relative;
  display: inline-block;
  animation: hero-letter 0.7s cubic-bezier(0.2, 0.9, 0.25, 1.2) both;
}

.auth-hero__letter_i svg {
  position: absolute;
  left: 50%;
  top: -0.12em;
  width: 0.42em;
  height: 0.42em;
  transform: translateX(-50%);
  overflow: visible;

  path {
    fill: #ffb020;
    filter: drop-shadow(0 0 6px rgba(255, 176, 32, 0.8));
    transform-box: fill-box;
    transform-origin: center;
    animation: hero-twinkle 2.4s ease-in-out 1s infinite;
  }
}

.auth-hero__tagline {
  width: fit-content;
  color: transparent;
  background: linear-gradient(90deg, #8a76ff 0%, #8a76ff 38%, #00d4c8 50%, #8a76ff 62%, #8a76ff 100%);
  background-size: 250% 100%;
  -webkit-background-clip: text;
  background-clip: text;
  font-size: clamp(0.68rem, 1vw, 0.88rem);
  font-weight: 800;
  letter-spacing: 0.12em;
  white-space: nowrap;
  text-transform: uppercase;
  animation:
    hero-fade 0.8s ease-out 0.85s both,
    hero-shimmer 5s linear 1.6s infinite;
}

@keyframes hero-rise {
  from {
    opacity: 0;
    transform: translateY(1.5rem) scale(0.96);
  }
}

@keyframes hero-land {
  from {
    opacity: 0;
    transform: translate(-50%, -2.5rem);
  }
}

@keyframes hero-letter {
  from {
    opacity: 0;
    transform: translateY(0.45em) rotate(6deg);
  }
}

@keyframes hero-fade {
  from {
    opacity: 0;
    transform: translateY(0.4rem);
  }
}

@keyframes hero-pop {
  from {
    opacity: 0;
    transform: scale(0.7);
  }
}

@keyframes hero-float {
  50% {
    transform: translateY(-0.6rem);
  }
}

@keyframes hero-spin {
  to {
    transform: rotate(360deg);
  }
}

@keyframes hero-dash {
  to {
    stroke-dashoffset: -240;
  }
}

@keyframes hero-breathe {
  from {
    opacity: 0.65;
    transform: scale(0.94);
  }

  to {
    opacity: 1;
    transform: scale(1.04);
  }
}

@keyframes hero-twinkle {
  0%,
  100% {
    opacity: 0.35;
    transform: scale(0.7) rotate(0deg);
  }

  50% {
    opacity: 1;
    transform: scale(1.1) rotate(45deg);
  }
}

@keyframes hero-shimmer {
  from {
    background-position: 100% 0;
  }

  to {
    background-position: -150% 0;
  }
}

/* Celular e tablet: sem os cartões flutuantes. */
@media (max-width: 1024px) {
  .auth-hero__chip {
    display: none;
  }
}

@media (max-width: 860px) {
  .auth-hero {
    --stage: clamp(12rem, 46vw, 16rem);

    flex-direction: column;
    gap: 0.25rem;
    padding-top: 3rem;
  }

  .auth-hero__brand {
    justify-items: center;
    padding-top: 0;
  }

  .auth-hero__wordmark {
    font-size: clamp(2.4rem, 10vw, 3.2rem);
  }
}

@media (max-width: 480px) {
  .auth-hero {
    --stage: 8.5rem;

    gap: 0;
    padding-top: 2.6rem;
  }

  .auth-hero__wordmark {
    font-size: 2.1rem;
  }

  .auth-hero__tagline {
    font-size: 0.62rem;
  }

  .auth-hero__orbi :deep(.orbi-bubble) {
    max-width: 180px;
    padding: 8px 12px;
    font-size: 12px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .auth-hero *,
  .auth-hero__stage {
    animation: none !important;
  }
}
</style>
