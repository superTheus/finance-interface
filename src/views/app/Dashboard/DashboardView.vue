<script setup lang="ts">
import ValuesTotals from '@/components/ValuesTotals.vue';
import OrbitLoader from '@/components/OrbitLoader.vue';
import { mounths } from '@/constants/constants';
import { Api } from '@/services/api';
import { useUserStore } from '@/stores/user';
import type { BankAccounts, Bills, BillsRequest, CategorySummary, PeriodMonthlyTotal, ResumeBills, ResumeBillsYearly } from '@/types/types';
import moment from 'moment';
import { computed, ref, watch } from 'vue';
import { Utils } from '@/services/utils';

const user = useUserStore();
const api = new Api();
const utils = new Utils();
const bills = ref<Bills[]>([]);
const loading = ref(true);
const resumeError = ref('');
let resumeRequestId = 0;
const filterResumeReiod = ref({ label: 'Mes atual', value: 1 });
const bankAccountsSelected = ref<BankAccounts>();
const bankAccounts = ref<BankAccounts[]>([]);
const filterType = ref<'d' | 'm'>('m');
const mounthSelected = ref(0);
const currentMounth = ref(mounths.find((m) => m.value === moment().month() + 1)?.value || 0);
const resumeBillsYearly = ref<ResumeBillsYearly[]>([]);
type ChartPeriodMode = 'year' | 'month' | 'date' | 'custom';
const chartPeriodMode = ref<ChartPeriodMode>('year');
const chartStart = ref(moment().startOf('year').format('YYYY-MM-DD'));
const chartEnd = ref(moment().endOf('year').format('YYYY-MM-DD'));
const chartRows = ref<PeriodMonthlyTotal[]>([]);
const chartLoading = ref(true);
const chartError = ref('');
const chartPeriodDialog = ref(false);
const draftChartMode = ref<ChartPeriodMode>('year');
const firstChartYear = new Date(moment().year(), 0, 1);
const draftChartYear = ref<Date>(new Date());
const draftChartMonth = ref<Date>(new Date());
const draftChartDate = ref<Date>(new Date());
const draftChartRange = ref<Date[] | null>(null);
const chartPeriodOptions = [
  { label: 'Ano inteiro', value: 'year' },
  { label: 'Desde um mês', value: 'month' },
  { label: 'Desde uma data', value: 'date' },
  { label: 'Personalizado', value: 'custom' },
];
const monthlyProjectionType = ref<'D' | 'R'>('D');
const categoryMode = ref<'realizado' | 'previsto'>('realizado');
const categorySummary = ref<CategorySummary>({
  modo: 'realizado',
  regra_data: 'data_pagamento',
  inicio: moment().startOf('month').format('YYYY-MM-DD'),
  fim: moment().endOf('month').format('YYYY-MM-DD'),
  total_gasto: 0,
  categoria_maior_gasto: null,
  percentual_maior_categoria: 0,
  quantidade_sem_categoria: 0,
  media_por_categoria: 0,
  categorias: [],
});

const monthlyProjectionTypeOptions = [
  { label: 'Despesas', value: 'D' },
  { label: 'Receitas', value: 'R' },
];
const categoryModeOptions = [
  { label: 'Realizado', value: 'realizado' },
  { label: 'Previsto', value: 'previsto' },
];

const emptyResume = (): ResumeBills => ({
  totalPagar: 0,
  totalFaltaPagar: 0,
  totalPago: 0,
  totalReceber: 0,
  totalFaltaReceber: 0,
  totalRecebido: 0,
  quantidadeFaltaPagar: 0,
  quantidadePaga: 0,
  quantidadeTotalPagar: 0,
  quantidadeFaltaReceber: 0,
  quantidadeRecebida: 0,
  quantidadeTotalReceber: 0,
  saldo: 0,
});

const resumeBills = ref<ResumeBills>(emptyResume());

const normalizeMonthKey = (value: string) => (
  value
    .toLowerCase()
    .replace('marÃ£Â§o', 'marco')
    .replace('marÃ§o', 'marco')
    .replace('marÃƒÂ§o', 'marco')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z]/g, '')
);

const monthLabels = computed(() => {
  if (mounths.length >= 12) {
    return mounths.slice(0, 12).map((m) => m.label);
  }

  return utils.getMonthsUntilNow();
});

const yearlyResumeMap = computed(() => {
  const map = new Map<string, ResumeBillsYearly>();

  resumeBillsYearly.value.forEach((item) => {
    map.set(normalizeMonthKey(item.mes), item);
  });

  return map;
});

