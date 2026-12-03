<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import OrbiAvatar from '@/components/orbitus/OrbiAvatar.vue'
import StarSky from '@/components/orbitus/StarSky.vue'
import { prefersReducedMotion, reveal } from '@/services/orbitus/motion'
import { vMagnetic, vTilt } from '@/services/orbitus/directives'
import LandingIcon from './LandingIcon.vue'
import LandingSolarSystem from './LandingSolarSystem.vue'
import LandingDashboard from './LandingDashboard.vue'
import LandingSimulator from './LandingSimulator.vue'
import LandingBotChat from './LandingBotChat.vue'
import { FEATURES, HIGHLIGHTS, ORBI_TIPS, SECURITY } from './landingContent'

const NAV = [
  { id: 'funcionalidades', label: 'Funcionalidades' },
  { id: 'painel', label: 'Painel' },
  { id: 'simulador', label: 'Simulador' },
  { id: 'bot', label: 'Bot' },
  { id: 'seguranca', label: 'Segurança' },
]

const root = ref<HTMLElement | null>(null)
const hero = ref<HTMLElement | null>(null)
const stage = ref<HTMLElement | null>(null)
const nebula = ref<HTMLElement | null>(null)
const heroOrbi = ref<InstanceType<typeof OrbiAvatar> | null>(null)
const heroSky = ref<InstanceType<typeof StarSky> | null>(null)
const ctaSky = ref<InstanceType<typeof StarSky> | null>(null)

const stuck = ref(false)
const progress = ref(0)
const drawerOpen = ref(false)
const launching = ref(false)
const reduce = prefersReducedMotion()
let stopReveal = () => {}
let greetTimer = 0

function onScroll() {
  const y = window.scrollY
  const h = document.documentElement.scrollHeight - window.innerHeight
  stuck.value = y > 10
  progress.value = h > 0 ? y / h : 0
}

function go(id: string) {
  drawerOpen.value = false
  document.getElementById(id)?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' })
}

function onHeroMove(e: PointerEvent) {
  if (!hero.value) return
  const r = hero.value.getBoundingClientRect()
  const px = (e.clientX - r.left) / r.width
  const py = (e.clientY - r.top) / r.height
  nebula.value?.style.setProperty('--nx', `${px * 100}%`)
  nebula.value?.style.setProperty('--ny', `${py * 100}%`)
  if (reduce || !stage.value) return
  stage.value.querySelectorAll<HTMLElement>('[data-depth]').forEach((n) => {
    const d = parseFloat(n.dataset.depth ?? '0')
    n.style.transform = `translate(${((px - 0.5) * -36 * d).toFixed(1)}px,${((py - 0.5) * -26 * d).toFixed(1)}px)`
  })
}

function launch() {
  if (launching.value) return
  launching.value = true
  ctaSky.value?.burst(4)
  window.setTimeout(() => (launching.value = false), 2400)
}

onMounted(() => {
  window.addEventListener('scroll', onScroll, { passive: true })
  onScroll()
  if (root.value) stopReveal = reveal(root.value)
  greetTimer = window.setTimeout(() => {
    heroOrbi.value?.say('Oi! Eu sou o Orbi. Clique em mim para dicas ✦', 4200)
    heroOrbi.value?.wave()
  }, 900)
})

onBeforeUnmount(() => {
  window.removeEventListener('scroll', onScroll)
  stopReveal()
  clearTimeout(greetTimer)
})
</script>

