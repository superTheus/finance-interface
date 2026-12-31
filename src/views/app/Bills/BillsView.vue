<script setup lang="ts">
import { Api } from '@/services/api';
import { useUserStore } from '@/stores/user';
import type { BankAccounts, Bills, BillScope, BillsRequest, Categories, Contact, CreditCard, FilterBill, PartialBills, PaymentsForms, ResumeBills } from '@/types/types';
import { computed, ref, watch } from 'vue';
import moment from 'moment';
import { Utils } from '@/services/utils';
import { createIdempotencyKey } from '@/services/idempotency';
import ModalFilters from '@/components/ModalFilters.vue';
import ValuesTotals from '@/components/ValuesTotals.vue';
import type { MenuItem } from 'primevue/menuitem';
import { mounths } from '@/constants/constants';
import { useConfirm } from 'primevue/useconfirm';
import { useToast } from 'primevue/usetoast';

const user = useUserStore();
const confirm = useConfirm();
const toast = useToast();
const api = new Api();
const utils = new Utils();
const bills = ref<Bills[]>([]);
const page = ref(0);
const total = ref(0);
const rowsPerPage = ref(10);
const rowsPerPageOptions = [5, 10, 20, 50, 100];
const typeOptions: { label: string; value: FilterBill['type'] }[] = [
  { label: 'Todas', value: 'TO' },
  { label: 'Receitas', value: 'R' },
  { label: 'Despesas', value: 'D' },
];
const showFilter = ref(false);
const showDialogPayment = ref(false);
const showDialogForm = ref(false);
const isEditMode = ref(false);
const forms = ref<PaymentsForms[]>([]);
const creditCards = ref<CreditCard[]>([]);
const bankAccounts = ref<BankAccounts[]>([]);
const categories = ref<Categories[]>([]);
const contacts = ref<Contact[]>([]);
const accountSelected = ref<Bills>();
const accountToEdit = ref<Bills | null>(null);
const accountToPay = ref<Bills | null>(null);
const saving = ref(false);
let createRequestKey = createIdempotencyKey();
const loadingBills = ref(false);
let latestBillsRequest = 0;
let latestResumeRequest = 0;
const loadingResumes = ref(true);
const resumeError = ref('');

const formAccount = ref<{
  tipo: "D" | "R",
  titulo: string;
  valor: number;
  vencimento?: Date;
  descricao?: string;
  pagoOptions: {
    name: string;
    value: string;
  }[];
  status: 'PA' | 'PE';
  data_pagamento?: Date;
  valor_pago?: number;
  contaParcelada?: "S" | "N";
  contaFrequente?: "S" | "N";
  total_parcelas?: number;
  frequencia?: number;
  formaPagamento?: PaymentsForms;
  creditCard?: CreditCard;
  cardInstallments: number;
  dataCompra: Date;
  bankAccount?: BankAccounts;
  category?: Categories | null;
  contact?: Contact | null;
  valorPago: number;
  dataPagamento?: Date;
}>({
  tipo: "D",
  titulo: '',
  valor: 0,
  status: 'PE',
  pagoOptions: [
    { name: 'Pago', value: 'PA' },
    { name: 'Pendente', value: 'PE' }
  ],
  contaParcelada: "N",
  contaFrequente: "N",
  frequencia: 2,
  total_parcelas: 2,
  valorPago: 0,
  cardInstallments: 1,
  dataCompra: moment().toDate(),
});

const showDialogScope = ref(false);
const savingScope = ref<BillScope | null>(null);
const pendingUpdate = ref<{
  account: Bills;
  bill: PartialBills;
  related: { anteriores: number; proximas: number };
  /** Editor contents to go back to; absent when deleting. */
  form?: typeof formAccount.value;
} | null>(null);

const filter = ref<BillsRequest>({
  filter: {
    id_usuario: user.user?.id || 0,
    deletado: 'N',
  },
  date_ranger: {
    start_date: moment().startOf('month').format('YYYY-MM-DD'),
    end_date: moment().endOf('month').format('YYYY-MM-DD'),
  },
  limit: rowsPerPage.value,
  offset: 0,
  order: {
    cols: ["vencimento"],
    direction: "ASC"
  }
});

const filterOptions = ref<FilterBill>({
  period: {
    label: 'Mês Atual',
    value: 1
  },
  month: {
    label: mounths.find(m => m.value === moment().month() + 1)?.label || '',
    value: mounths.find(m => m.value === moment().month() + 1)?.value || 0
  },
  radioTypeFilterPeriod: 'mounth',
  statusFilter: 'TO',
  type: 'TO',
  search: '',
  categoryIds: [],
  contactIds: [],
  datePeriod: [moment().startOf('month').toDate(), moment().toDate()]
});

const resumeBills = ref<ResumeBills>({
  quantidadeFaltaPagar: 0,
  quantidadePaga: 0,
  quantidadeTotalPagar: 0,
  quantidadeFaltaReceber: 0,
  quantidadeRecebida: 0,
  quantidadeTotalReceber: 0,
  totalPagar: 0,
  totalFaltaPagar: 0,
  totalPago: 0,
  totalReceber: 0,
  totalFaltaReceber: 0,
  totalRecebido: 0,
  saldo: 0
});

const items = ref<{
  data: Bills;
  items: MenuItem[];
}[]>();

const availableCategories = computed(() => categories.value.filter((category) =>
  (category.ativo === 'S' || isEditMode.value && category.id === accountToEdit.value?.id_categoria)
  && [formAccount.value.tipo, 'A'].includes(category.tipo)
));
const isInvoiceEdit = computed(() => isEditMode.value && accountToEdit.value?.origem_cartao === 'fatura');
const isPaidEdit = computed(() => isEditMode.value && accountToEdit.value?.status === 'PA');
const accountPaymentForms = computed(() => formAccount.value.tipo === 'R' || isInvoiceEdit.value
  ? forms.value.filter((form) => form.descricao !== 'CARTÃO DE CRÉDITO')
  : forms.value
);
const isCreditPayment = computed(() => !isInvoiceEdit.value && formAccount.value.formaPagamento?.descricao === 'CARTÃO DE CRÉDITO');
const accountInstallmentOptions = computed(() => Array.from(
  { length: formAccount.value.creditCard?.limite_parcelas ?? 0 },
  (_, index) => ({ label: `${index + 1}x`, value: index + 1 })
));

const formPayment = ref<{
  formaPagamento: PaymentsForms;
  bankAccount: BankAccounts;
  valorPago: number;
  dataPagamento: Date;
  creditCard?: CreditCard;
  cardInstallments: number;
}>({
  formaPagamento: {} as PaymentsForms,
  bankAccount: {} as BankAccounts,
  dataPagamento: moment().toDate(),
  valorPago: 0,
  cardInstallments: 1,
});
const isCreditOnPayment = computed(() => formPayment.value.formaPagamento?.descricao === 'CARTÃO DE CRÉDITO');
const paymentInstallmentOptions = computed(() => Array.from(
  { length: formPayment.value.creditCard?.limite_parcelas ?? 0 },
  (_, index) => ({ label: `${index + 1}x`, value: index + 1 })
));
const availablePaymentForms = computed(() =>
  accountSelected.value?.tipo === 'R' || accountSelected.value?.origem_cartao === 'fatura'
    ? forms.value.filter((form) => form.descricao !== 'CARTÃO DE CRÉDITO')
    : forms.value
);

function accountError(error: unknown): string {
  if (typeof error === 'object' && error && 'message' in error) {
    return String((error as { message: string }).message);
  }
  return 'Não foi possível salvar a conta.';
}

const ChipsFilter = ref<{
  label: string;
  data: FilterBill;
  remove: () => void;
}[]>([{
  label: `Mês Atual`,
  data: filterOptions.value,
  remove: () => {
    ChipsFilter.value = ChipsFilter.value.filter((chip) => chip.data.period.value !== filterOptions.value.period.value);
    applyFilter({
      ...filterOptions.value,
      period: {
        label: 'Mês Atual',
        value: 1
      }
    });
  }
}]);