const chartMonthKeys = computed(() => {
  const keys: string[] = [];
  const month = moment(chartStart.value).startOf('month');
  const last = moment(chartEnd.value).startOf('month');
  while (month.isSameOrBefore(last, 'month')) {
    keys.push(month.format('YYYY-MM'));
    month.add(1, 'month');
  }
  return keys;
});
const chartPeriodLabel = computed(() => {
  if (chartPeriodMode.value === 'year') return String(moment(chartStart.value).year());
  if (chartPeriodMode.value === 'month') {
    return `${moment(chartStart.value).format('MM/YYYY')} – ${moment(chartEnd.value).format('MM/YYYY')}`;
  }
  return `${moment(chartStart.value).format('DD/MM/YYYY')} – ${moment(chartEnd.value).format('DD/MM/YYYY')}`;
});
const validDraftChartRange = computed(() => {
  if (draftChartMode.value === 'year') return Boolean(draftChartYear.value);
  if (draftChartMode.value === 'month') return Boolean(draftChartMonth.value);
  if (draftChartMode.value === 'date') return Boolean(draftChartDate.value);
  return Boolean(draftChartRange.value?.[0] && draftChartRange.value?.[1]
    && moment(draftChartRange.value[0]).isSameOrBefore(draftChartRange.value[1], 'day'));
});

const chartData = computed(() => {
  const keys = chartMonthKeys.value;
  const map = new Map(chartRows.value.map((row) => [row.mes, row]));
  const labels = keys.map((key) => {
    const date = moment(`${key}-01`);
    const month = mounths[date.month()]?.label || key;
    return chartPeriodMode.value === 'year' ? month : `${month.slice(0, 3)}/${date.format('YY')}`;
  });
  const dataReceber = keys.map((key) => map.get(key)?.totalReceber ?? 0);
  const dataPagar = keys.map((key) => {
    const total = map.get(key)?.totalPagar ?? 0;
    return total === 0 ? 0 : -Math.abs(total);
  });

  return {
    labels,
    datasets: [
      {
        label: 'Receitas do período',
        backgroundColor: '#00D4C8',
        borderColor: '#00D4C8',
        data: dataReceber,
      },
      {
        label: 'Despesas do período',
        backgroundColor: '#FF5470',
        borderColor: '#FF5470',
        data: dataPagar,
      },
    ],
  };
});

let chartRequestId = 0;
async function loadChartPeriod(): Promise<void> {
  const requestId = ++chartRequestId;
  chartLoading.value = true;
  chartError.value = '';
  try {
    const rows = await api.resumesPeriod({ inicio: chartStart.value, fim: chartEnd.value, base: 'vencimento' });
    if (requestId === chartRequestId) chartRows.value = rows;
  } catch (error) {
    if (requestId === chartRequestId) {
      chartError.value = 'Não foi possível carregar o gráfico para este período.';
    }
  } finally {
    if (requestId === chartRequestId) chartLoading.value = false;
  }
}

function openChartPeriod(): void {
  draftChartMode.value = chartPeriodMode.value;
  const selectedStart = moment(chartStart.value).toDate();
  draftChartYear.value = selectedStart;
  draftChartMonth.value = selectedStart;
  draftChartDate.value = selectedStart;
  draftChartRange.value = chartPeriodMode.value === 'custom'
    ? [moment(chartStart.value).toDate(), moment(chartEnd.value).toDate()]
    : null;
  chartPeriodDialog.value = true;
}

function applyChartPeriod(): void {
  if (!validDraftChartRange.value) return;
  chartPeriodMode.value = draftChartMode.value;
  if (draftChartMode.value === 'year') {
    chartStart.value = moment(draftChartYear.value).startOf('year').format('YYYY-MM-DD');
    chartEnd.value = moment(draftChartYear.value).endOf('year').format('YYYY-MM-DD');
  } else if (draftChartMode.value === 'month') {
    chartStart.value = moment(draftChartMonth.value).startOf('month').format('YYYY-MM-DD');
    chartEnd.value = moment(draftChartMonth.value).add(1, 'year').endOf('month').format('YYYY-MM-DD');
  } else if (draftChartMode.value === 'date') {
    chartStart.value = moment(draftChartDate.value).format('YYYY-MM-DD');
    chartEnd.value = moment(draftChartDate.value).add(1, 'year').format('YYYY-MM-DD');
  } else {
    chartStart.value = moment(draftChartRange.value![0]).format('YYYY-MM-DD');
    chartEnd.value = moment(draftChartRange.value![1]).format('YYYY-MM-DD');
  }
  chartPeriodDialog.value = false;
  loadChartPeriod();
}

