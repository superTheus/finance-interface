// Conteúdo da landing. Tudo aqui descreve funcionalidades reais do Orbitus;
// os valores do painel são de exemplo e aparecem marcados como "dados ilustrativos".

export const ICONS = {
  home: ['M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z'],
  bill: ['M6 3h12v18l-3-2-3 2-3-2-3 2z', 'M9 8h6M9 12h6'],
  card: ['M5 5h14a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3V8a3 3 0 0 1 3-3z', 'M2 10h20M6 15h4'],
  bank: ['M3 10l9-6 9 6M5 10v8M10 10v8M14 10v8M19 10v8M3 21h18'],
  pie: ['M21 12A9 9 0 1 1 12 3v9z', 'M15 3.5A9 9 0 0 1 20.5 9H15z'],
  cart: [
    'M7.5 20a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0-3 0',
    'M16.5 20a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0-3 0',
    'M2 3h3l2.5 12h11L21 7H6',
  ],
  chart: ['M3 3v18h18', 'M7 15l4-4 3 3 6-7'],
  bot: ['M21 4L3 11l6 2 2 6 3-4 5 4z', 'M9 13l8-6'],
  key: ['M4 15a4 4 0 1 0 8 0a4 4 0 1 0-8 0', 'M11 12l9-9M17 6l3 3M15 8l2 2'],
  shield: ['M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z', 'M9 12l2 2 4-4'],
  lock: [
    'M6 10h12a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2z',
    'M8 10V7a4 4 0 0 1 8 0v3',
  ],
  check: ['M4 12l5 5L20 6'],
  sync: ['M20 11a8 8 0 0 0-14-5L4 8M4 13a8 8 0 0 0 14 5l2-2', 'M4 3v5h5M20 21v-5h-5'],
  phone: ['M9 2h6a3 3 0 0 1 3 3v14a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3V5a3 3 0 0 1 3-3z', 'M11 18h2'],
  rocket: ['M5 19c1-4 3-7 7-9M14 4c3 0 6 3 6 6-2 4-6 7-10 8l-4-4c1-4 4-8 8-10z'],
  arrow: ['M5 12h14M13 6l6 6-6 6'],
  menu: ['M4 7h16M4 12h16M4 17h10'],
  close: ['M6 6l12 12M18 6L6 18'],
} as const

export type IconName = keyof typeof ICONS

export interface Planet {
  key: string
  name: string
  icon: IconName
  color: string
  ring: 0 | 1 | 2
  title: string
  text: string
  bullets: string[]
}

export const PLANETS: Planet[] = [
  { key: 'resumo', name: 'Resumo', icon: 'home', color: '#6c5ce7', ring: 0, title: 'Painel de resumo', text: 'O mês inteiro de relance: receitas, despesas, resultado e saldo atual de todos os bancos.', bullets: ['Comparação com o mês anterior', 'Aviso de contas vencidas', 'Base de vencimento, igual em todas as telas'] },
  { key: 'contas', name: 'Contas', icon: 'bill', color: '#00d4c8', ring: 0, title: 'Contas a pagar e receber', text: 'Lance despesas e receitas simples, parceladas ou recorrentes e acompanhe o que vence.', bullets: ['Baixa total ou parcial, e desfazer baixa', 'Filtros por vencidas, próximos 7 dias e pagas', 'Busca por título ou descrição'] },
  { key: 'cartoes', name: 'Cartões', icon: 'card', color: '#ffb020', ring: 1, title: 'Cartões de crédito', text: 'Fechamento, vencimento e a próxima fatura sempre à vista, com parcelas distribuídas nas faturas seguintes.', bullets: ['Compras no cartão entram pela fatura', 'Visão das faturas futuras', 'Vários cartões por conta'] },
  { key: 'bancos', name: 'Bancos', icon: 'bank', color: '#9a86ff', ring: 1, title: 'Bancos e transferências', text: 'O saldo de cada conta bancária e o total, com a conta principal em destaque.', bullets: ['Transferências entre contas', 'Ajuste de saldo quando precisar', 'Saldo atualizado a cada baixa'] },
  { key: 'categorias', name: 'Categorias', icon: 'pie', color: '#ff5470', ring: 1, title: 'Gastos por categoria', text: 'Descubra para onde vai o dinheiro, no realizado ou no previsto, com cor e ícone para cada categoria.', bullets: ['Variação sobre o mês anterior', 'Realizado × previsto', 'Categorias suas, do seu jeito'] },
  { key: 'plano', name: 'Plano', icon: 'cart', color: '#00d4c8', ring: 2, title: 'Plano de compras', text: 'Liste o que quer comprar, compare opções de preço e defina prioridades antes de gastar.', bullets: ['Prioridade e data desejada', 'Várias opções por item', 'Histórico de cada decisão'] },
  { key: 'relatorios', name: 'Relatórios', icon: 'chart', color: '#6c5ce7', ring: 2, title: 'Relatório anual', text: 'Tabela mês a mês de receitas, despesas e resultado para enxergar o ano todo.', bullets: ['Evolução mês a mês', 'Resultado acumulado', 'Pronto para planejar o próximo ano'] },
  { key: 'bot', name: 'Telegram', icon: 'bot', color: '#ffb020', ring: 2, title: 'Bot no Telegram', text: 'Consulte e registre pelo chat com comandos e botões. Cada gravação pede confirmação.', bullets: ['/resumo, /contas, /nova, /cartoes', 'Entre com e-mail ou token', 'Sem duplicar lançamentos'] },
  { key: 'api', name: 'API', icon: 'key', color: '#ff5470', ring: 2, title: 'API e tokens de acesso', text: 'Conecte planilhas, scripts e automações com tokens de acesso externo, revogáveis a qualquer momento.', bullets: ['Mesmas rotas do app, só com os seus dados', 'Até 20 tokens por conta', 'Documentação pronta para IA'] },
]