async function loadBills(): Promise<void> {
  const requestId = ++latestBillsRequest;
  const requestedOffset = filter.value.offset || 0;
  const dateRange = filter.value.date_ranger || {
    start_date: moment().startOf('month').format('YYYY-MM-DD'),
    end_date: moment().endOf('month').format('YYYY-MM-DD'),
  };

  loadingBills.value = true;

  try {
    const response = await api.findBills({
      filter: {
        ...filter.value.filter,
        vencimento: {
          BETWEEN: [dateRange.start_date, dateRange.end_date],
        },
      },
      limit: filter.value.limit,
      offset: requestedOffset,
      order: filter.value.order,
      search: filter.value.search,
    });

    if (requestId !== latestBillsRequest) return;

    const rows = Array.isArray(response.data) ? response.data : [];
    const recordsTotal = Number(response.total) || 0;

    if (!rows.length && recordsTotal > 0 && requestedOffset > 0) {
      page.value = 0;
      filter.value.offset = 0;
      await loadBills();
      return;
    }

    total.value = recordsTotal;
    bills.value = rows;
  } catch (error) {
    if (requestId !== latestBillsRequest) return;

    toast.add({
      severity: 'error',
      summary: 'Erro ao carregar contas',
      detail: error instanceof Error ? error.message : 'Não foi possível carregar a listagem.',
      life: 4000,
    });
  } finally {
    if (requestId === latestBillsRequest) loadingBills.value = false;
  }
}

async function loadResumes(): Promise<void> {
  const requestId = ++latestResumeRequest;
  loadingResumes.value = true;
  resumeError.value = '';
  try {
    const data = await api.resumes({
      base: 'vencimento',
      inicio: filter.value.date_ranger?.start_date || moment().startOf('month').format('YYYY-MM-DD'),
      fim: filter.value.date_ranger?.end_date || moment().endOf('month').format('YYYY-MM-DD'),
      usuario: filter.value.filter?.id_usuario || user.user?.id || 0
    });
    if (requestId !== latestResumeRequest) return;
    resumeBills.value = data;
  } catch {
    if (requestId === latestResumeRequest) resumeError.value = 'Não foi possível carregar os totais deste período.';
  } finally {
    if (requestId === latestResumeRequest) loadingResumes.value = false;
  }
}

function loadAllData() {
  loadBills();
  loadResumes();
  Promise.all([
    api.payments(),
    api.findBankAccounts({
      filter: {
        id_usuario: user.user?.id || 0
      }
    }),
    api.findCategories({}),
    api.listCreditCards(),
    api.listContacts()
  ]).then(([payments, accounts, categoryResponse, cards, contactList]) => {
    forms.value = payments;
    bankAccounts.value = accounts.data;
    categories.value = categoryResponse.data;
    creditCards.value = cards;
    contacts.value = contactList;

    formPayment.value.formaPagamento = payments[0];
    formPayment.value.bankAccount = accounts.data.find((account) => account.principal === 'S') || accounts.data[0];
  }).catch((error) => {
    toast.add({ severity: 'error', summary: 'Erro ao carregar opções da conta', detail: accountError(error), life: 4000 });
  });
}

function validAmount(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0
    && Number.isSafeInteger(Math.round(value * 100))
    && Math.abs(value * 100 - Math.round(value * 100)) < 0.000001;
}

function validDate(value: unknown): value is Date {
  return value instanceof Date && Number.isFinite(value.getTime());
}

function validateAccount(): boolean {
  if (!formAccount.value.titulo.trim() || formAccount.value.titulo.trim().length > 100
    || !isPaidEdit.value && (!validAmount(formAccount.value.valor) || !validDate(formAccount.value.vencimento))) {
    toast.add({ severity: 'warn', summary: 'Confira os dados da conta', detail: 'Informe título de até 100 caracteres, valor positivo com até duas casas decimais e vencimento válido.', life: 4000 });
    return false;
  }
  if (isCreditPayment.value && !isPaidEdit.value && (!formAccount.value.creditCard || !validDate(formAccount.value.dataCompra)
    || !Number.isInteger(formAccount.value.cardInstallments) || formAccount.value.cardInstallments < 1
    || formAccount.value.cardInstallments > formAccount.value.creditCard.limite_parcelas
    || formAccount.value.cardInstallments > Math.round(formAccount.value.valor * 100))) {
    toast.add({ severity: 'warn', summary: 'Confira os dados do cartão', detail: 'Selecione um cartão, uma data válida e a quantidade de parcelas permitida.', life: 4000 });
    return false;
  }
  return true;
}

const createBill = () => {
  if (saving.value || !validateAccount()) return;
  // The card splits a purchase by itself, so there only the recurrence applies.
  const isInstallment = !isCreditPayment.value && formAccount.value.contaParcelada === 'S';
  const isRecurring = formAccount.value.contaFrequente === 'S';
  const isSeries = isInstallment || isRecurring;
  const quantity = isInstallment ? formAccount.value.total_parcelas : formAccount.value.frequencia;
  if (isSeries && (!Number.isInteger(quantity) || Number(quantity) < 2 || Number(quantity) > 120
    || isInstallment && isRecurring
    || isInstallment && Number(quantity) > Math.round(formAccount.value.valor * 100))) {
    toast.add({ severity: 'warn', summary: 'Quantidade inválida', detail: 'Informe de 2 a 120 ocorrências e ao menos R$ 0,01 por parcela.', life: 4000 });
    return;
  }
  const creatingPaid = !isCreditPayment.value && !isSeries && formAccount.value.status === 'PA';
  if (creatingPaid && (!validAmount(formAccount.value.valorPago) || formAccount.value.valorPago > formAccount.value.valor
    || !formAccount.value.formaPagamento?.id || !formAccount.value.bankAccount?.id || !validDate(formAccount.value.dataPagamento))) {
    toast.add({ severity: 'warn', summary: 'Confira o pagamento', detail: 'Informe valor pago positivo até o valor da conta, forma de pagamento, conta bancária e data válida.', life: 4000 });
    return;
  }
  saving.value = true;
  const bill: Bills = {
    chave_idempotencia: createRequestKey,
    id_usuario: user.user?.id || 0,
    titulo: formAccount.value.titulo.trim(),
    tipo: formAccount.value.tipo,
    valor: formAccount.value.valor,
    vencimento: moment(formAccount.value.vencimento).format('YYYY-MM-DD'),
    descricao: formAccount.value.descricao || '',
    status: formAccount.value.status,
    id_categoria: formAccount.value.category?.id,
    id_contato: formAccount.value.contact?.id ?? null,
    id_forma_pagamento: formAccount.value.formaPagamento?.id ?? null,
  }

  if (isCreditPayment.value) {
    bill.id_cartao_credito = formAccount.value.creditCard?.id;
    bill.data_compra = moment(formAccount.value.dataCompra).format('YYYY-MM-DD');
    bill.parcelas_cartao = formAccount.value.cardInstallments;
    bill.status = 'PE';
  } else if (isInstallment) {
    bill.parcelas = formAccount.value.total_parcelas;
    bill.status = 'PE';
  }

  if (isRecurring) {
    bill.frequencia = formAccount.value.frequencia;
    bill.status = 'PE';
  }

  if (creatingPaid) {
    bill.id_forma_pagamento = formAccount.value.formaPagamento!.id;
    bill.id_conta_bancaria = formAccount.value.bankAccount!.id;
    bill.data_pagamento = moment(formAccount.value.dataPagamento).format('YYYY-MM-DD');
    bill.valor_pago = formAccount.value.valorPago;
  }

  api.createBills(bill).then(() => {
    createRequestKey = createIdempotencyKey();
    showDialogForm.value = false;
    loadBills();
    loadResumes();
  }).catch((error) => {
    toast.add({
      severity: 'error',
      summary: 'Erro',
      detail: accountError(error),
      life: 3000
    });
  }).finally(() => {
    saving.value = false;
  });
}