const formatQuantity = (value: number) => value.toLocaleString('pt-BR');

const monthsSelected = ref([
  {
    name: 'Todos os meses',
    code: 0,
  },
  ...mounths.map((m) => ({
    name: m.label,
    code: m.value,
  })),
]);

const balanceTone = computed(() => (resumeBills.value.saldo >= 0 ? 'positive' : 'negative'));

const summarySections = computed(() => ([
  {
    title: 'Despesas',
    tone: 'danger',
    items: [
      {
        label: 'Total',
        value: utils.formatCurrency(resumeBills.value.totalPagar),
        meta: `${formatQuantity(resumeBills.value.quantidadeTotalPagar)} lancamentos`,
      },
      {
        label: 'Pendente',
        value: utils.formatCurrency(resumeBills.value.totalFaltaPagar),
        meta: `${formatQuantity(resumeBills.value.quantidadeFaltaPagar)} de ${formatQuantity(resumeBills.value.quantidadeTotalPagar)}`,
      },
      {
        label: 'Pago',
        value: utils.formatCurrency(resumeBills.value.totalPago),
        meta: `${formatQuantity(resumeBills.value.quantidadePaga)} de ${formatQuantity(resumeBills.value.quantidadeTotalPagar)}`,
      },
    ],
  },
  {
    title: 'Receitas',
    tone: 'success',
    items: [
      {
        label: 'Total',
        value: utils.formatCurrency(resumeBills.value.totalReceber),
        meta: `${formatQuantity(resumeBills.value.quantidadeTotalReceber)} lancamentos`,
      },
      {
        label: 'Pendente',
        value: utils.formatCurrency(resumeBills.value.totalFaltaReceber),
        meta: `${formatQuantity(resumeBills.value.quantidadeFaltaReceber)} de ${formatQuantity(resumeBills.value.quantidadeTotalReceber)}`,
      },
      {
        label: 'Recebido',
        value: utils.formatCurrency(resumeBills.value.totalRecebido),
        meta: `${formatQuantity(resumeBills.value.quantidadeRecebida)} de ${formatQuantity(resumeBills.value.quantidadeTotalReceber)}`,
      },
    ],
  },
  {
    title: 'Resultado',
    tone: balanceTone.value,
    items: [
      {
        label: 'Resultado do período',
        value: utils.formatCurrency(resumeBills.value.saldo),
        meta: 'Receitas menos despesas',
      },
      {
        label: 'Pago e recebido',
        value: utils.formatCurrency(resumeBills.value.totalPago + resumeBills.value.totalRecebido),
        meta: 'Movimento confirmado',
      },
      {
        label: 'Pendente',
        value: utils.formatCurrency(resumeBills.value.totalFaltaPagar + resumeBills.value.totalFaltaReceber),
        meta: 'A vencer no periodo',
      },
    ],
  },
]));

const balanceChartData = computed(() => ({
  labels: monthLabels.value,
  datasets: [
    {
      label: 'Resultado mensal',
      data: monthLabels.value.map((label) => yearlyResumeMap.value.get(normalizeMonthKey(label))?.saldo ?? 0),
      borderColor: '#6C5CE7',
      backgroundColor: 'rgba(108, 92, 231, 0.18)',
      fill: true,
      tension: 0.35,
    },
  ],
}));

const monthlyProjectionData = computed(() => {
  const isRevenue = monthlyProjectionType.value === 'R';

  return {
    labels: [isRevenue ? 'Recebido' : 'Pago', 'Pendente'],
    datasets: [
      {
        data: isRevenue
          ? [resumeBills.value.totalRecebido, resumeBills.value.totalFaltaReceber]
          : [resumeBills.value.totalPago, resumeBills.value.totalFaltaPagar],
        backgroundColor: ['#00D4C8', '#FFB020'],
        borderWidth: 0,
      },
    ],
  };
});

const categoryChartData = computed(() => ({
  labels: categorySummary.value.categorias.map((category) => category.categoria),
  datasets: [{
    data: categorySummary.value.categorias.map((category) => category.total),
    backgroundColor: categorySummary.value.categorias.map((category) => category.cor),
    borderWidth: 0,
  }],
}));

