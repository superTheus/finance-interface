<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import DocCode from './DocCode.vue';
import DocCallout from './DocCallout.vue';

defineProps<{ standalone?: boolean }>();

const route = useRoute();
const router = useRouter();
const apiBase = (import.meta.env.VITE_API_BASE_URL || 'https://SEU-SERVIDOR/orbitus/back').replace(/\/$/, '');
const llmsUrl = `${import.meta.env.BASE_URL}llms.txt`;

type Tab = 'manual' | 'ia';
const tab = ref<Tab>(route.query.versao === 'ia' ? 'ia' : 'manual');
const search = ref('');
const activeId = ref('inicio');

const sections = [
  { id: 'inicio', title: 'Primeiros passos', icon: 'pi-flag', group: 'Começando', keywords: 'login entrar cadastro registrar google conta senha sair sessão tema escuro claro celular' },
  { id: 'conceitos', title: 'Conceitos essenciais', icon: 'pi-compass', group: 'Começando', keywords: 'glossário conta bancária baixa parcial estorno fatura reserva horizonte resultado período pendente pago' },
  { id: 'primeiro-mes', title: 'Configure seu 1º mês', icon: 'pi-list-check', group: 'Começando', keywords: 'roteiro tutorial começar configurar organizar' },
  { id: 'dashboard', title: 'Dashboard', icon: 'pi-chart-line', group: 'Telas', keywords: 'indicadores gráfico receitas despesas resultado mensal pago pendente consumo categoria período' },
  { id: 'contas', title: 'Contas (receitas e despesas)', icon: 'pi-wallet', group: 'Telas', keywords: 'nova conta parcela parcelada recorrente frequente dar baixa desfazer filtro excluir editar pagamento parcial' },
  { id: 'bancos', title: 'Contas bancárias', icon: 'pi-building-columns', group: 'Telas', keywords: 'saldo principal transferir transferência ajuste banco' },
  { id: 'cartoes', title: 'Cartões e faturas', icon: 'pi-credit-card', group: 'Telas', keywords: 'cartão crédito fatura fechamento vencimento parcelas ciclo compra ajuste juros' },
  { id: 'categorias', title: 'Categorias', icon: 'pi-tags', group: 'Telas', keywords: 'categoria cor ícone inativar ativar tipo ambos' },
  { id: 'contatos', title: 'Contatos', icon: 'pi-users', group: 'Telas', keywords: 'contato pessoa fornecedor cliente chave pix email telefone associar' },
  { id: 'plano', title: 'Plano de compras', icon: 'pi-shopping-cart', group: 'Telas', keywords: 'desejo item opção loja frete projeção reserva horizonte comprar prioridade data segura' },
  { id: 'perfil', title: 'Perfil e segurança', icon: 'pi-user', group: 'Telas', keywords: 'foto nome email senha token acesso externo revogar' },
  { id: 'receitas', title: 'Receitas práticas', icon: 'pi-book', group: 'Guias', keywords: 'exemplo cenário salário aluguel cartão fatura juros transferência compra planejada passo a passo' },
  { id: 'api', title: 'API e integrações', icon: 'pi-code', group: 'Guias', keywords: 'api token curl integração bearer endpoint json filtro listar criar automação python javascript' },
  { id: 'faq', title: 'Dúvidas frequentes', icon: 'pi-question-circle', group: 'Guias', keywords: 'problema erro não consigo faq dúvida' },
] as const;

const groups = ['Começando', 'Telas', 'Guias'] as const;