const paymentBill = (bill: Bills) => {
  if (saving.value) return;
  saving.value = true;
  const valorPago = Number(formPayment.value.valorPago);
  if (!isCreditOnPayment.value && valorPago > Number(bill.valor || 0)) {
    toast.add({
      severity: 'error',
      summary: 'Erro',
      detail: 'Valor pago não pode ser maior que o valor da conta',
      life: 3000
    });
    saving.value = false;
    return;
  }
  if (!isCreditOnPayment.value && !validAmount(valorPago)) {
    toast.add({ severity: 'warn', summary: 'Informe um valor pago maior que zero', life: 3000 });
    saving.value = false;
    return;
  }

  if (!formPayment.value.formaPagamento?.id || !validDate(formPayment.value.dataPagamento)
    || !isCreditOnPayment.value && !formPayment.value.bankAccount?.id) {
    toast.add({ severity: 'warn', summary: 'Confira o pagamento', detail: 'Selecione forma de pagamento, conta bancária e data válida.', life: 4000 });
    saving.value = false;
    return;
  }

  const update: PartialBills = { id_forma_pagamento: formPayment.value.formaPagamento.id };
  if (isCreditOnPayment.value) {
    if (!formPayment.value.creditCard || !Number.isInteger(formPayment.value.cardInstallments) || formPayment.value.cardInstallments < 1
      || formPayment.value.cardInstallments > formPayment.value.creditCard.limite_parcelas) {
      toast.add({ severity: 'warn', summary: 'Selecione um cartão e a quantidade de parcelas', life: 3500 });
      saving.value = false;
      return;
    }
    update.status = 'PE';
    update.id_cartao_credito = formPayment.value.creditCard.id;
    update.parcelas_cartao = formPayment.value.cardInstallments;
    update.data_compra = moment(formPayment.value.dataPagamento).format('YYYY-MM-DD');
    update.id_conta_bancaria = undefined;
    update.data_pagamento = undefined;
    update.valor_pago = undefined;
  } else {
    update.status = 'PA';
    update.id_conta_bancaria = formPayment.value.bankAccount.id;
    update.data_pagamento = moment(formPayment.value.dataPagamento).format('YYYY-MM-DD');
    update.valor_pago = valorPago;
  }

  api.updateBills(bill.id || 0, update).then(() => {
    showDialogPayment.value = false;
    showDialogForm.value = false;
    loadBills();
    loadResumes();
  }).catch((error) => {
    toast.add({ severity: 'error', summary: 'Erro ao atualizar conta', detail: accountError(error), life: 4000 });
  }).finally(() => { saving.value = false; });
}

const updateBill = async () => {
  if (saving.value || !validateAccount()) return;
  saving.value = true;
  const currentAccount = isEditMode.value ? accountToEdit.value : accountToPay.value;

  if (!currentAccount) {
    toast.add({
      severity: 'error',
      summary: 'Erro',
      detail: 'Nenhuma conta selecionada',
      life: 3000
    });
    saving.value = false;
    return;
  }

  const bill: PartialBills = {
    titulo: formAccount.value.titulo.trim(),
    descricao: formAccount.value.descricao || '',
    id_categoria: formAccount.value.category === undefined
      ? currentAccount.id_categoria ?? null : formAccount.value.category?.id ?? null,
    id_contato: formAccount.value.contact === undefined
      ? currentAccount.id_contato ?? null : formAccount.value.contact?.id ?? null,
  };
  if (!isPaidEdit.value) {
    bill.tipo = formAccount.value.tipo;
    bill.valor = formAccount.value.valor;
    bill.vencimento = moment(formAccount.value.vencimento).format('YYYY-MM-DD');
    bill.id_forma_pagamento = formAccount.value.formaPagamento?.id ?? null;
  }
  if (isCreditPayment.value && !isPaidEdit.value) {
    bill.id_cartao_credito = formAccount.value.creditCard?.id ?? null;
    bill.data_compra = moment(formAccount.value.dataCompra).format('YYYY-MM-DD');
    bill.parcelas_cartao = formAccount.value.cardInstallments;
  }

  try {
    const related = currentAccount.token_unico && currentAccount.num_parcela
      ? await api.relatedBills(currentAccount.id || 0) : { anteriores: 0, proximas: 0 };
    if (related.anteriores + related.proximas > 0) {
      // Closing the editor resets its form, so keep what is needed to save or to go back.
      pendingUpdate.value = { account: currentAccount, bill, related, form: formAccount.value };
      showDialogForm.value = false;
      showDialogScope.value = true;
      return;
    }
    await api.updateBills(currentAccount.id || 0, bill);
    showDialogPayment.value = false;
    showDialogForm.value = false;
    loadBills();
    loadResumes();
  } catch (error) {
    toast.add({ severity: 'error', summary: 'Erro ao atualizar conta', detail: accountError(error), life: 4000 });
  } finally {
    saving.value = false;
  }
}

const isScopeDelete = computed(() => pendingUpdate.value?.bill.deletado === 'S');
const scopeOptions = computed(() => {
  const { anteriores, proximas } = pendingUpdate.value?.related ?? { anteriores: 0, proximas: 0 };
  const verb = isScopeDelete.value ? 'Excluir' : 'Alterar';
  return [
    { value: 'somente' as const, label: `${verb} somente essa`, others: 0, disabled: false },
    { value: 'proximas' as const, label: `${verb} essa e as próximas`, others: proximas, disabled: !proximas },
    { value: 'anteriores' as const, label: `${verb} essa e as anteriores`, others: anteriores, disabled: !anteriores },
    { value: 'todas' as const, label: `${verb} essa, as próximas e anteriores`, others: anteriores + proximas, disabled: false },
  ];
});

const saveWithScope = async (scope: BillScope) => {
  if (saving.value || !pendingUpdate.value) return;
  const { account, bill } = pendingUpdate.value;
  const deleting = isScopeDelete.value;
  const done = deleting ? 'excluída' : 'alterada';
  saving.value = true;
  savingScope.value = scope;
  try {
    const result = await api.updateBills(account.id || 0, { ...bill, escopo: scope });
    const changed = result.contas_alteradas ?? 1;
    const preserved = result.contas_pagas_preservadas ?? 0;
    toast.add({
      severity: 'success',
      summary: changed === 1 ? `Conta ${done}` : `${changed} contas ${done}s`,
      detail: !preserved ? undefined : deleting
        ? `${preserved} já ${preserved === 1 ? 'paga foi mantida' : 'pagas foram mantidas'}.`
        : `${preserved} já ${preserved === 1 ? 'paga manteve' : 'pagas mantiveram'} valor, vencimento e pagamento.`,
      life: 4000,
    });
    showDialogScope.value = false;
    loadBills();
    loadResumes();
  } catch (error) {
    toast.add({ severity: 'error', summary: deleting ? 'Erro ao excluir conta' : 'Erro ao atualizar conta', detail: accountError(error), life: 5000 });
  } finally {
    saving.value = false;
    savingScope.value = null;
  }
};

const backToEdit = () => {
  if (saving.value || !pendingUpdate.value?.form) return;
  isEditMode.value = true;
  accountToEdit.value = pendingUpdate.value.account;
  formAccount.value = pendingUpdate.value.form;
  showDialogScope.value = false;
  showDialogForm.value = true;
};

const deleteBill = ({ success, error }: { success?: () => void, error?: () => void }) => {
  api.updateBills(accountSelected.value?.id || 0, {
    deletado: 'S'
  }).then(() => {
    loadBills();
    loadResumes();

    if (success) {
      success();
    }
  }).catch(() => {
    if (error) {
      error();
    }
  });
}

const removeFromCard = async (bill: Bills) => {
  if (!bill.id || saving.value) return;
  saving.value = true;
  try {
    await api.updateBills(bill.id, { id_forma_pagamento: null });
    toast.add({ severity: 'success', summary: 'Compra retirada do cartão', detail: 'A fatura foi recalculada.', life: 3500 });
    await loadBills();
    loadResumes();
  } catch (error) {
    toast.add({ severity: 'error', summary: 'Erro ao retirar do cartão', detail: accountError(error), life: 4000 });
  } finally {
    saving.value = false;
  }
};

const setCardPurchasePaid = async (bill: Bills, paid: boolean) => {
  if (!bill.id || saving.value) return;
  saving.value = true;
  try {
    await api.updateBills(bill.id, paid ? {
      status: 'PA',
      valor_pago: Number(bill.valor),
      data_pagamento: moment().format('YYYY-MM-DD'),
    } : { status: 'PE' });
    toast.add({ severity: 'success', summary: paid ? 'Baixa da compra registrada' : 'Baixa da compra desfeita', life: 3000 });
    await loadBills();
    loadResumes();
  } catch (error) {
    toast.add({ severity: 'error', summary: 'Erro ao atualizar a compra', detail: accountError(error), life: 4000 });
  } finally {
    saving.value = false;
  }
};