const categoryChartOptions = computed(() => ({
  ...compactChartOptions.value,
  plugins: {
    ...compactChartOptions.value.plugins,
    tooltip: {
      callbacks: {
        label: (context: { label?: string, raw: number, dataIndex: number }) => {
          const category = categorySummary.value.categorias[context.dataIndex];
          return `${context.label}: ${utils.formatCurrency(Number(context.raw || 0))} (${category?.percentual || 0}%)`;
        },
      },
    },
  },
}));

const compactChartOptions = computed(() => ({
  responsive: true,
  maintainAspectRatio: false,
  plugins: {
    legend: { position: 'bottom', labels: { color: '#AEB6D3', boxWidth: 12, boxHeight: 8, padding: 12, font: { size: 11 } } },
    tooltip: {
      callbacks: {
        label: (context: { label?: string, raw: number }) => `${context.label || 'Valor'}: ${utils.formatCurrency(Number(context.raw || 0))}`,
      },
    },
  },
}));

const chartOptions = computed(() => ({
  responsive: true,
  maintainAspectRatio: false,
  plugins: {
    legend: {
      position: 'bottom',
      labels: { color: '#AEB6D3', boxWidth: 12, boxHeight: 8, padding: 12, font: { size: 11 } },
    },
    tooltip: {
      callbacks: {
        label: (context: { dataset: { label?: string }, raw: number }) => {
          const value = Number(context.raw || 0);
          const label = context.dataset.label ? `${context.dataset.label}: ` : '';
          return `${label}${utils.formatCurrency(Math.abs(value))}`;
        },
      },
    },
  },
  scales: {
    x: {
      stacked: false,
      ticks: { color: '#AEB6D3' },
      grid: { color: 'rgba(174, 182, 211, 0.12)' },
    },
    y: {
      ticks: {
        color: '#AEB6D3',
        callback: (value: string | number) => utils.formatCurrency(Number(value)),
      },
      grid: { color: 'rgba(174, 182, 211, 0.12)' },
    },
  },
}));

const barChartOptions = computed(() => ({
  ...chartOptions.value,
  scales: {
    ...chartOptions.value.scales,
    x: { ...chartOptions.value.scales.x, offset: true },
  },
}));

const filter = ref<BillsRequest>({
  filter: {
    id_usuario: user.user?.id || 0,
  },
  date_ranger: {
    start_date: moment().startOf('year').format('YYYY-MM-DD'),
    end_date: moment().endOf('year').format('YYYY-MM-DD'),
  },
  order: {
    cols: ['vencimento'],
    direction: 'ASC',
  },
});

const filterResume = ref<BillsRequest>({
  filter: {
    id_usuario: user.user?.id || 0,
  },
  date_ranger: {
    start_date: moment().startOf('month').format('YYYY-MM-DD'),
    end_date: moment().endOf('month').format('YYYY-MM-DD'),
  },
});

function loadBills() {
  api.findBills(filter.value).then((data) => {
    bills.value = data.data;
  });
}

async function loadResumes() {
  const requestId = ++resumeRequestId;
  const inicio = filterResume.value.date_ranger?.start_date || moment().startOf('month').format('YYYY-MM-DD');
  const fim = filterResume.value.date_ranger?.end_date || moment().endOf('month').format('YYYY-MM-DD');
  const modo = categoryMode.value;
  try {
    loading.value = true;
    resumeError.value = '';
    const [resumos, resumoAnual, resumoCategorias] = await Promise.all([
      api.resumes({
        base: 'vencimento',
        fim,
        inicio,
        usuario: user.user?.id || 0,
      }),
      api.resumesYear({
        base: 'vencimento',
        ano: moment().year(),
        usuario: user.user?.id || 0,
      }),
      api.categorySummary({
        inicio,
        fim,
        modo,
      }),
    ]);

    if (requestId !== resumeRequestId) return;
    resumeBills.value = resumos;
    resumeBillsYearly.value = resumoAnual || [];
    categorySummary.value = resumoCategorias;
  } catch {
    if (requestId === resumeRequestId) resumeError.value = 'Não foi possível carregar os indicadores deste período.';
  } finally {
    if (requestId === resumeRequestId) loading.value = false;
  }
}

function loadBankAccounts() {
  api.findBankAccounts({
    filter: {
      id_usuario: user.user?.id || 0,
    },
  }).then((data) => {
    bankAccounts.value = data.data;
    bankAccountsSelected.value = data.data.find((bank) => bank.principal === 'S');
  });
}

