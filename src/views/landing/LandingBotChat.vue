<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import OrbiAvatar from '@/components/orbitus/OrbiAvatar.vue'
import { onceVisible, prefersReducedMotion } from '@/services/orbitus/motion'

const emit = defineEmits<{ confirmed: [] }>()

interface Msg {
  id: number
  from: 'me' | 'bot'
  text: string
  confirm?: boolean
}

const SCRIPT: Omit<Msg, 'id'>[] = [
  { from: 'me', text: '/resumo' },
  {
    from: 'bot',
    text: '📊 Resumo de maio\n💰 Receitas: R$ 18.750,00\n💸 Despesas: R$ 6.210,00\n✅ Resultado: R$ 12.540,00\n🏦 Saldo nos bancos: R$ 12.540,00\n\n⚠️ 2 contas vencem amanhã',
  },
  { from: 'me', text: '/nova' },
  {
    from: 'bot',
    text: '🧾 Nova despesa\nMercado · R$ 248,90\nCategoria: Alimentação\nConta: Principal ⭐\nPago hoje',
    confirm: true,
  },
]

const reduce = prefersReducedMotion()
const messages = ref<Msg[]>([])
const typing = ref(false)
const chat = ref<HTMLElement | null>(null)
let seq = 0
let timers: number[] = []
let stopVisible = () => {}

const later = (fn: () => void, ms: number) => timers.push(window.setTimeout(fn, ms))

async function push(m: Omit<Msg, 'id'>) {
  messages.value.push({ ...m, id: ++seq })
  await nextTick()
  // Mantém só o que cabe na tela do celular.
  const el = chat.value
  while (el && el.scrollHeight > el.clientHeight && messages.value.length > 1) {
    messages.value.shift()
    await nextTick()
  }
}

function botSay(m: Omit<Msg, 'id'>) {
  typing.value = true
  later(() => {
    typing.value = false
    push(m)
  }, reduce ? 0 : 900)
}

function run() {
  timers.forEach(clearTimeout)
  timers = []
  messages.value = []
  typing.value = false
  let t = 300
  for (const s of SCRIPT) {
    later(() => (s.from === 'me' ? push(s) : botSay(s)), t)
    t += s.from === 'me' ? 700 : 2200
  }
}

function answer(m: Msg, ok: boolean) {
  m.confirm = false
  if (ok) {
    botSay({ from: 'bot', text: '✅ Lançamento registrado! Seu saldo agora é R$ 12.291,10.' })
    emit('confirmed')
  } else {
    botSay({ from: 'bot', text: 'Tudo bem, nada foi gravado. 👍' })
  }
}

onMounted(() => {
  if (chat.value) stopVisible = onceVisible(chat.value, run)
})
onBeforeUnmount(() => {
  stopVisible()
  timers.forEach(clearTimeout)
})
</script>

<template>
  <div data-reveal="zoom">
    <div class="phone">
      <div class="screen">
        <div class="chat-head">
          <span class="av"><OrbiAvatar :size="46" :orbit="false" :interactive="false" :track="false" /></span>
          <span><strong>Orbitus Bot</strong><small>online</small></span>
        </div>
        <div ref="chat" class="chat" aria-live="polite">
          <div v-for="m in messages" :key="m.id" class="msg" :class="`from-${m.from}`">
            <span>{{ m.text }}</span>
            <div v-if="m.confirm" class="btns">
              <button type="button" @click="answer(m, true)">✅ Confirmar</button>
              <button type="button" @click="answer(m, false)">❌ Cancelar</button>
            </div>
          </div>
          <div v-if="typing" class="typing" aria-label="Digitando"><i></i><i></i><i></i></div>
        </div>
      </div>
    </div>
    <p class="caption">
      <button type="button" class="orb-btn orb-btn--ghost orb-btn--sm" @click="run">Repetir conversa</button>
    </p>
  </div>
</template>