<template>
  <div ref="root" class="lp">
    <div class="progress" aria-hidden="true"><i :style="{ transform: `scaleX(${progress})` }"></i></div>

    <!-- Navegação -->
    <header class="nav" :class="{ 'is-stuck': stuck }">
      <div class="wrap nav-bar">
        <RouterLink class="brand" to="/" aria-label="Orbitus, início" @click="go('top')">
          <OrbiAvatar class="brand-mark" :size="38" :orbit="false" :interactive="false" />
          <span class="wordmark" role="img" aria-label="Orbitus">Orb<span class="wm-i">ı<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 0l3 9 9 3-9 3-3 9-3-9-9-3 9-3z" /></svg></span>tus</span>
        </RouterLink>
        <nav class="nav-links" aria-label="Seções">
          <a v-for="n in NAV" :key="n.id" :href="`#${n.id}`" @click.prevent="go(n.id)">{{ n.label }}</a>
        </nav>
        <div class="nav-cta">
          <RouterLink class="orb-btn orb-btn--ghost orb-btn--sm" :to="{ name: 'login' }">Entrar</RouterLink>
          <RouterLink class="orb-btn orb-btn--sm" :to="{ name: 'registrar' }">Criar conta</RouterLink>
        </div>
        <button
          type="button"
          class="burger"
          :aria-expanded="drawerOpen"
          aria-controls="lp-drawer"
          :aria-label="drawerOpen ? 'Fechar menu' : 'Abrir menu'"
          @click="drawerOpen = !drawerOpen"
        >
          <LandingIcon :name="drawerOpen ? 'close' : 'menu'" />
        </button>
      </div>
      <div id="lp-drawer" class="wrap drawer" :class="{ 'is-open': drawerOpen }">
        <a v-for="n in NAV" :key="n.id" :href="`#${n.id}`" @click.prevent="go(n.id)">{{ n.label }}</a>
        <RouterLink :to="{ name: 'login' }">Entrar</RouterLink>
        <RouterLink class="orb-btn" :to="{ name: 'registrar' }">Criar conta grátis</RouterLink>
      </div>
    </header>

    <main id="top">
      <!-- Hero -->
      <section ref="hero" class="hero" @pointermove="onHeroMove">
        <StarSky ref="heroSky" :density="3800" :parallax="40" />
        <div ref="nebula" class="nebula" aria-hidden="true"></div>
        <div class="wrap hero-grid">
          <div>
            <span class="orb-kicker">Suas finanças. Seu universo.</span>
            <h1>
              <span class="line"><span>O centro do seu</span></span>
              <span class="line"><span><span class="hl">universo financeiro.</span></span></span>
            </h1>
            <p class="lead">
              Contas, cartões, bancos, categorias e metas girando em uma só órbita. Organize hoje,
              planeje o mês e conquiste o que importa, com o Orbi de copiloto.
            </p>
            <div class="hero-ctas">
              <RouterLink v-magnetic="0.2" class="orb-btn" :to="{ name: 'registrar' }">
                Começar minha missão <LandingIcon name="rocket" />
              </RouterLink>
              <a class="orb-btn orb-btn--ghost" href="#funcionalidades" @click.prevent="go('funcionalidades')">Explorar funcionalidades</a>
            </div>
            <div class="hero-chips">
              <span class="orb-chip"><i></i>Login com Google</span>
              <span class="orb-chip chip-amber"><i></i>Bot no Telegram</span>
              <span class="orb-chip chip-purple"><i></i>Instala como app</span>
            </div>
          </div>
          <div ref="stage" class="stage">
            <div class="moonbase" data-depth="0.15" aria-hidden="true"></div>
            <div class="planet p1" data-depth="0.9" aria-hidden="true"></div>
            <div class="planet p2" data-depth="0.6" aria-hidden="true"></div>
            <div class="planet p3" data-depth="1.2" aria-hidden="true"></div>
            <div class="orbi-holder" data-depth="0.35">
              <OrbiAvatar ref="heroOrbi" :size="320" :tips="ORBI_TIPS" />
            </div>
            <div class="float-card fc1" data-depth="0.7" aria-hidden="true">
              <small>Saldo atual</small><strong>R$ 12.540,00</strong><em>▲ 8,2% vs mês passado</em>
            </div>
            <div class="float-card fc2" data-depth="1" aria-hidden="true">
              <small>Cartão principal</small><strong>Fatura fecha em 3 dias</strong><em>R$ 1.284,90 até agora</em>
            </div>
          </div>
        </div>
      </section>

      <!-- Faixa -->
      <section class="marquee" aria-label="Destaques">
        <div class="marquee-track">
          <span v-for="h in HIGHLIGHTS" :key="h">{{ h }}</span>
          <span v-for="h in HIGHLIGHTS" :key="`dup-${h}`" aria-hidden="true">{{ h }}</span>
        </div>
      </section>

      <!-- Sistema solar -->
      <section id="funcionalidades">
        <div class="wrap">
          <div class="sec-head" data-reveal>
            <span class="orb-kicker">Sistema solar Orbitus</span>
            <h2>Tudo o que move seu dinheiro, <span class="hl-p">em órbita</span>.</h2>
            <p>Cada planeta é um módulo do Orbitus. Passe o mouse para pausar a órbita e clique para explorar.</p>
          </div>
          <LandingSolarSystem />
        </div>
      </section>

      <!-- Por que o Orbitus -->
      <section class="alt">
        <div class="wrap">
          <div class="sec-head center" data-reveal>
            <span class="orb-kicker">Por que o Orbitus</span>
            <h2>Clareza para decidir, <span class="hl">sem planilha</span>.</h2>
            <p>Tudo que você precisa para decolar suas finanças, das contas do dia a dia ao plano da próxima grande compra.</p>
          </div>
          <div class="grid">
            <article
              v-for="(f, i) in FEATURES"
              :key="f.title"
              v-tilt="6"
              class="orb-card"
              :class="{ wide: f.wide }"
              :style="{ '--accent': f.accent }"
              data-reveal
              :data-delay="(i % 3) * 90"
            >
              <span class="orb-icon"><LandingIcon :name="f.icon" /></span>
              <h3>{{ f.title }}</h3>
              <p>{{ f.text }}</p>
              <div v-if="f.bars" class="mini-bars" aria-hidden="true">
                <i v-for="(b, j) in f.bars" :key="j" :style="{ '--h': `${b}%` }"></i>
              </div>
            </article>
          </div>
        </div>
      </section>

      <!-- Painel de bordo -->
      <section id="painel">
        <div class="wrap">
          <div class="sec-head center" data-reveal>
            <span class="orb-kicker">Painel de bordo</span>
            <h2>Seu mês inteiro em <span class="hl">uma tela</span>.</h2>
            <p>Resumo, cartões e categorias com os mesmos números que você vê no app. Troque as abas e passe o mouse nos gráficos.</p>
          </div>
          <LandingDashboard />
        </div>
      </section>

      <!-- Simulador -->
      <section id="simulador" class="alt">
        <div class="wrap">
          <div class="sec-head" data-reveal>
            <span class="orb-kicker">Simulador de órbita</span>
            <h2>Quanto tempo até a sua <span class="hl">próxima conquista</span>?</h2>
            <p>Escolha uma meta e quanto quer guardar por mês. O foguete mostra o caminho; o plano de compras do Orbitus cuida do resto.</p>
          </div>
          <LandingSimulator />
        </div>
      </section>

      <!-- Bot -->
      <section id="bot">
        <div class="wrap bot-grid">
          <div data-reveal>
            <span class="orb-kicker">Orbitus no Telegram</span>
            <h2 class="bot-title">Suas finanças <span class="hl">a uma mensagem</span> de distância.</h2>
            <p class="bot-lead">
              Consulte o resumo do mês, registre uma despesa ou dê baixa numa conta sem abrir o app.
              Tudo que grava pede confirmação antes.
            </p>
            <div class="cmds">
              <div class="cmd"><code>/resumo</code><span>Receitas, despesas, resultado e saldo nos bancos.</span></div>
              <div class="cmd"><code>/contas</code><span>Vencidas, próximos 7 dias, a pagar e a receber.</span></div>
              <div class="cmd"><code>/nova</code><span>Despesa ou receita, parcelada, recorrente ou no cartão.</span></div>
              <div class="cmd"><code>/cartoes</code><span>Fechamento, vencimento e próximas faturas.</span></div>
            </div>
          </div>
          <LandingBotChat @confirmed="heroSky?.burst(2)" />
        </div>
      </section>

      <!-- Segurança -->
      <section id="seguranca" class="alt">
        <div class="wrap">
          <div class="sec-head center" data-reveal>
            <span class="orb-kicker">Escudo térmico</span>
            <h2>Segurança de <span class="hl-p">nave espacial</span>.</h2>
            <p>Seus dados ficam só com você. Cada consulta é filtrada pela sua conta, e cada ação importante pede confirmação.</p>
          </div>
          <div class="sec-grid">
            <article
              v-for="(f, i) in SECURITY"
              :key="f.title"
              v-tilt="6"
              class="orb-card"
              :style="{ '--accent': f.accent }"
              data-reveal
              :data-delay="i * 90"
            >
              <span class="orb-icon"><LandingIcon :name="f.icon" /></span>
              <h3>{{ f.title }}</h3>
              <p>{{ f.text }}</p>
            </article>
          </div>
        </div>
      </section>

      <!-- Passos -->
      <section>
        <div class="wrap">
          <div class="sec-head center" data-reveal>
            <span class="orb-kicker">Contagem regressiva</span>
            <h2>Decole em <span class="hl">três passos</span>.</h2>
          </div>
          <div class="steps" data-reveal>
            <div class="steps-line" aria-hidden="true"><i></i></div>
            <div class="step"><div class="step-num">3</div><div><h3>Crie sua conta</h3><p>Com e-mail ou em um clique com o Google.</p></div></div>
            <div class="step"><div class="step-num">2</div><div><h3>Cadastre bancos e cartões</h3><p>Informe saldos, dias de fechamento e vencimento.</p></div></div>
            <div class="step"><div class="step-num">1</div><div><h3>Lance suas contas</h3><p>Simples, parceladas ou recorrentes. O painel faz as contas por você.</p></div></div>
          </div>
        </div>
      </section>

      <!-- CTA -->
      <section class="cta">
        <div class="wrap">
          <div class="cta-box" data-reveal="zoom">
            <StarSky ref="ctaSky" class="cta-sky" :density="4200" :parallax="20" />
            <div>
              <h2>Organize hoje para <span class="hl">conquistar amanhã</span>.</h2>
              <p>Seu universo financeiro em boas mãos. Grátis para começar.</p>
              <div class="hero-ctas">
                <RouterLink v-magnetic="0.2" class="orb-btn" :to="{ name: 'registrar' }" @mouseenter="launch">
                  Decolar agora <LandingIcon name="arrow" />
                </RouterLink>
                <RouterLink class="orb-btn orb-btn--ghost" :to="{ name: 'login' }">Já tenho conta</RouterLink>
              </div>
            </div>
            <div class="launchpad" :class="{ launching }" aria-hidden="true" @click="launch">
              <div class="smoke"></div>
              <svg class="rocket" viewBox="0 0 120 220">
                <path class="flame" d="M44 170 L76 170 L60 218Z" fill="#ffb020" />
                <path class="flame" d="M50 170 L70 170 L60 200Z" fill="#ff5470" />
                <path d="M60 4 C92 30 100 80 96 150 L24 150 C20 80 28 30 60 4Z" fill="#f4f5fc" stroke="#c9cde3" stroke-width="3" />
                <path d="M24 110 L4 160 L28 150Z M96 110 L116 160 L92 150Z" fill="#6c5ce7" />
                <rect x="34" y="148" width="52" height="22" rx="8" fill="#6c5ce7" />
                <circle cx="60" cy="72" r="20" fill="#0b1020" stroke="#6c5ce7" stroke-width="6" />
                <circle cx="54" cy="66" r="5" fill="#ffffff" opacity=".5" />
              </svg>
            </div>
          </div>
        </div>
      </section>
    </main>

    <footer class="footer">
      <div class="wrap footer-bar">
        <span class="wordmark" role="img" aria-label="Orbitus">Orb<span class="wm-i">ı<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 0l3 9 9 3-9 3-3 9-3-9-9-3 9-3z" /></svg></span>tus</span>
        <nav aria-label="Rodapé">
          <a href="#funcionalidades" @click.prevent="go('funcionalidades')">Funcionalidades</a>
          <a href="#bot" @click.prevent="go('bot')">Bot no Telegram</a>
          <a href="#seguranca" @click.prevent="go('seguranca')">Segurança</a>
          <RouterLink to="/documentacao">Documentação</RouterLink>
        </nav>
        <small>© {{ new Date().getFullYear() }} Orbitus · Suas finanças. Seu universo.</small>
      </div>
    </footer>
  </div>
</template>

<style lang="scss" src="./landing.scss"></style>