watch(filterResumeReiod, (newVal) => {
  filterResume.value.date_ranger = {
    start_date: moment().startOf('month').add(newVal.value - 1, 'month').format('YYYY-MM-DD'),
    end_date: moment().endOf('month').add(newVal.value - 1, 'month').format('YYYY-MM-DD'),
  };

  loadResumes();
});

watch(mounthSelected, (newVal) => {
  if (newVal === 0) {
    filterType.value = 'm';
    filter.value.date_ranger = {
      start_date: moment().startOf('year').format('YYYY-MM-DD'),
      end_date: moment().endOf('year').format('YYYY-MM-DD'),
    };
  } else {
    filterType.value = 'd';
    filter.value.date_ranger = {
      start_date: moment().month(newVal - 1).startOf('month').format('YYYY-MM-DD'),
      end_date: moment().month(newVal - 1).endOf('month').format('YYYY-MM-DD'),
    };
  }

  loadBills();
});

watch(currentMounth, (newVal) => {
  if (newVal === 0) {
    filterResume.value.date_ranger = {
      start_date: moment().startOf('year').format('YYYY-MM-DD'),
      end_date: moment().endOf('year').format('YYYY-MM-DD'),
    };
  } else {
    filterResume.value.date_ranger = {
      start_date: moment().month(newVal - 1).startOf('month').format('YYYY-MM-DD'),
      end_date: moment().month(newVal - 1).endOf('month').format('YYYY-MM-DD'),
    };
  }

  loadResumes();
});

watch(categoryMode, loadResumes);

loadBills();
loadResumes();
loadChartPeriod();
loadBankAccounts();
</script>