const reopenBill = async (bill: Bills) => {
  if (!bill.id || saving.value) return;
  saving.value = true;
  try {
    await api.updateBills(bill.id, { status: 'PE' });
    toast.add({ severity: 'success', summary: 'Baixa desfeita', detail: 'A conta voltou a ficar pendente e o saldo bancário foi atualizado.', life: 4000 });
    await loadBills();
    loadResumes();
  } catch (error) {
    toast.add({ severity: 'error', summary: 'Não foi possível desfazer a baixa', detail: accountError(error), life: 5000 });
  } finally {
    saving.value = false;
  }
};

const close = () => {
  showFilter.value = false;
}

const applyFilter = (filterSelected: FilterBill) => {
  const currentFilters = { ...filter.value }
  ChipsFilter.value = [];

  page.value = 0;
  currentFilters.offset = 0;

  const addChip = (label: string, data: FilterBill, key: string, resetValue: unknown) => {
    ChipsFilter.value.push({
      label,
      data,
      remove: () => {
        ChipsFilter.value = ChipsFilter.value.filter((chip) => chip.data[key as keyof FilterBill] !== data[key as keyof FilterBill]);
        applyFilter({
          ...data,
          [key]: resetValue
        });
      }
    });
  };

  const search = filterSelected.search.trim();
  if (search) {
    addChip(`Busca: ${search}`, filterSelected, 'search', '');
    currentFilters.search = search;
  } else {
    delete currentFilters.search;
  }

  const categoryIds = [...new Set(filterSelected.categoryIds)];
  if (categoryIds.length) {
    categoryIds.forEach((categoryId) => {
      const category = categories.value.find((item) => item.id === categoryId);
      ChipsFilter.value.push({
        label: category?.nome || `Categoria ${categoryId}`,
        data: filterSelected,
        remove: () => applyFilter({
          ...filterSelected,
          categoryIds: categoryIds.filter((id) => id !== categoryId),
        }),
      });
    });
    currentFilters.filter = {
      ...currentFilters.filter,
      id_categoria: { IN: categoryIds },
    };
  } else {
    delete currentFilters.filter?.id_categoria;
  }

  const contactIds = [...new Set(filterSelected.contactIds)];
  if (contactIds.length) {
    contactIds.forEach((contactId) => {
      const contact = contacts.value.find((item) => item.id === contactId);
      ChipsFilter.value.push({
        label: contact?.nome || `Contato ${contactId}`,
        data: filterSelected,
        remove: () => applyFilter({
          ...filterSelected,
          contactIds: contactIds.filter((id) => id !== contactId),
        }),
      });
    });
    currentFilters.filter = {
      ...currentFilters.filter,
      id_contato: { IN: contactIds },
    };
  } else {
    delete currentFilters.filter?.id_contato;
  }

  if (filterSelected.statusFilter !== 'TO') {
    addChip(filterSelected.statusFilter === 'PA' ? 'Pagos' : 'Pendentes', filterSelected, 'statusFilter', 'TO');
    currentFilters.filter = {
      ...currentFilters.filter,
      status: filterSelected.statusFilter
    };
  } else {
    delete currentFilters.filter?.status;
  }

  if (filterSelected.type !== 'TO') {
    addChip(filterSelected.type === 'R' ? 'Receita' : 'Despesa', filterSelected, 'type', 'TO');
    currentFilters.filter = {
      ...currentFilters.filter,
      tipo: filterSelected.type
    };
  } else {
    delete currentFilters.filter?.tipo;
  }

  if (filterSelected.period.value === 1) {
    addChip(filterSelected.period.label, filterSelected, 'period', { label: 'Mês Atual', value: 1 });
    currentFilters.date_ranger = {
      start_date: moment().startOf('month').format('YYYY-MM-DD'),
      end_date: moment().endOf('month').format('YYYY-MM-DD')
    };
  } else if (filterSelected.period.value === 2) {
    addChip(filterSelected.period.label, filterSelected, 'period', { label: 'Próximo mês', value: 2 });
    currentFilters.date_ranger = {
      start_date: moment().add(1, 'month').startOf('month').format('YYYY-MM-DD'),
      end_date: moment().add(1, 'month').endOf('month').format('YYYY-MM-DD')
    };
  } else if (filterSelected.period.value === 3) {
    if (filterSelected.radioTypeFilterPeriod === 'mounth') {
      addChip(filterSelected.month.label, filterSelected, 'period', { label: 'Mês Atual', value: 1 });
      currentFilters.date_ranger = {
        start_date: moment().month(filterSelected.month.value - 1).startOf('month').format('YYYY-MM-DD'),
        end_date: moment().month(filterSelected.month.value - 1).endOf('month').format('YYYY-MM-DD')
      };
    } else {
      addChip(`${moment(filterSelected.datePeriod[0]).format('DD/MM/YYYY')} - ${moment(filterSelected.datePeriod[1]).format('DD/MM/YYYY')}`, filterSelected, 'period', { label: 'Mês Atual', value: 1 });
      currentFilters.date_ranger = {
        start_date: moment(filterSelected.datePeriod[0]).format('YYYY-MM-DD'),
        end_date: moment(filterSelected.datePeriod[1]).format('YYYY-MM-DD')
      };
    }
  }

  filter.value = {
    ...currentFilters
  };

  filterOptions.value = filterSelected;
  showFilter.value = false;
  loadBills();
  loadResumes();
}

const changePage = (event: { first: number }) => {
  page.value = event.first;
  filter.value.offset = event.first;
  loadBills();
};

const changeRowsPerPage = (rows: number) => {
  rowsPerPage.value = rows;
  filter.value.limit = rows;
  changePage({ first: 0 });
};

const changeType = (type: FilterBill['type']) => applyFilter({ ...filterOptions.value, type });

const confirmDelete = async (bill: Bills) => {
  if (saving.value) return;
  if (bill.token_unico && bill.num_parcela) {
    saving.value = true;
    try {
      const related = await api.relatedBills(bill.id || 0);
      // Paid accounts are never deleted in batch, so they are not offered.
      const anteriores = related.anteriores - related.anteriores_pagas;
      const proximas = related.proximas - related.proximas_pagas;
      if (anteriores + proximas > 0) {
        pendingUpdate.value = { account: bill, bill: { deletado: 'S' }, related: { anteriores, proximas } };
        showDialogScope.value = true;
        return;
      }
    } catch (error) {
      toast.add({ severity: 'error', summary: 'Erro ao excluir conta', detail: accountError(error), life: 4000 });
      return;
    } finally {
      saving.value = false;
    }
  }
  accountSelected.value = bill;
  confirm.require({
    message: 'Realmente deseja deletar a conta ?',
    header: 'Atenção',
    icon: 'pi pi-info-circle',
    rejectLabel: 'Cancel',
    rejectProps: {
      label: 'Cancel',
      severity: 'secondary',
      outlined: true
    },
    acceptProps: {
      label: 'Deletar',
      severity: 'danger'
    },
    accept: () => {
      deleteBill({
        success: () => {
          toast.add({
            severity: 'success',
            summary: 'Sucesso',
            detail: 'Conta deletada com sucesso',
            life: 3000
          });
        },
        error: () => {
          toast.add({
            severity: 'error',
            summary: 'Erro',
            detail: 'Erro ao deletar conta',
            life: 3000
          });
        }
      });
    }
  });
};

function resetFormPayment() {
  formPayment.value = {
    formaPagamento: forms.value[0],
    bankAccount: bankAccounts.value.find((account) => account.principal === 'S') || bankAccounts.value[0],
    dataPagamento: moment().toDate(),
    valorPago: 0,
    cardInstallments: 1,
  };
  accountToPay.value = null;
  accountSelected.value = undefined;
}