function normalize(value: string): string {
  return value.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

const matches = computed(() => {
  const term = normalize(search.value.trim());
  if (!term) return new Set<string>(sections.map((section) => section.id));
  return new Set<string>(sections
    .filter((section) => normalize(`${section.title} ${section.keywords}`).includes(term))
    .map((section) => section.id));
});

const visible = (id: string): boolean => matches.value.has(id);

function goTo(id: string): void {
  search.value = '';
  nextTick(() => {
    document.getElementById(`doc-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    activeId.value = id;
  });
}

watch(tab, (value) => {
  router.replace({ query: { ...route.query, versao: value === 'ia' ? 'ia' : undefined } });
  if (value === 'ia') loadLlms();
});

let observer: IntersectionObserver | null = null;
onMounted(() => {
  if (tab.value === 'ia') loadLlms();
  if (typeof IntersectionObserver === 'undefined') return;
  observer = new IntersectionObserver((entries) => {
    const entry = entries.filter((item) => item.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
    if (entry) activeId.value = entry.target.id.replace('doc-', '');
  }, { rootMargin: '-10% 0px -70% 0px' });
  document.querySelectorAll('.doc-section').forEach((element) => observer?.observe(element));
});

// Versão para IA
const llms = ref('');
const llmsError = ref('');
const llmsCopied = ref(false);

async function loadLlms(): Promise<void> {
  if (llms.value) return;
  llmsError.value = '';
  try {
    const response = await fetch(llmsUrl);
    if (!response.ok) throw new Error(String(response.status));
    llms.value = await response.text();
  } catch {
    llmsError.value = 'Não foi possível carregar a versão para IA. Abra o arquivo pelo link acima.';
  }
}

async function copyLlms(): Promise<void> {
  await loadLlms();
  try {
    await navigator.clipboard.writeText(llms.value);
    llmsCopied.value = true;
    setTimeout(() => { llmsCopied.value = false; }, 2000);
  } catch {
    llmsCopied.value = false;
  }
}

function downloadLlms(): void {
  const blob = new Blob([llms.value], { type: 'text/markdown;charset=utf-8' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = 'orbitus-documentacao-ia.md';
  link.click();
  URL.revokeObjectURL(link.href);
}

const assistantPrompt = `Você é um assistente do Orbitus, meu app de finanças pessoais.
Use SOMENTE a documentação abaixo como fonte. Se algo não estiver nela, diga que não sabe.
Responda em português, com passos numerados e usando os nomes exatos dos botões.

<documentacao>
(cole aqui o conteúdo de llms.txt)
</documentacao>

Minha pergunta: como lanço uma compra de R$ 1.200 em 6x no cartão e vejo em quais faturas ela caiu?`;

const curlSetup = `API=${apiBase}
TOKEN=orb_xxxxxxxx_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx`;

const curlProfile = `curl -s -H "Authorization: Bearer $TOKEN" "$API/private/perfil"`;

const curlListBills = `curl -s -X POST "$API/private/contas/listar" \\
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \\
  -d '{
    "filter": {
      "tipo": "D",
      "status": "PE",
      "vencimento": { "BETWEEN": ["2026-12-01", "2026-12-31"] }
    },
    "order": { "cols": ["vencimento"], "direction": "ASC" },
    "limit": 50
  }'`;

const curlCreateBill = `curl -s -X POST "$API/private/contas/criar" \\
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \\
  -H "Idempotency-Key: mercado-2026-12-01" \\
  -d '{"titulo":"Mercado","valor":"312.40","tipo":"D","vencimento":"2026-12-01","id_categoria":12}'`;

const curlPay = `curl -s -X PUT "$API/private/contas/atualizar/123" \\
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \\
  -d '{"status":"PA","valor_pago":"312.40","data_pagamento":"2026-12-01","id_conta_bancaria":4,"id_forma_pagamento":1}'`;

const curlSummary = `curl -s -X POST "$API/private/resumos/geral" \\
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \\
  -d '{"inicio":"2026-12-01","fim":"2026-12-31","base":"caixa"}'`;

const curlForms = `curl -s "$API/payments-forms"`;

const jsExample = `const API = '${apiBase}';
const TOKEN = process.env.ORBITUS_TOKEN; // nunca deixe o token no código

async function orbitus(path, body) {
  const response = await fetch(API + path, {
    method: body ? 'POST' : 'GET',
    headers: { Authorization: \`Bearer \${TOKEN}\`, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await response.json();
  if (!response.ok) throw new Error(\`\${response.status}: \${data.message}\`);
  return data;
}

const resumo = await orbitus('/private/resumos/geral', { inicio: '2026-12-01', fim: '2026-12-31' });
console.log('Resultado do mês:', resumo.resultado_periodo);`;

const pythonExample = `import os, requests

API = "${apiBase}"
HEADERS = {"Authorization": f"Bearer {os.environ['ORBITUS_TOKEN']}"}

r = requests.post(f"{API}/private/contas-bancarias/listar", json={}, headers=HEADERS, timeout=10)
r.raise_for_status()
for banco in r.json()["data"]:
    print(f"{banco['descricao']}: R$ {float(banco['saldo']):.2f}")`;

const filterExample = `{
  "filter": {
    "titulo": { "LIKE": "luz" },
    "id_categoria": { "IN": [3, 7] },
    "valor": { "OPERATOR": ">=", "VALUE": 100 },
    "data_pagamento": { "IS NULL": true }
  },
  "limit": 20,
  "offset": 0,
  "order": { "cols": ["vencimento", "id"], "direction": "DESC" },
  "includes": { "categorias": true }
}`;

const errorExample = `HTTP/1.1 422 Unprocessable Entity
{"message": "O valor pago não pode exceder o valor da conta."}`;
</script>

<template>
  <div :class="['docs', { 'docs--standalone': standalone }]">
    <header class="docs-hero orbit-panel">
      <div class="docs-hero__text">
        <span class="docs-eyebrow"><i class="pi pi-book" aria-hidden="true"></i> Central de ajuda</span>
        <h1>Documentação do Orbitus</h1>
        <p>Aprenda a organizar receitas, despesas, bancos, cartões e compras planejadas — com exemplos práticos, receitas passo a passo e a referência completa da API para integrações.</p>
      </div>
      <div class="docs-tabs" role="tablist" aria-label="Versão da documentação">
        <button type="button" role="tab" :aria-selected="tab === 'manual'" :class="{ active: tab === 'manual' }" @click="tab = 'manual'">
          <i class="pi pi-user" aria-hidden="true"></i> Manual
        </button>
        <button type="button" role="tab" :aria-selected="tab === 'ia'" :class="{ active: tab === 'ia' }" @click="tab = 'ia'">
          <i class="pi pi-sparkles" aria-hidden="true"></i> Versão para IA
        </button>
      </div>
    </header>

    <!-- ===================== VERSÃO PARA IA ===================== -->
    <section v-if="tab === 'ia'" class="docs-ai orbit-panel" aria-labelledby="ai-title">
      <h2 id="ai-title">Versão compatível com IA</h2>
      <p>
        Um único arquivo Markdown, denso e sem ambiguidade, com glossário, regras de negócio, fluxos de tela e todos os
        contratos da API. Foi feito para ser colado em assistentes (ChatGPT, Claude, Gemini…), usado como base de
        conhecimento de um agente ou lido por ferramentas que seguem a convenção <code>llms.txt</code>.
      </p>
      <div class="docs-ai__actions">
        <Button :label="llmsCopied ? 'Copiado!' : 'Copiar tudo'" :icon="llmsCopied ? 'pi pi-check' : 'pi pi-copy'" @click="copyLlms" />
        <Button label="Baixar .md" icon="pi pi-download" severity="secondary" :disabled="!llms" @click="downloadLlms" />
        <a class="p-button p-button-text docs-link-button" :href="llmsUrl" target="_blank" rel="noopener">
          <i class="pi pi-external-link" aria-hidden="true"></i> Abrir llms.txt
        </a>
      </div>

      <div class="docs-ai__grid">
        <div class="docs-mini-card">
          <i class="pi pi-comments" aria-hidden="true"></i>
          <strong>Em um chat</strong>
          <span>Copie tudo e cole antes da sua pergunta. O assistente passa a responder com os nomes reais das telas e botões.</span>
        </div>
        <div class="docs-mini-card">
          <i class="pi pi-microchip-ai" aria-hidden="true"></i>
          <strong>Em um agente</strong>
          <span>Use o arquivo como instrução de sistema e dê ao agente um token de acesso externo para ele consultar e lançar dados pela API.</span>
        </div>
        <div class="docs-mini-card">
          <i class="pi pi-link" aria-hidden="true"></i>
          <strong>Por URL</strong>
          <span>Ferramentas compatíveis podem ler diretamente <code>{{ llmsUrl }}</code> no endereço deste app.</span>
        </div>
      </div>

      <DocCode title="Prompt pronto para seu assistente" lang="text" :code="assistantPrompt" />

      <DocCallout type="danger" title="Nunca cole seu token em um chat público">
        O arquivo não contém nenhum dado seu. Se for dar acesso à API para um agente, configure o token como segredo
        (variável de ambiente) e revogue-o no Perfil quando não precisar mais.
      </DocCallout>

      <h3>Conteúdo do arquivo</h3>
      <p v-if="llmsError" class="docs-error">{{ llmsError }}</p>
      <pre v-else class="docs-ai__preview" tabindex="0" aria-label="Conteúdo da versão para IA">{{ llms || 'Carregando...' }}</pre>
    </section>

    <!-- ===================== MANUAL ===================== -->
    <div v-else class="docs-layout">
      <aside class="docs-nav orbit-panel" aria-label="Seções da documentação">
        <span class="p-input-icon-left docs-search">
          <i class="pi pi-search" aria-hidden="true"></i>
          <InputText v-model="search" placeholder="Buscar no manual" aria-label="Buscar no manual" class="w-full" />
        </span>
        <nav>
          <template v-for="group in groups" :key="group">
            <span class="docs-nav__group">{{ group }}</span>
            <a v-for="section in sections.filter((item) => item.group === group && visible(item.id))" :key="section.id"
              :href="`#doc-${section.id}`" :class="{ active: activeId === section.id }"
              @click.prevent="goTo(section.id)">
              <i :class="['pi', section.icon]" aria-hidden="true"></i>{{ section.title }}
            </a>
          </template>
          <p v-if="!matches.size" class="docs-nav__empty">Nada encontrado para “{{ search }}”.</p>
        </nav>
      </aside>

      <article class="docs-content">
        <!-- PRIMEIROS PASSOS -->
        <section v-show="visible('inicio')" id="doc-inicio" class="doc-section orbit-panel">
          <h2><i class="pi pi-flag" aria-hidden="true"></i> Primeiros passos</h2>
          <p>O Orbitus funciona no navegador do computador e do celular. Para começar:</p>
          <ol class="docs-steps">
            <li><strong>Crie sua conta</strong> em <em>Registre-se</em>: nome, email e uma senha de 8 a 72 caracteres (repita na confirmação). Ou clique em <strong>Entrar com Google</strong> — na primeira vez a conta é criada automaticamente.</li>
            <li><strong>Entre</strong> com email e senha ou com o Google. Você cai direto no <strong>Dashboard</strong>.</li>
            <li><strong>Navegue</strong> pelo menu lateral (no celular, pelo botão <i class="pi pi-bars" aria-label="menu"></i> no topo): Dashboard, Contas, Contas Bancárias, Cartões de crédito, Categorias, Contatos e Plano de compras. Seu perfil fica no cartão com sua foto, no rodapé do menu.</li>
            <li><strong>Saia</strong> pelo botão <em>Sair</em>. A sessão também termina ao fechar o navegador.</li>
          </ol>
          <DocCallout type="tip" title="Tema claro ou escuro">
            Use o botão <i class="pi pi-sun" aria-hidden="true"></i>/<i class="pi pi-moon" aria-hidden="true"></i> no topo
            ou a engrenagem <em>Configurações</em>. A escolha fica salva neste navegador.
          </DocCallout>
          <DocCallout type="warn" title="Email cadastrado com senha">
            Se você criou a conta com email e senha, entre sempre com email e senha. O botão do Google é para contas
            criadas pelo Google.
          </DocCallout>
        </section>

        <!-- CONCEITOS -->
        <section v-show="visible('conceitos')" id="doc-conceitos" class="doc-section orbit-panel">
          <h2><i class="pi pi-compass" aria-hidden="true"></i> Conceitos essenciais</h2>
          <p>Entender estes termos evita 90% das dúvidas:</p>
          <dl class="docs-glossary">
            <div><dt>Conta</dt><dd>Um lançamento: uma <strong>despesa</strong> (algo a pagar) ou uma <strong>receita</strong> (algo a receber). Ex.: “Aluguel”, “Salário”.</dd></div>
            <div><dt>Conta bancária</dt><dd>Onde o dinheiro está: banco, carteira, poupança. Tem um <strong>saldo</strong>. Uma delas pode ser a <strong>principal</strong> (vem selecionada nos pagamentos e aparece no Dashboard).</dd></div>
            <div><dt>Pendente × Pago</dt><dd>Toda conta nasce pendente ou paga. Pagar/receber uma pendente chama-se <strong>dar baixa</strong>.</dd></div>
            <div><dt>Dar baixa</dt><dd>Registra o pagamento: escolhe a conta bancária, o valor e a data. O saldo do banco muda na hora (receita soma, despesa subtrai).</dd></div>
            <div><dt>Baixa parcial</dt><dd>Pagar menos do que o valor. O restante vira uma nova conta “Saldo restante: …” com o <strong>mesmo vencimento</strong>.</dd></div>
            <div><dt>Desfazer baixa</dt><dd>Volta a conta para pendente e devolve exatamente o valor ao mesmo banco.</dd></div>
            <div><dt>Parcelada × Frequente</dt><dd><strong>Parcelada</strong> divide o valor total em N meses (R$ 1.000 em 4x = 4 × R$ 250). <strong>Frequente</strong> repete o mesmo valor por N meses (R$ 100 por 12 meses).</dd></div>
            <div><dt>Compra no cartão × Fatura</dt><dd>A compra registra o gasto e sua categoria; a <strong>fatura</strong> é gerada automaticamente por cartão e mês e é o que você paga. Nos totais só a fatura conta — assim nada é contado duas vezes.</dd></div>
            <div><dt>Resultado do período</dt><dd>Receitas − despesas do período. <strong>Não</strong> é o saldo dos bancos.</dd></div>
            <div><dt>Reserva mínima</dt><dd>Um piso de saldo que o Plano de compras protege. Não é uma despesa e não se acumula.</dd></div>
          </dl>
        </section>

        <!-- PRIMEIRO MÊS -->
        <section v-show="visible('primeiro-mes')" id="doc-primeiro-mes" class="doc-section orbit-panel">
          <h2><i class="pi pi-list-check" aria-hidden="true"></i> Configure seu primeiro mês (15 minutos)</h2>
          <p>Siga esta ordem — cada passo usa o anterior:</p>
          <ol class="docs-timeline">
            <li><strong>Contas Bancárias → Nova conta</strong>: cadastre cada banco/carteira com o <em>Saldo inicial</em> de hoje. Marque a que você mais usa como <em>Conta Principal</em>.</li>
            <li><strong>Cartões de crédito → Novo cartão</strong>: nome, dia de fechamento, dia de vencimento e parcelamento máximo.</li>
            <li><strong>Categorias → Nova categoria</strong>: crie as suas (Mercado, Moradia, Transporte, Salário…). Use “Ambos” para categorias que servem a receitas e despesas.</li>
            <li><strong>Contas → Nova conta</strong>: lance as contas fixas como <em>Frequente</em> (aluguel, internet, salário) e as compras parceladas como <em>Parcelada</em>.</li>
            <li><strong>Plano de compras → Reserva e horizonte</strong>: defina quanto quer manter sempre guardado.</li>
            <li><strong>Dashboard</strong>: confira o resultado do mês e o consumo por categoria.</li>
          </ol>
          <DocCallout type="tip">Daqui em diante, a rotina é só: lançar o que surgir e <strong>dar baixa</strong> quando pagar ou receber.</DocCallout>
        </section>

        <!-- DASHBOARD -->
        <section v-show="visible('dashboard')" id="doc-dashboard" class="doc-section orbit-panel">
          <h2><i class="pi pi-chart-line" aria-hidden="true"></i> Dashboard</h2>
          <p>Visão do mês escolhido no seletor do topo (padrão: mês atual).</p>
          <div class="docs-table-wrap">
            <table class="docs-table">
              <thead><tr><th>Bloco</th><th>O que mostra</th></tr></thead>
              <tbody>
                <tr><td>Resultado do período</td><td>Receitas − despesas do mês, pelo vencimento (inclui as já pagas). Verde se positivo, vermelho se negativo.</td></tr>
                <tr><td>Receitas / Despesas</td><td>Totais do mês.</td></tr>
                <tr><td>Conta principal</td><td>Saldo atual da conta bancária marcada como principal.</td></tr>
                <tr><td>Receitas x despesas</td><td>Barras por mês. Botão <em>Período</em>: ano inteiro, desde um mês, desde uma data ou personalizado.</td></tr>
                <tr><td>Resumo do período</td><td>Total, pendente e pago de despesas e receitas, com quantidades.</td></tr>
                <tr><td>Resultado mensal</td><td>Linha com o resultado de cada mês do ano atual.</td></tr>
                <tr><td>Pago x pendente</td><td>Rosca de despesas ou receitas do mês.</td></tr>
                <tr><td>Consumo por categoria</td><td><em>Realizado</em> (o que já foi gasto) ou <em>Previsto</em> (o que ainda vence): total, maior categoria, “sem categoria”, média e comparação com o período anterior.</td></tr>
              </tbody>
            </table>
          </div>
          <DocCallout title="Por que compras no cartão aparecem no consumo mas não nos totais?">
            No consumo por categoria, a compra conta na data em que foi feita e com sua categoria (você vê onde gastou).
            Nos totais, conta a fatura no vencimento (você vê quando o dinheiro sai).
          </DocCallout>
        </section>

        <!-- CONTAS -->
        <section v-show="visible('contas')" id="doc-contas" class="doc-section orbit-panel">
          <h2><i class="pi pi-wallet" aria-hidden="true"></i> Contas (receitas e despesas)</h2>
          <p>O coração do sistema. No topo ficam os totais do período (resultado, despesas, receitas, falta pagar e falta receber) e abaixo a lista, com 10 contas por página (mude em <em>Por página</em>).</p>

          <h3>Criar uma conta — “Nova conta”</h3>
          <ol class="docs-steps">
            <li><strong>Dados iniciais</strong>: Tipo (Despesa/Receita), Categoria (opcional), Contato (opcional), Título (até 100 caracteres), Valor, Data de vencimento, Forma de pagamento (opcional) e Descrição.</li>
            <li><strong>Parcelas</strong>: responda <em>Conta Parcelada?</em> (divide o valor) ou <em>Conta Frequente?</em> (repete o valor). De 2 a 120 meses. Contas em série são criadas pendentes.</li>
            <li><strong>Pagamento</strong>: deixe <em>Pendente</em> ou marque <em>Pago</em> informando valor pago, forma, conta bancária e data.</li>
          </ol>
          <h3>Alterar ou excluir uma série de uma vez</h3>
          <p>Ao salvar a edição de uma conta parcelada ou frequente, o Orbitus pergunta se a mudança vale <strong>somente para essa</strong>, para <strong>essa e as próximas</strong>, <strong>essa e as anteriores</strong> ou <strong>todas</strong>. Só o que você mudou é aplicado às outras. Um novo vencimento mantém cada conta no seu mês, e contas já pagas recebem apenas título, descrição, categoria e contato.</p>
          <p>Ao <strong>Excluir</strong>, aparecem as mesmas opções. As outras contas já pagas são mantidas; para excluir uma delas, faça isso individualmente.</p>
          <DocCallout type="warn">Parcelamento e recorrência não podem ser alterados depois. Se errar, exclua as ocorrências e crie de novo.</DocCallout>

          <h3>Filtrar</h3>
          <p>Acima da lista, alterne entre <strong>Todas</strong>, <strong>Receitas</strong> e <strong>Despesas</strong>. O botão <strong>Filtrar</strong> abre: busca por título/descrição, categorias, contatos, período (mês atual, próximo mês, por mês ou por datas — sempre pelo vencimento) e status. Os filtros ativos viram etiquetas que você remove com um clique. Busca, categoria, contato, tipo e status afetam só a lista; os totais seguem o período.</p>

          <h3>Ações de cada conta (menu “Opções”)</h3>
          <div class="docs-table-wrap">
            <table class="docs-table">
              <thead><tr><th>Ação</th><th>Quando usar</th></tr></thead>
              <tbody>
                <tr><td><strong>Dar baixa</strong></td><td>Pagou ou recebeu. Informe valor (até o valor em aberto), forma de pagamento, conta bancária e data (pode ser futura; o saldo do banco muda na hora da baixa).</td></tr>
                <tr><td><strong>Desfazer baixa</strong></td><td>Lançou o pagamento errado. O saldo do banco é devolvido.</td></tr>
                <tr><td><strong>Editar</strong></td><td>Corrigir dados. Em conta paga, só título, descrição, categoria e contato — para o resto, desfaça a baixa antes.</td></tr>
                <tr><td><strong>Excluir</strong></td><td>Remove a conta (se estiver paga, o pagamento é desfeito antes). Faturas não podem ser excluídas.</td></tr>
                <tr><td><strong>Retirar do cartão</strong></td><td>Em compras no cartão pendentes: desfaz o lançamento no cartão e recalcula a fatura.</td></tr>
              </tbody>
            </table>
          </div>
          <DocCallout type="tip" title="Pagamento parcial">
            Conta de R$ 500, pagou R$ 200? Dê baixa com R$ 200. Surge “Saldo restante: …” de R$ 300, pendente, no mesmo vencimento.
          </DocCallout>
        </section>

        <!-- BANCOS -->
        <section v-show="visible('bancos')" id="doc-bancos" class="doc-section orbit-panel">
          <h2><i class="pi pi-building-columns" aria-hidden="true"></i> Contas bancárias</h2>
          <ul class="docs-list">
            <li><strong>Nova conta</strong>: descrição, saldo inicial (pode ser negativo) e se é a <em>Conta Principal</em>.</li>
            <li><strong>Editar</strong>: mudar o <em>Saldo atual</em> registra um <strong>ajuste</strong> com a diferença — use para conciliar com o extrato.</li>
            <li><strong>Transferir saldo</strong>: escolha destino e valor (até o saldo da origem). Exige ao menos duas contas.</li>
            <li><strong>Excluir</strong>: só é possível quando não há pagamentos ativos vinculados; desfaça as baixas antes.</li>
          </ul>
          <DocCallout type="warn">Marcar uma conta como principal não desmarca as outras. Mantenha apenas uma marcada.</DocCallout>
        </section>

        <!-- CARTÕES -->
        <section v-show="visible('cartoes')" id="doc-cartoes" class="doc-section orbit-panel">
          <h2><i class="pi pi-credit-card" aria-hidden="true"></i> Cartões de crédito e faturas</h2>
          <p>Cadastre o cartão com <strong>dia de fechamento</strong>, <strong>dia de vencimento</strong> (1 a 31) e <strong>parcelamento máximo</strong> (1 a 120, padrão 12).</p>
          <h3>Lançar uma compra</h3>
          <p>Em <em>Contas → Nova conta</em>, escolha Despesa e a forma <strong>CARTÃO DE CRÉDITO</strong>. Selecione o cartão, as parcelas e a data da compra e clique em <strong>Criar compra no cartão</strong>. Para assinaturas, responda <em>Repetir todo mês?</em> com Sim e informe os meses: cada mês vira uma compra na sua fatura. Também dá para mandar uma despesa existente para o cartão escolhendo o cartão no <em>Dar baixa</em>.</p>
          <h3>Como a fatura é calculada</h3>
          <ul class="docs-list">
            <li>Compras <strong>até o dia de fechamento</strong> (inclusive) entram na fatura daquele mês; depois disso, na do mês seguinte.</li>
            <li>Cada parcela cai em uma fatura seguinte. Centavos que sobram vão para a última parcela.</li>
            <li>Se o dia de vencimento for menor ou igual ao de fechamento, a fatura vence no mês seguinte.</li>
            <li>Dias 29, 30 e 31 viram o último dia em meses mais curtos.</li>
          </ul>
          <div class="docs-example">
            <strong>Exemplo</strong>
            <p>Cartão com fechamento dia 25 e vencimento dia 5. Compra de R$ 900 em 3x em 26/11:</p>
            <ul>
              <li>Passou do fechamento de novembro → primeira parcela no ciclo de dezembro.</li>
              <li>Faturas: dezembro (vence 05/01), janeiro (vence 05/02) e fevereiro (vence 05/03), R$ 300 cada.</li>
            </ul>
          </div>
          <h3>Pagar a fatura</h3>
          <p>A fatura aparece em <em>Contas</em> com a etiqueta “Fatura”. Use <strong>Dar baixa</strong> com o valor efetivamente pago (pode ser parcial). Teve juros, desconto ou tarifa? <strong>Edite o valor</strong> da fatura: a diferença fica guardada como ajuste e continua valendo mesmo se novas compras entrarem.</p>
          <DocCallout type="info">Para excluir um cartão, primeiro remova ou retire do cartão as compras vinculadas.</DocCallout>
        </section>

        <!-- CATEGORIAS -->
        <section v-show="visible('categorias')" id="doc-categorias" class="doc-section orbit-panel">
          <h2><i class="pi pi-tags" aria-hidden="true"></i> Categorias</h2>
          <ul class="docs-list">
            <li>Campos: nome (único, até 100), descrição, tipo (<em>Despesa</em>, <em>Receita</em> ou <em>Ambos</em>), situação, cor e ícone.</li>
            <li>Despesas aceitam categorias de Despesa ou Ambos; receitas, de Receita ou Ambos.</li>
            <li><strong>Inativar</strong> (ícone de olho) esconde a categoria de novos lançamentos sem alterar os antigos.</li>
            <li><strong>Excluir</strong> uma categoria em uso apenas a inativa — seu histórico fica intacto.</li>
            <li>A categoria “Fatura cartão de crédito” é criada automaticamente para as faturas.</li>
          </ul>
        </section>

        <!-- CONTATOS -->
        <section v-show="visible('contatos')" id="doc-contatos" class="doc-section orbit-panel">
          <h2><i class="pi pi-users" aria-hidden="true"></i> Contatos</h2>
          <ul class="docs-list">
            <li>Só o <strong>nome</strong> é obrigatório. Email, telefone e chave Pix são opcionais.</li>
            <li>A chave Pix é informada junto com o tipo: CPF, CNPJ, Email, Telefone ou Chave aleatória.</li>
            <li>Para associar a uma conta, escolha o contato em <em>Contas → Nova conta</em> ou em <em>Editar</em>. Em contas parceladas ou frequentes, ele vale para todas as ocorrências criadas.</li>
            <li><strong>Excluir</strong> um contato mantém as contas dele, que ficam sem contato.</li>
          </ul>
        </section>

        <!-- PLANO -->
        <section v-show="visible('plano')" id="doc-plano" class="doc-section orbit-panel">
          <h2><i class="pi pi-shopping-cart" aria-hidden="true"></i> Plano de compras</h2>
          <p>Liste o que você quer comprar e o Orbitus diz <strong>quando é seguro comprar</strong> sem furar sua reserva, considerando seus saldos e todas as contas pendentes.</p>
          <h3>1. Defina a reserva e o horizonte</h3>
          <p><strong>Reserva e horizonte</strong>: <em>Reserva mínima</em> (piso de saldo protegido), <em>Proteger reserva</em> (desligue só para simular) e <em>Horizonte mínimo</em> de 3, 6 ou 12 meses — estendido automaticamente até a última conta pendente.</p>
          <h3>2. Adicione itens</h3>
          <p><strong>Novo item</strong>: nome, classificação, prioridade (Alta, Média, Baixa), data desejada e <strong>opções de compra</strong> (loja, link, valor, frete, disponível). Sem opções, informe o valor mínimo manualmente.</p>
          <h3>3. Leia a previsão</h3>
          <ul class="docs-list">
            <li><strong>Pode comprar agora</strong>: o saldo continua acima da reserva até o fim do horizonte.</li>
            <li><strong>Data</strong>: primeiro dia em que a compra fica segura.</li>
            <li><strong>Sem previsão</strong>: não cabe no horizonte analisado.</li>
          </ul>
          <p>Em <strong>Ver detalhes</strong>, alterne entre <em>Plano completo</em> (considera os itens de maior prioridade antes deste) e <em>Individual</em> (o item sozinho), veja saldos antes/depois e a linha do tempo.</p>
          <h3>4. Marque como comprado</h3>
          <p>Informe data, valor pago e opção escolhida. Com <strong>Criar despesa financeira</strong> ligado, o Orbitus lança a despesa já paga e debita o banco — ou, se for no cartão, distribui nas faturas.</p>
          <DocCallout type="tip" title="Como a projeção pensa">
            Despesas vencidas contam hoje; receitas vencidas são ignoradas até você confirmar; receitas de hoje só contam a partir
            de amanhã. Assim, dinheiro que ainda não entrou nunca libera uma compra.
          </DocCallout>
        </section>

        <!-- PERFIL -->
        <section v-show="visible('perfil')" id="doc-perfil" class="doc-section orbit-panel">
          <h2><i class="pi pi-user" aria-hidden="true"></i> Perfil e segurança</h2>
          <ul class="docs-list">
            <li><strong>Trocar foto</strong>: JPG, PNG ou WebP até 5 MB, com ajuste de enquadramento e zoom.</li>
            <li><strong>Dados da conta</strong>: nome e email.</li>
            <li><strong>Alterar senha</strong>: nova senha (8 a 72) e confirmação.</li>
            <li><strong>Tokens de acesso externo</strong>: chaves para planilhas, ERPs e automações acessarem seus dados pela API (veja <a href="#doc-api" @click.prevent="goTo('api')">API e integrações</a>).</li>
          </ul>
        </section>

        <!-- RECEITAS -->
        <section v-show="visible('receitas')" id="doc-receitas" class="doc-section orbit-panel">
          <h2><i class="pi pi-book" aria-hidden="true"></i> Receitas práticas</h2>
          <div class="docs-recipes">
            <details open>
              <summary>Recebi meu salário</summary>
              <ol><li>Se o salário já está lançado como <em>Frequente</em>: Contas → Opções → <strong>Dar baixa</strong>, escolha o banco e a data.</li><li>Se não: Nova conta → Receita, “Salário”, valor, vencimento → Frequente: 12 meses → Finalizar. Depois dê baixa no mês atual.</li></ol>
            </details>
            <details>
              <summary>Comprei uma TV de R$ 2.400 em 10x no cartão</summary>
              <ol><li>Contas → Nova conta → Despesa, “TV”, R$ 2.400, categoria “Casa”.</li><li>Forma: CARTÃO DE CRÉDITO → cartão, 10 parcelas, data da compra.</li><li><strong>Criar compra no cartão</strong>. Cada uma das 10 faturas seguintes ganha R$ 240.</li></ol>
            </details>
            <details>
              <summary>A fatura veio com juros de R$ 18,90</summary>
              <ol><li>Contas → filtre pela fatura → Opções → <strong>Editar</strong>.</li><li>Aumente o valor em R$ 18,90 e salve. O ajuste se mantém em recálculos.</li><li>Dê baixa com o valor pago.</li></ol>
            </details>
            <details>
              <summary>Paguei só parte do boleto</summary>
              <ol><li>Opções → <strong>Dar baixa</strong> com o valor que pagou.</li><li>O restante vira “Saldo restante: …”, pendente, no mesmo vencimento. Edite o vencimento se negociou outra data.</li></ol>
            </details>
            <details>
              <summary>Lancei um pagamento no banco errado</summary>
              <ol><li>Opções → <strong>Desfazer baixa</strong> (o saldo volta ao banco original).</li><li>Opções → <strong>Dar baixa</strong> de novo escolhendo o banco certo.</li></ol>
            </details>
            <details>
              <summary>Saldo do app diferente do extrato</summary>
              <ol><li>Contas Bancárias → Editar → informe o <em>Saldo atual</em> do extrato.</li><li>A diferença fica registrada como ajuste. Dica: procure baixas esquecidas antes de ajustar.</li></ol>
            </details>
            <details>
              <summary>Mandei dinheiro da conta corrente para a poupança</summary>
              <ol><li>Contas Bancárias → Opções da corrente → <strong>Transferir saldo</strong>.</li><li>Destino: poupança, valor → Transferir. Não é receita nem despesa, então não muda o resultado.</li></ol>
            </details>
            <details>
              <summary>Quero trocar de celular sem apertar o orçamento</summary>
              <ol><li>Plano de compras → Reserva e horizonte → reserva de, por exemplo, R$ 3.000.</li><li>Novo item “Celular”, prioridade Alta, 3 opções de lojas com frete.</li><li>Veja a data segura na coluna Previsão; quando chegar, <strong>Marcar como comprado</strong>.</li></ol>
            </details>
          </div>
        </section>

        <!-- API -->
        <section v-show="visible('api')" id="doc-api" class="doc-section orbit-panel">
          <h2><i class="pi pi-code" aria-hidden="true"></i> API e integrações</h2>
          <p>Planilhas, ERPs, scripts e agentes de IA podem usar as <strong>mesmas rotas do app</strong>, sempre limitados aos dados da sua conta.</p>

          <h3>1. Gere um token</h3>
          <p>Perfil → <strong>Tokens de acesso externo</strong> → dê um nome → <strong>Gerar token</strong> → <strong>Copiar</strong>. O token (<code>orb_…</code>) aparece uma única vez; depois só o prefixo fica visível. Revogue pela lixeira a qualquer momento.</p>

          <h3>2. Envie no header</h3>
          <DocCode title="Configuração" :code="curlSetup" />
          <DocCode title="De quem é este token?" :code="curlProfile" />

          <DocCallout type="danger" title="O que um token externo NÃO pode fazer">
            Alterar nome, email, senha ou foto, nem listar, criar ou revogar tokens (resposta 403). Assim, um token vazado
            não permite tomar sua conta. Guarde-o como senha e nunca o coloque em URLs.
          </DocCallout>

          <h3>Exemplos</h3>
          <DocCode title="Despesas pendentes de dezembro" :code="curlListBills" />
          <DocCode title="Lançar uma despesa (sem duplicar em reenvios)" :code="curlCreateBill" />
          <DocCode title="Dar baixa" :code="curlPay" />
          <DocCode title="Resultado do mês" :code="curlSummary" />
          <DocCode title="Formas de pagamento (ids para id_forma_pagamento)" :code="curlForms" />
          <DocCode title="JavaScript (Node 18+)" lang="javascript" :code="jsExample" />
          <DocCode title="Python" lang="python" :code="pythonExample" />

          <h3>Principais rotas</h3>
          <div class="docs-table-wrap">
            <table class="docs-table docs-table--code">
              <thead><tr><th>Recurso</th><th>Rotas</th></tr></thead>
              <tbody>
                <tr><td>Contas</td><td><code>POST /private/contas/listar</code> · <code>/buscar</code> · <code>/criar</code> · <code>PUT /private/contas/atualizar/{id}</code></td></tr>
                <tr><td>Bancos</td><td><code>POST /private/contas-bancarias/listar</code> · <code>/criar</code> · <code>/transferir</code> · <code>PUT /atualizar/{id}</code> · <code>DELETE /excluir/{id}</code></td></tr>
                <tr><td>Cartões</td><td><code>GET|POST /private/cartoes-credito</code> · <code>PUT|DELETE /private/cartoes-credito/{id}</code></td></tr>
                <tr><td>Contatos</td><td><code>GET|POST /private/contatos</code> · <code>PUT|DELETE /private/contatos/{id}</code></td></tr>
                <tr><td>Categorias</td><td><code>POST /private/categorias/listar</code> · <code>/criar</code> · <code>PUT /atualizar/{id}</code> · <code>PATCH /ativar|inativar/{id}</code></td></tr>
                <tr><td>Resumos</td><td><code>POST /private/resumos/geral</code> · <code>/anual</code> · <code>/periodo</code> · <code>/categorias</code> · <code>/plano-compras</code></td></tr>
                <tr><td>Plano</td><td><code>POST /private/plano-compras/listar</code> · <code>/criar</code> · <code>GET /{id}</code> · <code>PATCH /{id}/comprar</code> · <code>POST /{id}/projetar</code></td></tr>
                <tr><td>Configurações</td><td><code>GET|PUT /private/configuracoes-financeiras</code></td></tr>
                <tr><td>Perfil</td><td><code>GET /private/perfil</code></td></tr>
              </tbody>
            </table>
          </div>
          <p>A lista completa, com todos os campos e regras, está na <a href="#" @click.prevent="tab = 'ia'">Versão para IA</a> — ela também serve como referência técnica.</p>

          <h3>Filtros nas listagens</h3>
          <p>As rotas <code>/listar</code> de contas e bancos aceitam filtros combináveis: igualdade, <code>LIKE</code>, <code>IN</code>, <code>NOT IN</code>, <code>BETWEEN</code>, <code>IS NULL</code>, <code>OPERATOR</code> + <code>VALUE</code>, <code>OR</code>/<code>AND</code>, além de paginação, ordenação e <code>includes</code>.</p>
          <DocCode title="Corpo de /listar" lang="json" :code="filterExample" />

          <h3>Valores e erros</h3>
          <ul class="docs-list">
            <li>Datas em <code>AAAA-MM-DD</code>; dinheiro com até 2 casas (<code>"1250.50"</code>).</li>
            <li><code>tipo</code>: <code>D</code> despesa, <code>R</code> receita · <code>status</code>: <code>PE</code> pendente, <code>PA</code> pago.</li>
            <li>Use <code>Idempotency-Key</code> (ou <code>chave_idempotencia</code>) ao criar contas e transferências: reenvios não duplicam lançamentos.</li>
            <li>Erros chegam como <code>{"message": "..."}</code>: 401 token inválido/revogado · 403 bloqueado para token externo · 404 não encontrado · 409 conflito · 422 validação.</li>
          </ul>
          <DocCode title="Exemplo de erro" lang="http" :code="errorExample" />
        </section>

        <!-- FAQ -->
        <section v-show="visible('faq')" id="doc-faq" class="doc-section orbit-panel">
          <h2><i class="pi pi-question-circle" aria-hidden="true"></i> Dúvidas frequentes</h2>
          <div class="docs-recipes">
            <details><summary>O resultado do mês está negativo, mas tenho dinheiro no banco.</summary><p>Resultado é receitas − despesas do período, não saldo. O saldo está em Contas Bancárias e no card da conta principal.</p></details>
            <details><summary>Minha compra no cartão não entra nos totais.</summary><p>Correto: ela entra pela fatura, no vencimento da fatura. No consumo por categoria ela aparece na data da compra.</p></details>
            <details><summary>Não consigo editar o valor de uma conta paga.</summary><p>Desfaça a baixa, edite e dê baixa novamente. Isso mantém o saldo do banco correto.</p></details>
            <details><summary>Excluí uma categoria e ela continua lá.</summary><p>Ela estava em uso e foi apenas inativada, para preservar o histórico.</p></details>
            <details><summary>Não consigo excluir uma conta bancária.</summary><p>Existem pagamentos ativos nela. Desfaça essas baixas (ou transfira o saldo) antes.</p></details>
            <details><summary>O plano diz “Sem previsão”.</summary><p>A compra deixaria o saldo abaixo da reserva em algum momento do horizonte. Abra <em>Ver detalhes</em> para ver a linha do tempo, ajuste a reserva, a prioridade ou o horizonte.</p></details>
            <details><summary>Fui desconectado ao reabrir o navegador.</summary><p>Por segurança a sessão fica só na aba aberta; é só entrar de novo.</p></details>
            <details><summary>Meu token parou de funcionar (401).</summary><p>Ele foi revogado ou a conta foi excluída. Gere um novo no Perfil.</p></details>
          </div>
        </section>
      </article>
    </div>
  </div>
</template>

<style scoped lang="scss">
.docs { display: grid; gap: .85rem; min-width: 0; color: var(--app-text); }
.docs--standalone { max-width: 1180px; margin: 0 auto; }

.docs-hero {
  display: flex; flex-wrap: wrap; align-items: end; justify-content: space-between; gap: 1rem; padding: 1.4rem 1.5rem;
  background:
    radial-gradient(circle at 100% 0%, color-mix(in srgb, var(--orbit-cyan) 18%, transparent), transparent 45%),
    radial-gradient(circle at 0% 100%, color-mix(in srgb, var(--orbit-purple) 22%, transparent), transparent 50%),
    var(--app-surface);
}
.docs-hero__text { max-width: 46rem; }
.docs-hero h1 { margin: .35rem 0 .4rem; font-size: clamp(1.4rem, 2.4vw, 2rem); }
.docs-hero p { margin: 0; color: var(--app-text-muted); line-height: 1.55; }
.docs-eyebrow { display: inline-flex; align-items: center; gap: .4rem; color: var(--p-primary-color); font-size: .75rem; font-weight: 600; letter-spacing: .06em; text-transform: uppercase; }

.docs-tabs { display: inline-flex; gap: .25rem; padding: .25rem; border: 1px solid var(--app-border); border-radius: 999px; background: var(--app-surface-strong); }
.docs-tabs button {
  display: inline-flex; align-items: center; gap: .4rem; padding: .5rem .95rem; border: 0; border-radius: 999px;
  color: var(--app-text-muted); font: inherit; font-size: .85rem; font-weight: 600; background: transparent; cursor: pointer;
  &.active { color: #fff; background: var(--p-primary-color); }
  &:focus-visible { outline: 2px solid var(--orbit-cyan); outline-offset: 2px; }
}

.docs-layout { min-width: 0; display: grid; grid-template-columns: 15.5rem minmax(0, 1fr); gap: .85rem; align-items: start; }
.docs-nav { position: sticky; top: .5rem; display: grid; gap: .75rem; max-height: calc(100vh - 7rem); padding: .85rem; overflow-y: auto; }
.docs-search { position: relative; display: block;
  i { position: absolute; top: 50%; left: .75rem; color: var(--app-text-muted); transform: translateY(-50%); }
  :deep(input) { padding-left: 2.2rem; }
}
.docs-nav nav { display: grid; gap: .1rem; }
.docs-nav__group { margin: .55rem 0 .2rem .5rem; color: var(--app-text-muted); font-size: .7rem; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; }
.docs-nav a {
  display: flex; align-items: center; gap: .55rem; padding: .45rem .6rem; border-radius: 6px; color: var(--app-text); font-size: .85rem; text-decoration: none;
  i { width: 1rem; color: var(--app-text-muted); font-size: .85rem; }
  &:hover { background: var(--app-surface-soft); }
  &.active { color: var(--p-primary-color); font-weight: 600; background: var(--app-surface-soft); i { color: var(--p-primary-color); } }
}
.docs-nav__empty { margin: .5rem; color: var(--app-text-muted); font-size: .82rem; }

.docs-content { display: grid; gap: .85rem; min-width: 0; }
.doc-section { min-width: 0; padding: 1.3rem 1.5rem; scroll-margin-top: 1rem; line-height: 1.6; font-size: .92rem; }
.doc-section h2 { display: flex; align-items: center; gap: .55rem; margin: 0 0 .6rem; font-size: 1.25rem;
  i { color: var(--p-primary-color); } }
.doc-section h3 { margin: 1.3rem 0 .35rem; font-size: 1rem; }
.doc-section p { margin: .4rem 0; }
.doc-section a { color: var(--p-primary-color); }
.doc-section code, .docs-ai code { padding: .08rem .35rem; border-radius: 4px; font-size: .82em; background: var(--app-surface-soft); overflow-wrap: anywhere; }

.docs-steps, .docs-list { margin: .4rem 0; padding-left: 1.3rem; li { margin: .3rem 0; } }
.docs-timeline { display: grid; gap: .55rem; margin: .6rem 0; padding: 0; list-style: none; counter-reset: step;
  li { position: relative; padding: .55rem .8rem .55rem 2.9rem; border: 1px solid var(--app-border); border-radius: var(--app-radius); counter-increment: step;
    &::before { content: counter(step); position: absolute; top: .55rem; left: .75rem; display: grid; place-items: center; width: 1.5rem; height: 1.5rem; border-radius: 50%; color: #fff; font-size: .75rem; font-weight: 700; background: var(--p-primary-color); }
  }
}
.docs-glossary { display: grid; grid-template-columns: repeat(auto-fill, minmax(17rem, 1fr)); gap: .6rem; margin: .6rem 0 0;
  div { padding: .7rem .85rem; border: 1px solid var(--app-border); border-radius: var(--app-radius); background: var(--app-surface-strong); }
  dt { margin-bottom: .2rem; color: var(--p-primary-color); font-weight: 700; }
  dd { margin: 0; color: var(--app-text-muted); font-size: .86rem; }
}
.docs-table-wrap { margin: .6rem 0; overflow-x: auto; border: 1px solid var(--app-border); border-radius: var(--app-radius); }
.docs-table { width: 100%; border-collapse: collapse; font-size: .86rem;
  th, td { padding: .55rem .75rem; text-align: left; vertical-align: top; border-bottom: 1px solid var(--app-border); }
  th { color: var(--app-text-muted); font-size: .72rem; letter-spacing: .05em; text-transform: uppercase; background: var(--app-surface-soft); }
  tr:last-child td { border-bottom: 0; }
  td:first-child { white-space: nowrap; font-weight: 600; }
}
.docs-table--code td { line-height: 1.9; }
.docs-example { margin: .8rem 0; padding: .85rem 1rem; border: 1px dashed var(--app-border-strong); border-radius: var(--app-radius);
  p, ul { margin: .3rem 0; } ul { padding-left: 1.2rem; } }
.docs-recipes { display: grid; gap: .5rem; margin-top: .4rem;
  details { border: 1px solid var(--app-border); border-radius: var(--app-radius); background: var(--app-surface-strong); }
  summary { padding: .7rem .9rem; font-weight: 600; cursor: pointer; }
  details[open] summary { border-bottom: 1px solid var(--app-border); }
  ol, p { margin: .6rem 0; padding: 0 1rem 0 2.2rem; } p { padding-left: 1rem; }
}

.docs-ai { min-width: 0; padding: 1.3rem 1.5rem; line-height: 1.6; font-size: .92rem;
  h2 { margin: 0 0 .4rem; font-size: 1.25rem; } h3 { margin: 1.3rem 0 .4rem; font-size: 1rem; }
}
.docs-ai__actions { display: flex; flex-wrap: wrap; gap: .5rem; margin: .8rem 0; }
.docs-link-button { display: inline-flex; align-items: center; gap: .4rem; text-decoration: none; }
.docs-ai__grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr)); gap: .6rem; margin: .8rem 0; }
.docs-mini-card { display: grid; gap: .25rem; padding: .8rem .9rem; border: 1px solid var(--app-border); border-radius: var(--app-radius); background: var(--app-surface-strong);
  i { color: var(--orbit-cyan); font-size: 1.1rem; } span { color: var(--app-text-muted); font-size: .85rem; } }
.docs-ai__preview { max-height: 32rem; margin: 0; padding: 1rem; overflow: auto; border: 1px solid var(--app-border); border-radius: var(--app-radius); color: #e8ebfa; font-size: .78rem; line-height: 1.55; white-space: pre-wrap; background: #0b1020; }
.docs-error { color: var(--orbit-pink); }

@media (max-width: 900px) {
  .docs-layout { grid-template-columns: 1fr; }
  .docs-nav { position: static; max-height: none; }
  .docs-nav nav { grid-template-columns: repeat(auto-fill, minmax(11rem, 1fr)); }
  .docs-nav__group { grid-column: 1 / -1; }
}
@media (max-width: 600px) {
  .doc-section, .docs-ai, .docs-hero { padding: 1rem; }
  .docs-table td:first-child { white-space: normal; }
}
</style>