<template>
  <section class="dashboard-page app-page">
    <div class="dashboard-toolbar">
      <div>
        <h2>Visao financeira</h2>
      </div>

      <Select
        v-model="currentMounth"
        :options="monthsSelected.slice(1)"
        optionLabel="name"
        option-value="code"
        placeholder="Selecione um mes"
        class="month-select"
      />
    </div>

    <Message v-if="resumeError" severity="error" :closable="false">{{ resumeError }} <Button label="Tentar novamente" size="small" text @click="loadResumes" /></Message>
    <OrbitLoader v-else-if="loading" compact label="Calculando indicadores..." />
    <div v-else class="dashboard-summary">
      <Card :class="['balance-card', balanceTone]">
        <template #content>
          <div class="balance-content">
            <div>
              <p>Resultado do período</p>
              <h3>{{ utils.formatCurrency(resumeBills.saldo) }}</h3>
              <small>Totais pelo vencimento, incluindo contas já pagas.</small>
            </div>
          </div>
        </template>
      </Card>

      <ValuesTotals
        :value="resumeBills.totalReceber"
        label="Receitas"
        icon="pi pi-arrow-down-left"
        class="card-resume card-resume_green"
      />
      <ValuesTotals
        :value="resumeBills.totalPagar"
        label="Despesas"
        icon="pi pi-arrow-up-right"
        class="card-resume card-resume_danger"
      />
      <ValuesTotals
        :value="bankAccountsSelected?.saldo"
        :label="bankAccountsSelected?.descricao || 'Conta principal'"
        icon="pi pi-building-columns"
        class="card-resume"
        :class="(bankAccountsSelected?.saldo || 0) >= 0 ? 'card-resume_green' : 'card-resume_danger'"
      />
    </div>

    <div class="dashboard-grid">
      <Card class="span-12 chart-card">
        <template #title>
          <div class="card-title-row">
            <h3>Receitas x despesas</h3>
            <div class="chart-period-actions">
              <small>{{ chartPeriodLabel }}</small>
              <Button label="Período" icon="pi pi-calendar" size="small" severity="secondary" @click="openChartPeriod" />
            </div>
          </div>
        </template>
        <template #content>
          <Message v-if="chartError" severity="error" :closable="false">{{ chartError }}</Message>
          <div v-else-if="!chartLoading" class="card-chart">
            <Chart type="bar" :data="chartData" :options="barChartOptions" class="chart"
              :style="{ minWidth: `${Math.max(840, chartMonthKeys.length * 70)}px` }" />
          </div>
          <OrbitLoader v-else compact label="Calculando grafico..." />
        </template>
      </Card>

      <Dialog v-model:visible="chartPeriodDialog" modal header="Período do gráfico" class="chart-period-dialog">
        <div class="chart-period-form">
          <SelectButton v-model="draftChartMode" :options="chartPeriodOptions" optionLabel="label" optionValue="value" :allowEmpty="false" class="period-mode-switch" />
          <div v-if="draftChartMode === 'year'">
            <label class="label">Ano</label>
            <DatePicker v-model="draftChartYear" view="year" dateFormat="yy" :minDate="firstChartYear" showIcon iconDisplay="input" fluid />
            <small>De janeiro a dezembro do ano selecionado.</small>
          </div>
          <div v-else-if="draftChartMode === 'month'">
            <label class="label">Mês inicial</label>
            <DatePicker v-model="draftChartMonth" view="month" dateFormat="mm/yy" showIcon iconDisplay="input" fluid />
            <small>Mostra do mês escolhido até o mesmo mês do ano seguinte.</small>
          </div>
          <div v-else-if="draftChartMode === 'date'">
            <label class="label">Data inicial</label>
            <DatePicker v-model="draftChartDate" dateFormat="dd/mm/yy" showIcon iconDisplay="input" fluid />
            <small>Mostra até a mesma data do ano seguinte, com valores agrupados por mês.</small>
          </div>
          <div v-else>
            <label class="label">Data inicial e final</label>
            <DatePicker v-model="draftChartRange" selectionMode="range" dateFormat="dd/mm/yy" showIcon iconDisplay="input" fluid />
            <small>Os valores do período serão agrupados por mês.</small>
          </div>
        </div>
        <template #footer>
          <Button label="Cancelar" severity="secondary" @click="chartPeriodDialog = false" />
          <Button label="Aplicar" :disabled="!validDraftChartRange" @click="applyChartPeriod" />
        </template>
      </Dialog>

      <Card v-if="!loading && !resumeError" class="span-12 summary-card">
        <template #title><h3>Resumo do periodo</h3></template>
        <template #content>
          <div class="summary-sections">
            <section v-for="section in summarySections" :key="section.title" :class="['summary-section', section.tone]">
              <header>
                <span></span>
                <h4>{{ section.title }}</h4>
              </header>

              <div class="summary-items">
                <div v-for="item in section.items" :key="`${section.title}-${item.label}`" class="summary-item">
                  <div>
                    <span>{{ item.label }}</span>
                    <strong>{{ item.value }}</strong>
                  </div>
                  <small>{{ item.meta }}</small>
                </div>
              </div>
            </section>
          </div>
        </template>
      </Card>

      <Card v-if="!loading && !resumeError" class="span-7 chart-card">
        <template #title><h3>Resultado mensal</h3></template>
        <template #content>
          <div class="mini-chart"><Chart type="line" :data="balanceChartData" :options="chartOptions" /></div>
        </template>
      </Card>

      <Card v-if="!loading && !resumeError" class="span-5 chart-card">
        <template #title>
          <div class="card-title-row">
            <h3>Pago x pendente</h3>
            <SelectButton
              v-model="monthlyProjectionType"
              :options="monthlyProjectionTypeOptions"
              optionLabel="label"
              optionValue="value"
              :allowEmpty="false"
              class="chart-type-switch"
            />
          </div>
        </template>
        <template #content>
          <div class="mini-chart"><Chart :key="monthlyProjectionType" type="doughnut" :data="monthlyProjectionData" :options="compactChartOptions" /></div>
        </template>
      </Card>

      <Card v-if="!loading && !resumeError" class="span-12 category-card">
        <template #title>
          <div class="card-title-row">
            <div>
              <h3>Consumo por categoria</h3>
              <small>{{ categoryMode === 'realizado' ? 'Compras no cartão pela data da compra; demais despesas pela data de pagamento.' : 'Compras futuras no cartão pela data da compra; demais pendências pelo vencimento.' }}</small>
            </div>
            <SelectButton v-model="categoryMode" :options="categoryModeOptions" optionLabel="label"
              optionValue="value" :allowEmpty="false" class="chart-type-switch" />
          </div>
        </template>
        <template #content>
          <div class="category-indicators">
            <div><small>Total gasto</small><strong>{{ utils.formatCurrency(categorySummary.total_gasto) }}</strong></div>
            <div><small>Maior categoria</small><strong>{{ categorySummary.categoria_maior_gasto?.categoria || 'Sem dados' }}</strong><span>{{ categorySummary.percentual_maior_categoria }}% do total</span></div>
            <div><small>Sem categoria</small><strong>{{ categorySummary.quantidade_sem_categoria }}</strong><span>despesa(s)</span></div>
            <div><small>Média por categoria</small><strong>{{ utils.formatCurrency(categorySummary.media_por_categoria) }}</strong></div>
          </div>
          <div v-if="categorySummary.categorias.length" class="category-analysis">
            <div class="category-chart"><Chart type="doughnut" :data="categoryChartData" :options="categoryChartOptions" /></div>
            <div class="category-ranking">
              <div v-for="category in categorySummary.categorias" :key="category.id_categoria ?? 'none'" class="ranking-row">
                <span class="rank">{{ category.posicao }}</span>
                <span class="category-dot" :style="{ backgroundColor: category.cor }"></span>
                <div><strong>{{ category.categoria }}</strong><small>{{ category.quantidade }} conta(s) · {{ category.percentual }}%</small></div>
                <div class="ranking-value">
                  <strong>{{ utils.formatCurrency(category.total) }}</strong>
                  <small v-if="category.evolucao_percentual !== null"
                    :class="category.evolucao_percentual > 0 ? 'text-danger' : 'text-success'">
                    {{ category.evolucao_percentual > 0 ? '+' : '' }}{{ category.evolucao_percentual }}% vs. período anterior
                  </small>
                  <small v-else>Sem base anterior</small>
                </div>
              </div>
            </div>
          </div>
          <div v-else class="empty-state">Nenhum consumo {{ categoryMode === 'realizado' ? 'realizado' : 'previsto' }} no período.</div>
        </template>
      </Card>
    </div>
  </section>