function resetFormEdit() {
  isEditMode.value = false;
  accountToEdit.value = null;
  formAccount.value = {
    tipo: "D",
    titulo: '',
    valor: 0,
    status: 'PE',
    pagoOptions: [
      { name: 'Pago', value: 'PA' },
      { name: 'Pendente', value: 'PE' }
    ],
    contaParcelada: "N",
    contaFrequente: "N",
    frequencia: 2,
    total_parcelas: 2,
    valorPago: 0,
    cardInstallments: 1,
    dataCompra: moment().toDate(),
  };
}

watch(bills, () => {
  const data = bills.value as Bills[];
  items.value = data.map((bill) => {
    const items = []

    if (bill.status !== 'PA' && bill.origem_cartao !== 'compra') {
      items.push({
        label: 'Dar baixa',
        icon: 'pi pi-arrow-circle-down',
        key: bill.id?.toString(),
        command: () => {
          accountToPay.value = { ...bill };
          formPayment.value.valorPago = Number(bill.valor);
          formPayment.value.formaPagamento = forms.value.find((payment) => payment.id === bill.id_forma_pagamento)
            || forms.value.find((payment) => payment.descricao !== 'CARTÃO DE CRÉDITO') || forms.value[0];
          formPayment.value.bankAccount = bankAccounts.value.find((bank) => bank.id === bill.id_conta_bancaria)
            || bankAccounts.value.find((bank) => bank.principal === 'S') || bankAccounts.value[0];
          accountSelected.value = bill;
          showDialogPayment.value = true;
        }
      });
    }

    if (bill.status === 'PA' && bill.origem_cartao !== 'compra') {
      items.push({
        label: 'Desfazer baixa',
        icon: 'pi pi-undo',
        command: () => confirm.require({
          header: 'Desfazer baixa',
          message: 'A conta voltará a ficar pendente e a movimentação bancária será revertida. Deseja continuar?',
          acceptLabel: 'Desfazer baixa',
          rejectLabel: 'Cancelar',
          accept: () => reopenBill(bill),
        }),
      });
    }

    if (bill.origem_cartao === 'compra') {
      items.push({
        label: bill.status === 'PA' ? 'Desfazer baixa da compra' : 'Dar baixa na compra',
        icon: bill.status === 'PA' ? 'pi pi-undo' : 'pi pi-check-circle',
        command: () => setCardPurchasePaid(bill, bill.status !== 'PA'),
      });
      if (bill.status !== 'PA') items.push({
        label: 'Retirar do cartão',
        icon: 'pi pi-undo',
        command: () => removeFromCard(bill),
      });
    }

    items.push(
      {
        label: 'Editar',
        icon: 'pi pi-pencil',
        command: () => {
          isEditMode.value = true;
          accountToEdit.value = { ...bill };
          accountSelected.value = bill;
          showDialogForm.value = true;

          formAccount.value.tipo = bill.tipo;
          formAccount.value.titulo = bill.titulo;
          formAccount.value.valor = Number(bill.valor);
          formAccount.value.vencimento = moment(bill.vencimento as string).toDate();
          formAccount.value.descricao = bill.descricao || '';
          formAccount.value.category = categories.value.find((category) => category.id === bill.id_categoria);
          formAccount.value.contact = contacts.value.find((contact) => contact.id === bill.id_contato);
          formAccount.value.formaPagamento = forms.value.find((payment) => payment.id === bill.id_forma_pagamento);
          formAccount.value.creditCard = creditCards.value.find((card) => card.id === bill.id_cartao_credito);
          formAccount.value.cardInstallments = bill.parcelas_cartao || 1;
          formAccount.value.dataCompra = moment(bill.data_compra || bill.vencimento as string).toDate();
        }
      }
    );

    if (bill.origem_cartao !== 'fatura') items.push(
      {
        label: 'Excluir',
        icon: 'pi pi-trash',
        command: () => {
          confirmDelete(bill);
        }
      }
    );

    return {
      data: bill,
      items: items
    };
  });
});

watch(() => formAccount.value.tipo, () => {
  if (formAccount.value.category && !availableCategories.value.some((category) => category.id === formAccount.value.category?.id)) {
    formAccount.value.category = null;
  }
});

watch(() => formAccount.value.creditCard?.id, () => {
  if (formAccount.value.cardInstallments > (formAccount.value.creditCard?.limite_parcelas ?? 0)) {
    formAccount.value.cardInstallments = 1;
  }
});

watch(() => formPayment.value.creditCard?.id, () => {
  if (formPayment.value.cardInstallments > (formPayment.value.creditCard?.limite_parcelas ?? 0)) {
    formPayment.value.cardInstallments = 1;
  }
});

watch(showDialogPayment, (newValue) => {
  if (!newValue) {
    resetFormPayment();
  }
});

watch(showDialogForm, (newValue) => {
  if (!newValue) {
    resetFormEdit();
  }
});

loadAllData();

</script>