export interface Feature {
  icon: IconName
  accent: string
  title: string
  text: string
  wide?: boolean
  bars?: number[]
}

export const FEATURES: Feature[] = [
  { icon: 'home', accent: 'var(--purple)', title: 'Visão clara do seu dinheiro', text: 'Receitas, despesas e resultado do mês, com o saldo de todos os bancos somado. Sem planilha, sem conta de cabeça.', wide: true, bars: [38, 52, 44, 70, 58, 82, 66, 90, 74, 96] },
  { icon: 'sync', accent: 'var(--cyan)', title: 'Parceladas e recorrentes', text: 'Aluguel, assinatura, 10x no cartão: lance uma vez e o Orbitus distribui pelos meses.' },
  { icon: 'card', accent: 'var(--amber)', title: 'Faturas sem susto', text: 'Saiba quanto vai pagar na próxima fatura e nas seguintes antes de passar o cartão.' },
  { icon: 'pie', accent: 'var(--pink)', title: 'Categorias que explicam', text: 'Veja quanto foi para cada categoria e quanto mudou desde o mês passado.' },
  { icon: 'cart', accent: 'var(--cyan)', title: 'Compras planejadas', text: 'Liste desejos, compare opções e decida com prioridade e prazo, sem impulso.' },
  { icon: 'phone', accent: 'var(--purple)', title: 'No bolso, como app', text: 'Instale o Orbitus na tela inicial do celular e use como um app nativo.' },
  { icon: 'bot', accent: 'var(--amber)', title: 'Atalho no Telegram', text: 'Pergunte o resumo, registre um gasto ou dê baixa direto do chat.', wide: true, bars: [20, 34, 28, 46, 40, 58, 52, 64, 60, 72] },
]

export const SECURITY: Feature[] = [
  { icon: 'lock', accent: 'var(--cyan)', title: 'Só os seus dados', text: 'Toda rota filtra pela conta autenticada. Ninguém vê o que é seu.' },
  { icon: 'shield', accent: 'var(--purple)', title: 'Login com Google', text: 'Entre sem criar senha nova, com o fluxo seguro do Google.' },
  { icon: 'key', accent: 'var(--amber)', title: 'Tokens revogáveis', text: 'Gere tokens para integrações e revogue com um clique, com efeito imediato.' },
  { icon: 'check', accent: 'var(--pink)', title: 'Confirma antes de gravar', text: 'No bot, tudo que grava mostra um resumo e espera seu ✅. Sem lançamentos em dobro.' },
]

export const HIGHLIGHTS = [
  'Contas parceladas e recorrentes',
  'Faturas do cartão previstas',
  'Saldo de cada banco',
  'Gastos por categoria',
  'Plano de compras',
  'Relatório anual',
  'Bot no Telegram',
  'API com tokens de acesso',
]

export const ORBI_TIPS = [
  'Oi! Eu sou o Orbi, seu copiloto financeiro. ✦',
  'Você tem 2 contas vencendo amanhã. Bora dar baixa?',
  'Sua fatura fecha em 3 dias. Quer ver a próxima?',
  'Faltam R$ 3.800 para a viagem dos sonhos. Partiu!',
  'Me chama no Telegram: /resumo e pronto.',
]