</template>

<style lang="scss" scoped>
.dashboard-page {
  align-content: start;
  gap: 0.75rem;
}

.dashboard-toolbar {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 0.75rem;
  flex-wrap: wrap;
  padding: 0 0.1rem 0.2rem;
}

.dashboard-toolbar h2 {
  margin: 0;
  color: var(--app-text);
  font-size: clamp(1rem, 1.5vw, 1.3rem);
  font-weight: 800;
  line-height: 1.1;
  letter-spacing: 0;
}

.month-select {
  min-width: 11rem;
}

.dashboard-summary {
  display: grid;
  grid-template-columns: minmax(14rem, 1.2fr) repeat(3, minmax(0, 1fr));
  gap: 0.65rem;
}

.balance-card {
  min-height: 5.6rem;
}

.balance-card :deep(.p-card-content) {
  height: 100%;
}

.balance-content {
  display: flex;
  align-items: center;
  height: 100%;
}

.balance-content p,
.balance-content h3 {
  margin: 0;
}

.balance-content p {
  color: var(--app-text-muted);
  font-size: 0.72rem;
  font-weight: 800;
}

.balance-content h3 {
  margin-top: 0.15rem;
  color: currentColor;
  font-size: clamp(1.05rem, 1.65vw, 1.35rem);
  font-weight: 800;
  line-height: 1.08;
}

.balance-card.positive {
  color: var(--orbit-cyan);
}

.balance-card.negative {
  color: var(--orbit-pink);
}

.dashboard-grid {
  display: grid;
  grid-template-columns: repeat(12, 1fr);
  gap: 0.65rem;
}

.span-8 {
  grid-column: span 8;
}

.span-12 {
  grid-column: 1 / -1;
}

.span-4 {
  grid-column: span 4;
}

.span-7 {
  grid-column: span 7;
}

.span-5 {
  grid-column: span 5;
}

.card-chart {
  position: relative;
  width: 100%;
  height: clamp(15rem, 35vh, 22rem);
  overflow-x: auto;
}

.mini-chart {
  height: clamp(11rem, 24vh, 15rem);
}

.chart {
  width: 100%;
  height: 100%;
}

.dashboard-grid :deep(.p-card) {
  height: 100%;
}

.dashboard-grid :deep(.p-card-body) {
  height: 100%;
}

.dashboard-grid :deep(.p-card-title h3) {
  margin: 0;
  font-size: clamp(0.92rem, 1.25vw, 1.05rem);
}

.card-title-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  flex-wrap: wrap;
}

.card-title-row small {
  color: var(--app-text-muted);
  font-size: 0.7rem;
}

.chart-period-actions {
  display: flex;
  align-items: center;
  gap: 0.65rem;
}

.chart-period-form {
  display: grid;
  gap: 1rem;
  min-width: min(22rem, 75vw);
}

.chart-period-form .label {
  display: block;
  margin-bottom: 0.4rem;
}

.chart-period-form small {
  display: block;
  margin-top: 0.5rem;
  color: var(--app-text-muted);
}

:global(.p-dialog.chart-period-dialog:not(.p-confirmdialog)) {
  --app-dialog-width: 42rem;
  height: auto !important;
}

