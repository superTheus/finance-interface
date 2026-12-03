<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { formatBRL, onceVisible } from '@/services/orbitus/motion'
import { vTilt } from '@/services/orbitus/directives'

type Tab = 'resumo' | 'cartoes' | 'categorias'
const TABS: { key: Tab; label: string }[] = [
  { key: 'resumo', label: 'Resumo' },
  { key: 'cartoes', label: 'Cartões' },
  { key: 'categorias', label: 'Categorias' },
]

const tab = ref<Tab>('resumo')
const tabEls: HTMLButtonElement[] = []
const drawn = ref(false)
const barsOn = ref(false)
const donutOn = ref(false)
const hot = ref<number | null>(null)
const flow = ref<SVGSVGElement | null>(null)
let stopFlow = () => {}

const INVOICES = [
  { month: 'Junho', w: 78, value: 'R$ 1.284,90' },
  { month: 'Julho', w: 52, value: 'R$ 856,30' },
  { month: 'Agosto', w: 34, value: 'R$ 562,00' },
  { month: 'Setembro', w: 18, value: 'R$ 298,00' },
]

const TOTAL = 6210
const CATS = [
  { name: 'Moradia', pct: 32, color: '#6c5ce7', delta: '+2%' },
  { name: 'Alimentação', pct: 24, color: '#00d4c8', delta: '−5%' },
  { name: 'Transporte', pct: 15, color: '#ffb020', delta: '+1%' },
  { name: 'Lazer', pct: 10, color: '#ff5470', delta: '−8%' },
  { name: 'Outros', pct: 19, color: '#9a86ff', delta: '0%' },
]
const C = 2 * Math.PI * 80
const segments = computed(() => {
  let off = 0
  return CATS.map((c) => {
    const len = (C * c.pct) / 100
    const seg = { dash: donutOn.value ? `${Math.max(0, len - 3)} ${C}` : `0 ${C}`, offset: -off }
    off += len
    return seg
  })
})
const donutLabel = computed(() => (hot.value == null ? 'Total' : CATS[hot.value].name))
const donutValue = computed(() =>
  formatBRL(hot.value == null ? TOTAL : (TOTAL * CATS[hot.value].pct) / 100).replace(',00', ''),
)
const deltaClass = (d: string) => (d.startsWith('+') ? 'down' : d.startsWith('−') ? 'up' : '')

async function show(t: Tab) {
  tab.value = t
  barsOn.value = false
  donutOn.value = false
  await nextTick()
  requestAnimationFrame(() => {
    if (t === 'cartoes') barsOn.value = true
    if (t === 'categorias') donutOn.value = true
  })
}

function onKey(e: KeyboardEvent, i: number) {
  const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
  if (!d) return
  e.preventDefault()
  const n = (i + d + TABS.length) % TABS.length
  tabEls[n]?.focus()
  show(TABS[n].key)
}

onMounted(() => {
  if (flow.value) stopFlow = onceVisible(flow.value, () => (drawn.value = true), 0.4)
})
onBeforeUnmount(() => stopFlow())
</script>