<template>
  <section class="bills-page app-page">
    <div class="list-header">
      <div>
        <p class="eyebrow">Gestão financeira</p>
        <h2>Contas</h2>
        <span>Cadastre, acompanhe e liquide receitas e despesas.</span>
      </div>
      <div class="page-actions">
        <Button label="Filtrar" icon="pi pi-filter" class="p-button-secondary p-button-sm" @click="showFilter = true" />
        <Button label="Nova conta" icon="pi pi-plus" class="p-button-sm" @click="showDialogForm = true" />
      </div>
    </div>

    <div class="bill-filter-bar orbit-panel">
      <div class="filter-chips">
        <div v-for="item in ChipsFilter" :key="item.label">
          <Chip :label="item.label" removable>
            <template #removeicon="{ keydownCallback }">
              <i class="pi pi-minus-circle" @click="item.remove" @keydown="keydownCallback" />
            </template>
          </Chip>
        </div>
      </div>
    </div>

    <div class="resume-scope">
      <strong>Totais por vencimento do período</strong>
      <small>Receitas e despesas pelo vencimento, incluindo contas já pagas. Compras no cartão entram somente pelas faturas. Os filtros de busca, categoria, contato, tipo e situação afetam somente a lista.</small>
    </div>
    <Message v-if="resumeError" severity="error" :closable="false">{{ resumeError }} <Button label="Tentar novamente" size="small" text @click="loadResumes" /></Message>
    <template v-else-if="loadingResumes"><!-- carregamento exibido pelo loader global --></template>
    <div v-else class="card-resume-container">
      <ValuesTotals :value="resumeBills.saldo" label="Resultado do período" icon="pi pi-wallet"
        class="card-resume" :class="resumeBills.saldo >= 0 ? 'card-resume_green' : 'card-resume_danger'" />
      <ValuesTotals :value="resumeBills.totalPagar" label="Total de despesas" icon="pi pi-arrow-up-right"
        class="card-resume card-resume_danger" />
      <ValuesTotals :value="resumeBills.totalReceber" label="Total de receitas" icon="pi pi-arrow-down-left"
        class="card-resume card-resume_green" />
      <ValuesTotals :value="resumeBills.totalFaltaPagar" label="Falta pagar" icon="pi pi-clock"
        class="card-resume card-resume_danger" />
      <ValuesTotals :value="resumeBills.totalFaltaReceber" label="Falta receber" icon="pi pi-hourglass"
        class="card-resume card-resume_green" />
    </div>

    <div class="resume">
      <h3 aria-live="polite">{{ loadingBills ? '' : `${total} ${total === 1 ? 'conta encontrada' : 'contas encontradas'}` }}</h3>
      <div class="list-controls">
        <SelectButton :modelValue="filterOptions.type" :options="typeOptions" optionLabel="label" optionValue="value"
          :allowEmpty="false" size="small" aria-label="Tipo de conta" @update:modelValue="changeType" />
        <div class="rows-control">
          <label for="contas-por-pagina">Por página</label>
          <Select inputId="contas-por-pagina" :modelValue="rowsPerPage" :options="rowsPerPageOptions"
            size="small" @update:modelValue="changeRowsPerPage" />
        </div>
      </div>
    </div>

    <template v-if="loadingBills"><!-- carregamento exibido pelo loader global --></template>

    <div v-else-if="bills.length" class="responsive-table">
      <DataTable :value="bills" stripedRows tableStyle="min-width: 50rem" sortMode="multiple">
        <Column field="titulo" header="Título">
          <template #body="slotProps">
            {{ slotProps.data.titulo }}
            <Badge :value="slotProps.data.tipo === 'R' ? 'Receita' : 'Despesa'"
              :severity="slotProps.data.tipo === 'R' ? 'success' : 'danger'">
            </Badge>
            <Badge v-if="slotProps.data.origem_cartao" class="ml-2"
              :value="slotProps.data.origem_cartao === 'fatura' ? 'Fatura' : 'Compra no cartão'" severity="info" />
          </template>
        </Column>
        <Column field="valor" header="Valor">
          <template #body="slotProps">
            <span>{{ utils.formatCurrency(slotProps.data.status === 'PA'
              ? slotProps.data.valor_pago ?? slotProps.data.valor : slotProps.data.valor) }}</span>
            <small v-if="slotProps.data.status === 'PA'
              && slotProps.data.valor_pago != null && Number(slotProps.data.valor_pago) !== Number(slotProps.data.valor)"
              class="block">Valor original: {{ utils.formatCurrency(slotProps.data.valor) }}</small>
          </template>
        </Column>
        <Column field="id_categoria" header="Categoria">
          <template #body="slotProps">
            <Tag v-if="categories.find(category => category.id === slotProps.data.id_categoria)"
              :value="categories.find(category => category.id === slotProps.data.id_categoria)?.nome"
              severity="secondary" />
            <Tag v-else value="Sem categoria" severity="secondary" />
          </template>
        </Column>
        <Column field="id_contato" header="Contato">
          <template #body="slotProps">
            {{ contacts.find(contact => contact.id === slotProps.data.id_contato)?.nome ?? '—' }}
          </template>
        </Column>
        <Column field="status" header="Situação">
          <template #body="slotProps">
            <Badge :value="slotProps.data.status === 'PA' ? 'Pago' : 'Pendente'"
              :severity="slotProps.data.status === 'PA' ? 'success' : 'danger'" />
          </template>
        </Column>
        <Column field="vencimento" header="Vencimento">
          <template #body="slotProps">
            <span>{{ moment(slotProps.data.vencimento).format('DD/MM/YYYY') }}</span>
          </template>
        </Column>
        <Column field="opcoes" header="Opções">
          <template #body="slotProps">
            <div class="flex justify-content-center gap-2">
              <SplitButton label="Opções" size="small" outlined severity="secondary"
                :model="items?.find(item => item.data.id === slotProps.data.id)?.items || []" />
            </div>
          </template>
        </Column>
      </DataTable>
    </div>
    <div v-else class="empty-state orbit-panel">Nenhuma conta encontrada para os filtros selecionados.</div>

    <Paginator v-if="!loadingBills && total > rowsPerPage" :first="page" :rows="rowsPerPage"
      :totalRecords="total" @page="changePage" />
  </section>

  <ModalFilters :showFilter="showFilter" :filter-selected="filterOptions" :categories="categories" :contacts="contacts" @close="close" @apply-filters="applyFilter">
  </ModalFilters>

  <Dialog v-model:visible="showDialogPayment" modal header="Pagar Conta" class="finance-dialog payment-dialog">

    <template #header>
      <h2> Pagar Conta </h2>
    </template>

    <div class="value-pay">
      <h2 :class="accountSelected?.tipo === 'D' ? 'text-danger' : 'text-success'"> {{
        utils.formatCurrency(accountSelected?.valor || 0) }} </h2>
      <span :class="accountSelected?.tipo === 'D' ? 'text-danger' : 'text-success'"> Valor à {{ accountSelected?.tipo
        === 'D' ? 'Pagar' : 'Receber' }} </span>
    </div>

    <div v-if="!isCreditOnPayment" class="mt-3">
      <p>{{ accountSelected?.origem_cartao === 'fatura' ? 'Valor efetivamente pago:' : 'Valor Pago:' }}</p>
      <InputNumber v-model="formPayment.valorPago" date-format="dd/mm/yy" class="w-full mt-2" :minFractionDigits="2"
        :maxFractionDigits="2" fluid />
      <small>Informe até o valor em aberto. Em uma baixa parcial, o restante continua pendente com o vencimento original.</small>
    </div>

    <div class="mt-4">
      <p> Selecione Forma de Pagamento: </p>
      <Select v-model="formPayment.formaPagamento" :options="availablePaymentForms" optionLabel="descricao"
        placeholder="Selecione a forma" class="w-full mt-2" />
    </div>

    <div v-if="isCreditOnPayment" class="mt-3">
      <p>Cartão de crédito:</p>
      <Select v-model="formPayment.creditCard" :options="creditCards" optionLabel="nome"
        placeholder="Selecione o cartão" class="w-full mt-2" />
    </div>

    <div v-if="isCreditOnPayment" class="mt-3">
      <p>Parcelas nas faturas:</p>
      <Select v-model="formPayment.cardInstallments" :options="paymentInstallmentOptions"
        optionLabel="label" optionValue="value" :disabled="!formPayment.creditCard"
        placeholder="Selecione o cartão" class="w-full mt-2" />
    </div>

    <div v-if="!isCreditOnPayment" class="mt-3">
      <p> Selecione Conta Bancária: </p>
      <Select v-model="formPayment.bankAccount" :options="bankAccounts" optionLabel="descricao"
        placeholder="Selecione a conta bancária" class="w-full mt-2" />
    </div>

    <div class="mt-3">
      <p>{{ isCreditOnPayment ? 'Data da compra:' : 'Data do pagamento:' }}</p>
      <DatePicker v-model="formPayment.dataPagamento" date-format="dd/mm/yy" class="w-full mt-2" />
    </div>

    <template #footer>
      <div class="dialog-footer-actions mt-4">
        <Button label="Cancelar" class="p-button-secondary" @click="showDialogPayment = false" />
        <Button v-if="accountSelected" :label="isCreditOnPayment ? 'Registrar no cartão' : 'Pagar'" class="p-button-primary" :loading="saving" :disabled="saving || !formPayment.formaPagamento?.id || (!isCreditOnPayment && !formPayment.bankAccount?.id)"
          @click="() => paymentBill(accountSelected!)" />
      </div>
    </template>
  </Dialog>

  <Dialog v-model:visible="showDialogForm" modal :header="isEditMode ? 'Editar conta' : 'Adicionar conta'"
    class="finance-dialog bill-dialog">
    <form @submit.prevent="isEditMode ? updateBill() : createBill()">
      <Stepper v-if="!isEditMode" value="1" class="w-full" linear>
        <StepList>
          <Step value="1">Dados iniciais</Step>
          <Step v-if="!isCreditPayment" value="2">Parcelas</Step>
          <Step v-if="!isCreditPayment && formAccount.contaParcelada === 'N' && formAccount.contaFrequente === 'N'" value="3">Pagamento
          </Step>
        </StepList>
        <StepPanels>
          <StepPanel v-slot="{ activateCallback }" value="1">
            <div class="form-section form-grid">
              <FloatLabel class="mt-4 w-full full">
                <Select v-model="formAccount.tipo" :options="[
                  { name: 'Despesa', value: 'D' },
                  { name: 'Receita', value: 'R' },
                ]" optionLabel="name" optionValue="value" placeholder="Selecione" class="w-full" />
                <label for="titulo">Tipo de Conta</label>
              </FloatLabel>

              <FloatLabel variant="on" class="mt-4 w-full full">
                <Select inputId="categoria-conta" v-model="formAccount.category" :options="availableCategories"
                  optionLabel="nome" filter filterPlaceholder="Buscar categoria" showClear class="w-full"
                  emptyFilterMessage="Nenhuma categoria encontrada" />
                <label for="categoria-conta">Categoria (opcional)</label>
              </FloatLabel>

              <FloatLabel variant="on" class="mt-4 w-full full">
                <Select inputId="contato-conta" v-model="formAccount.contact" :options="contacts"
                  optionLabel="nome" filter filterPlaceholder="Buscar contato" showClear class="w-full"
                  emptyMessage="Nenhum contato cadastrado" emptyFilterMessage="Nenhum contato encontrado" />
                <label for="contato-conta">Contato (opcional)</label>
              </FloatLabel>

              <FloatLabel class="mt-4 w-full full">
                <InputText id="titulo" v-model="formAccount.titulo" class="w-full" />
                <label for="titulo">Título</label>
              </FloatLabel>

              <FloatLabel class="mt-4 w-full">
                <InputNumber id="valor" v-model="formAccount.valor" class="w-full" :minFractionDigits="2"
                  :maxFractionDigits="2" fluid />
                <label for="valor">Valor</label>
              </FloatLabel>

              <FloatLabel class="mt-4 w-full">
                <DatePicker id="vencimento" v-model="formAccount.vencimento" date-format="dd/mm/yy" class="w-full" />
                <label for="vencimento">Data Vencimento</label>
              </FloatLabel>

              <div class="full">
                <label class="label" for="forma-pagamento-conta">Forma de pagamento (opcional)</label>
                <Select inputId="forma-pagamento-conta" v-model="formAccount.formaPagamento" :options="formAccount.tipo === 'R' ? forms.filter(form => form.descricao !== 'CARTÃO DE CRÉDITO') : forms"
                  optionLabel="descricao" showClear placeholder="Definir antes da baixa" class="w-full" />
              </div>

              <template v-if="isCreditPayment">
                <div>
                  <label class="label" for="cartao-conta">Cartão de crédito *</label>
                  <Select inputId="cartao-conta" v-model="formAccount.creditCard" :options="creditCards"
                    optionLabel="nome" placeholder="Selecione o cartão" class="w-full" />
                </div>
                <div>
                  <label class="label" for="parcelas-cartao-conta">Parcelas na fatura *</label>
                  <Select inputId="parcelas-cartao-conta" v-model="formAccount.cardInstallments"
                    :options="accountInstallmentOptions" optionLabel="label" optionValue="value"
                    :disabled="!formAccount.creditCard" placeholder="Selecione o cartão" class="w-full" />
                </div>
                <div class="full">
                  <label class="label" for="data-compra-conta">Data da compra *</label>
                  <DatePicker inputId="data-compra-conta" v-model="formAccount.dataCompra" date-format="dd/mm/yy" class="w-full" showIcon fluid />
                  <small>A compra será distribuída nas faturas. O vencimento acima não define a primeira parcela.</small>
                </div>
                <div>
                  <label class="label" for="repetir-cartao-conta">Repetir todo mês?</label>
                  <Select inputId="repetir-cartao-conta" v-model="formAccount.contaFrequente" :options="[
                    { name: 'Sim', value: 'S' },
                    { name: 'Não', value: 'N' },
                  ]" optionLabel="name" optionValue="value" class="w-full" />
                </div>
                <div v-if="formAccount.contaFrequente === 'S'">
                  <label class="label" for="meses-cartao-conta">Quantidade de meses *</label>
                  <InputNumber inputId="meses-cartao-conta" v-model="formAccount.frequencia" :min="2" :max="120" fluid />
                </div>
                <small v-if="formAccount.contaFrequente === 'S'" class="full">Cria uma compra por mês com o valor cheio, cada uma na fatura do seu mês.</small>
              </template>

              <FloatLabel class="mt-4 w-full full">
                <Textarea id="descricao" v-model="formAccount.descricao" class="w-full bill-description" rows="5" autoResize />
                <label for="descricao">Descrição (opcional)</label>
              </FloatLabel>

            </div>
            <div class="flex pt-6 justify-end w-full">
              <Button v-if="isCreditPayment" :label="formAccount.contaFrequente === 'S' ? 'Criar compras no cartão' : 'Criar compra no cartão'" type="submit" icon="pi pi-check" :loading="saving" :disabled="saving" />
              <Button v-else label="Continuar" icon="pi pi-arrow-right" iconPos="right" @click="activateCallback('2')" />
            </div>
          </StepPanel>

          <StepPanel v-if="!isCreditPayment" v-slot="{ activateCallback }" value="2">
            <div v-if="formAccount.contaFrequente === 'N'" class="form-section form-grid">
              <FloatLabel class="mt-4 w-full full">
                <Select v-model="formAccount.contaParcelada" :options="[
                  { name: 'Sim', value: 'S' },
                  { name: 'Não', value: 'N' },
                ]" optionLabel="name" optionValue="value" placeholder="Selecione" class="w-full" />
                <label for="titulo">Conta Parcelada ?</label>
              </FloatLabel>
            </div>

            <div v-if="formAccount.contaParcelada === 'S'" class="form-section form-grid mt-4">
              <FloatLabel class="mt-4 w-full full">
                <InputNumber v-model="formAccount.total_parcelas" :min="2" fluid />
                <label for="titulo">Total de Parcelas</label>
              </FloatLabel>
            </div>

            <div v-if="formAccount.contaParcelada === 'N'" class="form-section form-grid mt-4">
              <FloatLabel class="mt-4 w-full full">
                <Select v-model="formAccount.contaFrequente" :options="[
                  { name: 'Sim', value: 'S' },
                  { name: 'Não', value: 'N' },
                ]" optionLabel="name" optionValue="value" placeholder="Selecione" class="w-full" />
                <label for="titulo">Conta Frequente ?</label>
              </FloatLabel>
            </div>

            <div v-if="formAccount.contaFrequente === 'S'" class="form-section form-grid mt-4">
              <FloatLabel class="mt-4 w-full full">
                <InputNumber v-model="formAccount.frequencia" :min="2" fluid />
                <label for="titulo">Quantidade de meses</label>
              </FloatLabel>
            </div>

            <div class="flex pt-6 justify-between">
              <Button label="Voltar" severity="secondary" icon="pi pi-arrow-left" @click="activateCallback('1')" />
              <Button v-if="formAccount.contaFrequente === 'N' && formAccount.contaParcelada === 'N'" label="Continuar"
                icon="pi pi-arrow-right" iconPos="right" @click="activateCallback('3')" />

              <Button v-if="formAccount.contaFrequente === 'S' || formAccount.contaParcelada === 'S'" type="submit" :loading="saving" :disabled="saving"
                label="Finalizar" icon="pi pi-check" iconPos="left" />
            </div>
          </StepPanel>

          <StepPanel v-if="!isCreditPayment" v-slot="{ activateCallback }" value="3">
            <div class="form-section form-grid">

              <FloatLabel class="mt-4 w-full full">
                <Select v-model="formAccount.status" :options="formAccount.pagoOptions" optionLabel="name"
                  optionValue="value" placeholder="Selecione status de pagamento" class="w-full" />
                <label for="vencimento">Pagamento</label>
              </FloatLabel>

              <div v-if="formAccount.status == 'PA'" class="full">

                <div class="value-pay">
                  <h2 :class="formAccount.tipo === 'D' ? 'text-danger' : 'text-success'"> {{
                    utils.formatCurrency(formAccount.valor || 0) }} </h2>
                  <span :class="formAccount.tipo === 'D' ? 'text-danger' : 'text-success'"> Valor à {{
                    formAccount.tipo
                      === 'D' ? 'Pagar' : 'Receber' }} </span>
                </div>

                <div class="mt-3">
                  <p> Valor Pago: </p>
                  <InputNumber inputId="valor-pago-criacao" v-model="formAccount.valorPago" date-format="dd/mm/yy" class="w-full mt-2"
                    :minFractionDigits="2" :maxFractionDigits="2" fluid />
                </div>

                <div class="mt-3">
                  <p>Forma de pagamento:</p>
                  <Select inputId="forma-pagamento-criacao" v-model="formAccount.formaPagamento" :options="forms.filter(form => form.descricao !== 'CARTÃO DE CRÉDITO')"
                    optionLabel="descricao" placeholder="Selecione a forma" class="w-full mt-2" />
                </div>

                <div class="mt-3">
                  <p> Selecione Conta Bancária: </p>
                  <Select inputId="banco-criacao" v-model="formAccount.bankAccount" :options="bankAccounts" optionLabel="descricao"
                    placeholder="Selecione a conta bancária" class="w-full mt-2" />
                </div>

                <div class="mt-3">
                  <p> Data do Pagamento: </p>
                  <DatePicker inputId="data-pagamento-criacao" v-model="formAccount.dataPagamento" date-format="dd/mm/yy" class="w-full mt-2" />
                </div>
              </div>

            </div>
            <div class="flex pt-6 justify-between">
              <Button label="Voltar" severity="secondary" icon="pi pi-arrow-left" @click="activateCallback('2')" />
              <Button type="submit" label="Finalizar" :loading="saving" :disabled="saving" icon="pi pi-check" iconPos="left" />
            </div>
          </StepPanel>
        </StepPanels>
      </Stepper>

      <div v-if="isEditMode">
        <p v-if="isPaidEdit" class="mt-3">Para corrigir valores ou dados do pagamento, desfaça a baixa antes de editar.</p>
        <p v-else-if="isInvoiceEdit" class="mt-3">Confira os ajustes de valor e vencimento com os dados da sua fatura.</p>
        <div class="form-section form-grid">
          <FloatLabel class="mt-4 w-full full">
            <Select v-model="formAccount.tipo" :options="[
              { name: 'Despesa', value: 'D' },
              { name: 'Receita', value: 'R' },
            ]" optionLabel="name" optionValue="value" placeholder="Selecione" class="w-full" :disabled="isInvoiceEdit || isPaidEdit" />
            <label for="titulo">Tipo de Conta</label>
          </FloatLabel>

          <FloatLabel variant="on" class="mt-4 w-full full">
            <Select inputId="categoria-conta-edicao" v-model="formAccount.category" :options="availableCategories"
              optionLabel="nome" filter filterPlaceholder="Buscar categoria" showClear class="w-full"
              emptyFilterMessage="Nenhuma categoria encontrada" />
            <label for="categoria-conta-edicao">Categoria (opcional)</label>
          </FloatLabel>

          <FloatLabel variant="on" class="mt-4 w-full full">
            <Select inputId="contato-conta-edicao" v-model="formAccount.contact" :options="contacts"
              optionLabel="nome" filter filterPlaceholder="Buscar contato" showClear class="w-full"
              emptyMessage="Nenhum contato cadastrado" emptyFilterMessage="Nenhum contato encontrado" />
            <label for="contato-conta-edicao">Contato (opcional)</label>
          </FloatLabel>

          <FloatLabel class="mt-4 w-full full">
            <InputText id="titulo" v-model="formAccount.titulo" class="w-full" :maxlength="100" required />
            <label for="titulo">Título</label>
          </FloatLabel>

          <FloatLabel class="mt-4 w-full">
            <InputNumber id="valor" v-model="formAccount.valor" class="w-full" :minFractionDigits="2"
              :maxFractionDigits="2" :min="0.01" :disabled="isPaidEdit" fluid />
            <label for="valor">Valor</label>
          </FloatLabel>

          <FloatLabel class="mt-4 w-full">
            <DatePicker id="vencimento" v-model="formAccount.vencimento" date-format="dd/mm/yy" class="w-full" :disabled="isPaidEdit" />
            <label for="vencimento">Data Vencimento</label>
          </FloatLabel>

          <div class="full">
            <label class="label" for="forma-pagamento-edicao">Forma de pagamento (opcional)</label>
            <Select inputId="forma-pagamento-edicao" v-model="formAccount.formaPagamento" :options="accountPaymentForms"
              optionLabel="descricao" showClear placeholder="Definir antes da baixa" class="w-full" :disabled="isPaidEdit" />
          </div>

          <template v-if="isCreditPayment">
            <div>
              <label class="label" for="cartao-edicao">Cartão de crédito *</label>
              <Select inputId="cartao-edicao" v-model="formAccount.creditCard" :options="creditCards"
                optionLabel="nome" placeholder="Selecione o cartão" class="w-full" :disabled="isPaidEdit" />
            </div>
            <div>
              <label class="label" for="parcelas-cartao-edicao">Parcelas na fatura *</label>
              <Select inputId="parcelas-cartao-edicao" v-model="formAccount.cardInstallments"
                :options="accountInstallmentOptions" optionLabel="label" optionValue="value"
                :disabled="isPaidEdit || !formAccount.creditCard" placeholder="Selecione o cartão" class="w-full" />
            </div>
            <div class="full">
              <label class="label" for="data-compra-edicao">Data da compra *</label>
              <DatePicker inputId="data-compra-edicao" v-model="formAccount.dataCompra" date-format="dd/mm/yy" class="w-full" :disabled="isPaidEdit" showIcon fluid />
              <small>Esta data determina a primeira fatura. A previsão de saldo considera o vencimento da fatura; se ela vencer no mesmo mês, o saldo mensal não muda.</small>
            </div>
          </template>

          <FloatLabel class="mt-4 w-full full">
            <Textarea id="descricao" v-model="formAccount.descricao" class="w-full bill-description" rows="5" autoResize />
            <label for="descricao">Descrição (opcional)</label>
          </FloatLabel>

        </div>
        <div class="flex pt-6 justify-end w-full">
          <Button label="Salvar" type="submit" :loading="saving" :disabled="saving" icon="pi pi-check" iconPos="left" />
        </div>
      </div>
    </form>
  </Dialog>

  <Dialog v-model:visible="showDialogScope" :header="isScopeDelete ? 'Quais contas excluir?' : 'Quais contas alterar?'" modal class="scope-dialog"
    style="--app-dialog-width: min(32rem, calc(100vw - 1rem)); --app-dialog-height: auto" :closable="!saving" :closeOnEscape="!saving">
    <p class="scope-text">“{{ pendingUpdate?.account.titulo }}” faz parte de uma série de contas. {{ isScopeDelete ? 'Escolha quais deseja excluir.' : 'Só o que você mudou será aplicado às outras.' }}</p>
    <div class="scope-options">
      <Button v-for="option in scopeOptions" :key="option.value" :disabled="saving || option.disabled"
        :loading="savingScope === option.value" :severity="isScopeDelete ? 'danger' : 'secondary'" outlined :class="['scope-option', { 'scope-option_danger': isScopeDelete }]"
        :label="option.others ? `${option.label} (${option.others + 1} contas)` : option.label" @click="saveWithScope(option.value)" />
    </div>
    <small v-if="isScopeDelete" class="scope-text">As outras contas já pagas são mantidas.{{ pendingUpdate?.account.status === 'PA' ? ' Esta já está paga: o pagamento dela será desfeito.' : '' }}</small>
    <small v-else class="scope-text">Um novo vencimento mantém cada conta no seu mês. Contas já pagas recebem apenas título, descrição, categoria e contato.</small>
    <template #footer>
      <Button v-if="isScopeDelete" label="Cancelar" severity="secondary" text :disabled="saving" @click="showDialogScope = false" />
      <Button v-else label="Voltar à edição" icon="pi pi-arrow-left" severity="secondary" text :disabled="saving" @click="backToEdit" />
    </template>
  </Dialog>