:global(.chart-period-dialog .period-mode-switch) {
  display: flex;
  flex-wrap: wrap;
}

.category-indicators {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 0.55rem;
  margin-bottom: 0.75rem;
}

.category-indicators > div {
  padding: 0.7rem;
  border: 1px solid var(--app-border);
  border-radius: var(--app-radius);
  background: var(--app-surface-soft);
}

.category-indicators small,
.category-indicators strong,
.category-indicators span {
  display: block;
}

.category-indicators small,
.category-indicators span {
  color: var(--app-text-muted);
  font-size: 0.68rem;
}

.category-indicators strong {
  margin: 0.15rem 0;
}

.category-analysis {
  display: grid;
  grid-template-columns: minmax(14rem, 0.8fr) minmax(18rem, 1.4fr);
  gap: 1rem;
  align-items: center;
}

.category-chart {
  height: 17rem;
}

.category-ranking {
  display: grid;
  gap: 0.4rem;
}

.ranking-row {
  display: grid;
  grid-template-columns: 1.5rem 0.55rem minmax(8rem, 1fr) auto;
  align-items: center;
  gap: 0.5rem;
  padding: 0.55rem;
  border-bottom: 1px solid var(--app-border);
}

.rank {
  color: var(--app-text-muted);
  font-weight: 800;
}

.category-dot {
  width: 0.55rem;
  height: 0.55rem;
  border-radius: 999px;
}

.ranking-row div strong,
.ranking-row div small {
  display: block;
}

.ranking-row small {
  color: var(--app-text-muted);
  font-size: 0.68rem;
}

.ranking-value {
  text-align: right;
}

.chart-type-switch {
  flex: 0 0 auto;
}

.chart-type-switch :deep(.p-togglebutton) {
  padding: 0.35rem 0.65rem;
  font-size: 0.72rem;
  font-weight: 800;
}

.summary-sections {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0.65rem;
}

.summary-section {
  min-width: 0;
  padding: 0.85rem;
  border: 1px solid var(--app-border);
  border-radius: var(--app-radius);
  background: color-mix(in srgb, var(--app-surface-soft), transparent 28%);
}

.summary-section header {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  margin-bottom: 0.7rem;
}

.summary-section header span {
  width: 0.5rem;
  height: 0.5rem;
  border-radius: 999px;
  background: var(--orbit-purple);
  flex: 0 0 auto;
}

.summary-section h4 {
  margin: 0;
  color: var(--app-text);
  font-size: 0.82rem;
  font-weight: 800;
  letter-spacing: 0;
}

.summary-section.success header span {
  background: var(--orbit-cyan);
}

.summary-section.danger header span,
.summary-section.negative header span {
  background: var(--orbit-pink);
}

.summary-section.positive header span {
  background: var(--orbit-cyan);
}

.summary-items {
  display: grid;
  gap: 0.55rem;
}

.summary-item {
  display: flex;
  justify-content: space-between;
  gap: 0.75rem;
  min-width: 0;
  padding-top: 0.55rem;
  border-top: 1px solid var(--app-border);
}

.summary-item:first-child {
  padding-top: 0;
  border-top: 0;
}

.summary-item div {
  min-width: 0;
}

.summary-item span,
.summary-item small {
  color: var(--app-text-muted);
  font-size: 0.72rem;
  font-weight: 700;
}

.summary-item strong {
  display: block;
  margin-top: 0.1rem;
  color: var(--app-text);
  font-size: 0.9rem;
  font-weight: 800;
  line-height: 1.15;
}

.summary-item small {
  align-self: end;
  max-width: 9rem;
  text-align: right;
  line-height: 1.2;
}

@media (max-width: 1024px) {
  .span-8,
  .span-4,
  .span-7,
  .span-5 {
    grid-column: 1 / -1;
  }

  .dashboard-summary {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .summary-sections {
    grid-template-columns: 1fr;
  }

  .category-analysis {
    grid-template-columns: 1fr;
  }

  .category-indicators {
    grid-template-columns: repeat(2, 1fr);
  }
}

@media (max-width: 640px) {
  .dashboard-summary {
    grid-template-columns: 1fr;
  }

  .month-select {
    width: 100%;
  }

  .card-chart,
  .mini-chart {
    height: 18rem;
  }

  .category-indicators {
    grid-template-columns: 1fr;
  }

  .ranking-row {
    grid-template-columns: 1.5rem 0.55rem 1fr;
  }

  .ranking-value {
    grid-column: 3;
    text-align: left;
  }
}
</style>