<template>
  <div class="board" data-reveal="zoom">
    <div class="board-top">
      <div class="dots" aria-hidden="true"><i></i><i></i><i></i></div>
      <div class="tabs" role="tablist" aria-label="Visões do painel">
        <button
          v-for="(t, i) in TABS"
          :id="`tab-${t.key}`"
          :key="t.key"
          :ref="(el) => { if (el) tabEls[i] = el as HTMLButtonElement }"
          class="tab"
          role="tab"
          :aria-selected="tab === t.key"
          :aria-controls="`pane-${t.key}`"
          :tabindex="tab === t.key ? 0 : -1"
          @click="show(t.key)"
          @keydown="onKey($event, i)"
        >
          {{ t.label }}
        </button>
      </div>
    </div>

    <div class="board-body">
      <div v-show="tab === 'resumo'" id="pane-resumo" class="pane" role="tabpanel" aria-labelledby="tab-resumo">
        <div class="stats">
          <div class="stat"><small>Saldo atual</small><strong data-count="12540" data-money>R$ 0,00</strong><em class="up">▲ 8,2% vs mês passado</em></div>
          <div class="stat"><small>Receitas</small><strong data-count="18750" data-money>R$ 0,00</strong><em class="up">▲ 12,5%</em></div>
          <div class="stat"><small>Despesas</small><strong data-count="6210" data-money>R$ 0,00</strong><em class="down">▼ 3,1%</em></div>
          <div class="stat"><small>A vencer em 7 dias</small><strong data-count="4">0</strong><em class="warn">2 contas vencem amanhã</em></div>
        </div>
        <div class="board-row">
          <div class="box">
            <h4>
              Fluxo de caixa
              <span class="legend"><span><b class="dot-cyan"></b>Receitas</span><span><b class="dot-pink"></b>Despesas</span></span>
            </h4>
            <svg
              ref="flow"
              class="chart"
              :class="{ draw: drawn }"
              viewBox="0 0 600 190"
              preserveAspectRatio="none"
              role="img"
              aria-label="Receitas sobem de 9 para 18 mil entre janeiro e junho; despesas ficam entre 5 e 8 mil"
            >
              <defs>
                <linearGradient id="lp-gC" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#00d4c8" stop-opacity=".35" /><stop offset="1" stop-color="#00d4c8" stop-opacity="0" /></linearGradient>
                <linearGradient id="lp-gP" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff5470" stop-opacity=".25" /><stop offset="1" stop-color="#ff5470" stop-opacity="0" /></linearGradient>
              </defs>
              <g class="grid-lines"><line x1="0" y1="40" x2="600" y2="40" /><line x1="0" y1="90" x2="600" y2="90" /><line x1="0" y1="140" x2="600" y2="140" /></g>
              <path class="ar" fill="url(#lp-gC)" d="M10 120 C70 120 90 80 130 85 S210 60 250 70 S330 95 370 70 S450 40 490 50 S570 25 590 20 L590 170 L10 170Z" />
              <path class="ar" fill="url(#lp-gP)" d="M10 150 C70 145 90 135 130 140 S210 120 250 130 S330 145 370 125 S450 135 490 120 S570 115 590 110 L590 170 L10 170Z" />
              <path class="ln" stroke="#00d4c8" d="M10 120 C70 120 90 80 130 85 S210 60 250 70 S330 95 370 70 S450 40 490 50 S570 25 590 20" />
              <path class="ln" stroke="#ff5470" d="M10 150 C70 145 90 135 130 140 S210 120 250 130 S330 145 370 125 S450 135 490 120 S570 115 590 110" />
              <g><text x="10" y="186">Jan</text><text x="125" y="186">Fev</text><text x="245" y="186">Mar</text><text x="365" y="186">Abr</text><text x="485" y="186">Mai</text><text x="565" y="186">Jun</text></g>
            </svg>
          </div>
          <div class="box">
            <h4>Contas recentes</h4>
            <div class="tx">
              <div><i>🛒</i><span>Supermercado<small>Alimentação · 20 mai</small></span><b class="down">− R$ 248,90</b></div>
              <div><i>💼</i><span>Salário<small>Receita · 20 mai</small></span><b class="up">+ R$ 4.750,00</b></div>
              <div><i>💡</i><span>Energia<small>Moradia · vence amanhã</small></span><b class="warn">R$ 186,40</b></div>
              <div><i>🎧</i><span>Freelance<small>Receita · 18 mai</small></span><b class="up">+ R$ 1.200,00</b></div>
            </div>
          </div>
        </div>
      </div>

      <div v-show="tab === 'cartoes'" id="pane-cartoes" class="pane" role="tabpanel" aria-labelledby="tab-cartoes">
        <div class="cards-pane">
          <div v-tilt="12" class="ccard">
            <small>Cartão principal</small>
            <strong>•••• 4821</strong>
            <div class="cc-foot"><span>Fecha dia 28</span><span>Vence dia 05</span></div>
          </div>
          <div class="box">
            <h4>Próximas faturas</h4>
            <div class="inv">
              <div v-for="inv in INVOICES" :key="inv.month" class="inv-row">
                <span>{{ inv.month }}</span>
                <span class="inv-bar"><i :style="{ width: barsOn ? `${inv.w}%` : '0' }"></i></span>
                <b>{{ inv.value }}</b>
              </div>
            </div>
            <p class="caption caption--left">Parcelas futuras já entram nas faturas seguintes.</p>
          </div>
        </div>
      </div>

      <div v-show="tab === 'categorias'" id="pane-categorias" class="pane" role="tabpanel" aria-labelledby="tab-categorias">
        <div class="donut-wrap">
          <svg class="donut" viewBox="0 0 220 220" role="img" aria-label="Distribuição de despesas por categoria">
            <circle class="donut-track" cx="110" cy="110" r="80" />
            <circle
              v-for="(c, i) in CATS"
              :key="c.name"
              class="seg"
              :class="{ 'is-hot': hot === i }"
              cx="110"
              cy="110"
              r="80"
              :stroke="c.color"
              :stroke-dasharray="segments[i].dash"
              :stroke-dashoffset="segments[i].offset"
              transform="rotate(-90 110 110)"
              @pointerenter="hot = i"
              @pointerleave="hot = null"
            />
            <text x="110" y="104" font-size="13" class="donut-label">{{ donutLabel }}</text>
            <text x="110" y="128" font-size="22" font-weight="700">{{ donutValue }}</text>
          </svg>
          <div class="cat-list">
            <div
              v-for="(c, i) in CATS"
              :key="c.name"
              class="cat"
              :class="{ 'is-hot': hot === i }"
              @pointerenter="hot = i"
              @pointerleave="hot = null"
            >
              <i :style="{ background: c.color }"></i><span>{{ c.name }}</span><b>{{ c.pct }}%</b>
              <em :class="deltaClass(c.delta)">{{ c.delta }} mês</em>
            </div>
          </div>
        </div>
      </div>

      <p class="caption">Dados ilustrativos.</p>
    </div>
  </div>
</template>