</template>

<style scoped lang="scss">
.bills-page {
  align-content: start;
  gap: 0.75rem;
}

.card-resume-container {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 0.85rem;
}

.resume-scope {
  display: grid;
  gap: .25rem;
  color: var(--app-text-muted);
}

.filter-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.bill-filter-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  min-height: 3.75rem;
  padding: 0.65rem 0.75rem;
}

.resume,
.list-controls,
.rows-control {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.6rem;
}

.resume {
  justify-content: space-between;
}

.list-controls {
  gap: 0.6rem 1rem;
}

.rows-control label {
  color: var(--app-text-muted);
  font-size: 0.85rem;
}

.resume h3 {
  color: var(--app-text-muted);
  font-size: 0.95rem;
  font-weight: 700;
}

.scope-options {
  display: grid;
  gap: 0.6rem;
  margin: 1rem 0;
}

.scope-option {
  justify-content: flex-start;
  text-align: left;
}

// The theme forces one color on every outlined button.
.scope-option_danger {
  border-color: var(--orbit-pink) !important;
  color: var(--orbit-pink) !important;
}

.scope-text {
  color: var(--app-text-muted);
}

.empty-state {
  min-height: 10rem;
}

.bill-description {
  min-height: 8.5rem;
  resize: vertical;
}

@media (max-width: 1024px) {
  .card-resume-container {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 768px) {
  .bill-filter-bar {
    align-items: stretch;
    flex-direction: column;
  }

  .card-resume-container {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .resume h3 {
    font-size: 0.9rem;
  }
}

@media (max-width: 360px) {
  .card-resume-container {
    grid-template-columns: 1fr;
  }
}
</style>
