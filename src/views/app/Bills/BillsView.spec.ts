import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import moment from 'moment';
import DatePicker from 'primevue/datepicker';
import Dialog from 'primevue/dialog';
import InputNumber from 'primevue/inputnumber';
import Paginator from 'primevue/paginator';
import Select from 'primevue/select';
import SelectButton from 'primevue/selectbutton';
import SplitButton from 'primevue/splitbutton';
import type { MenuItem } from 'primevue/menuitem';
import type { Bills } from '@/types/types';
import definePrimeVue from '@/plugins/prime';
import BillsView from './BillsView.vue';

const mocks = vi.hoisted(() => ({
  findBills: vi.fn(), resumes: vi.fn(), payments: vi.fn(), findBankAccounts: vi.fn(),
  findCategories: vi.fn(), listCreditCards: vi.fn(), listContacts: vi.fn(), relatedBills: vi.fn(), updateBills: vi.fn(), createBills: vi.fn(), toast: vi.fn(), confirm: vi.fn(),
}));
vi.mock('@/services/api', () => ({ Api: class {
  findBills = mocks.findBills;
  resumes = mocks.resumes;
  payments = mocks.payments;
  findBankAccounts = mocks.findBankAccounts;
  findCategories = mocks.findCategories;
  listCreditCards = mocks.listCreditCards;
  listContacts = mocks.listContacts;
  relatedBills = mocks.relatedBills;
  updateBills = mocks.updateBills;
  createBills = mocks.createBills;
} }));
vi.mock('@/stores/user', () => ({ useUserStore: () => ({ user: { id: 1 } }) }));
vi.mock('primevue/usetoast', () => ({ useToast: () => ({ add: mocks.toast }) }));
vi.mock('primevue/useconfirm', () => ({ useConfirm: () => ({ require: mocks.confirm }) }));

let wrapper: VueWrapper;
let invoice: Bills;

beforeEach(() => {
  vi.clearAllMocks();
  invoice = {
    id: 10, id_usuario: 1, titulo: 'Fatura principal', valor: '100.00' as unknown as number,
    tipo: 'D', status: 'PE', vencimento: moment().format('YYYY-MM-DD'), descricao: '',
    origem_cartao: 'fatura', id_cartao_credito: 3, ciclo_fatura: moment().format('YYYY-MM'),
  };
  mocks.findBills.mockResolvedValue({ total: 1, data: [invoice] });
  mocks.resumes.mockResolvedValue({ saldo: 0, totalPagar: 100, totalReceber: 0, totalFaltaPagar: 100, totalFaltaReceber: 0 });
  mocks.payments.mockResolvedValue([{ id: 1, descricao: 'PIX' }, { id: 2, descricao: 'CARTÃO DE CRÉDITO' }]);
  mocks.findBankAccounts.mockResolvedValue({ data: [] });
  mocks.findCategories.mockResolvedValue({ data: [] });
  mocks.listCreditCards.mockResolvedValue([{ id: 3, nome: 'Principal', limite_parcelas: 12 }]);
  mocks.listContacts.mockResolvedValue([{ id: 5, nome: 'Ana' }, { id: 6, nome: 'Bia' }]);
  mocks.updateBills.mockResolvedValue(invoice);
  mocks.createBills.mockResolvedValue(invoice);
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
});

afterEach(async () => {
  wrapper?.unmount();
  await flushPromises();
  document.body.innerHTML = '';
  vi.unstubAllGlobals();
});

async function mountBills() {
  wrapper = mount(BillsView, {
    attachTo: document.body,
    global: { plugins: [definePrimeVue], stubs: { ModalFilters: true, ValuesTotals: true, teleport: true } },
  });
  await flushPromises();
}

async function openInvoice() {
  await mountBills();
  const menu = wrapper.findComponent(SplitButton).props('model') as MenuItem[];
  expect(menu.some((item) => item.label === 'Excluir')).toBe(false);
  const edit = menu.find((item) => item.label === 'Editar');
  expect(edit).toBeDefined();
  edit!.command!({ originalEvent: new Event('click'), item: edit! });
  await flushPromises();
  return wrapper.findAllComponents(Dialog).find((dialog) => dialog.props('header') === 'Editar conta')!;
}

describe('editing a credit card invoice account', () => {
  it('opens the editor and saves title, amount and due date using the existing account endpoint', async () => {
    const dialog = await openInvoice();
    expect(dialog.findAllComponents(Select)[0].props('disabled')).toBe(true);
    const paymentSelect = dialog.findAllComponents(Select).find((select) => select.props('inputId') === 'forma-pagamento-edicao')!;
    expect(paymentSelect.props('options')).toEqual([{ id: 1, descricao: 'PIX' }]);
    await dialog.find('#titulo').setValue('Fatura ajustada');
    dialog.findComponent(InputNumber).vm.$emit('update:modelValue', 175.50);
    dialog.findComponent(DatePicker).vm.$emit('update:modelValue', new Date(2031, 1, 3));
    await dialog.find('form').trigger('submit');
    await flushPromises();
    expect(mocks.updateBills).toHaveBeenCalledWith(10, {
      titulo: 'Fatura ajustada', tipo: 'D', valor: 175.50, vencimento: '2031-02-03',
      descricao: '', id_categoria: null, id_contato: null, id_forma_pagamento: null,
    });
    expect(dialog.props('visible')).toBe(false);
    expect(mocks.findBills).toHaveBeenCalledTimes(2);
    expect(mocks.resumes).toHaveBeenCalledTimes(2);
  });

  it('accepts an unchanged decimal value returned as a string by the API', async () => {
    const dialog = await openInvoice();
    await dialog.find('form').trigger('submit');
    await flushPromises();
    expect(mocks.updateBills).toHaveBeenCalledWith(10, expect.objectContaining({ valor: 100 }));
  });

  it('rejects an invalid amount before sending and keeps the editor open', async () => {
    const dialog = await openInvoice();
    dialog.findComponent(InputNumber).vm.$emit('update:modelValue', 0);
    await dialog.find('form').trigger('submit');
    await flushPromises();
    expect(mocks.updateBills).not.toHaveBeenCalled();
    expect(mocks.toast).toHaveBeenCalledWith(expect.objectContaining({ severity: 'warn' }));
    expect(dialog.props('visible')).toBe(true);
  });

  it('keeps edited data available when the API rejects the update', async () => {
    mocks.updateBills.mockRejectedValueOnce({ message: 'Vencimento inválido' });
    invoice.status = 'PA';
    const dialog = await openInvoice();
    await dialog.find('#titulo').setValue('Fatura paga revisada');
    await dialog.find('form').trigger('submit');
    await flushPromises();
    expect(mocks.updateBills).toHaveBeenCalledWith(10, expect.objectContaining({ titulo: 'Fatura paga revisada' }));
    expect(mocks.toast).toHaveBeenCalledWith(expect.objectContaining({ detail: 'Vencimento inválido' }));
    expect(dialog.props('visible')).toBe(true);
    expect((dialog.find('#titulo').element as HTMLInputElement).value).toBe('Fatura paga revisada');
  });
});

async function openCreate() {
  await mountBills();
  await wrapper.findAll('button').find((button) => button.text() === 'Nova conta')!.trigger('click');
  await flushPromises();
  return wrapper.findAllComponents(Dialog).find((dialog) => dialog.props('header') === 'Adicionar conta')!;
}

async function fillAccount(dialog: ReturnType<VueWrapper['findComponent']>) {
  await dialog.find('#titulo').setValue('Conta de energia');
  dialog.findComponent(InputNumber).vm.$emit('update:modelValue', 100);
  dialog.findComponent(DatePicker).vm.$emit('update:modelValue', new Date(2030, 0, 31));
  await flushPromises();
}

describe('financial account reliability', () => {
  it('offers settlement for a legacy overdue account', async () => {
    invoice.status = 'VE';
    invoice.origem_cartao = null;
    await mountBills();
    const menu = wrapper.findComponent(SplitButton).props('model') as MenuItem[];
    expect(menu.some((item) => item.label === 'Dar baixa')).toBe(true);
  });
  it('shows an error instead of zero totals when the summary cannot be loaded', async () => {
    mocks.resumes.mockRejectedValueOnce(new Error('Resposta perdida'));
    await mountBills();
    expect(wrapper.find('.card-resume-container').exists()).toBe(false);
    expect(wrapper.text()).toContain('Não foi possível carregar os totais deste período.');
    await wrapper.findAll('button').find((button) => button.text() === 'Tentar novamente')!.trigger('click');
    await flushPromises();
    expect(wrapper.find('.card-resume-container').exists()).toBe(true);
  });
  it('preserves an inactive historical category when changing only the title', async () => {
    invoice.id_categoria = 42;
    const historicalCategory = { id: 42, id_usuario: 1, nome: 'Categoria antiga', ativo: 'N', tipo: 'D' };
    mocks.findCategories.mockResolvedValue({ data: [historicalCategory] });
    const dialog = await openInvoice();
    const categorySelect = dialog.findAllComponents(Select).find((select) => select.props('inputId') === 'categoria-conta-edicao')!;
    expect(categorySelect.props('modelValue')).toEqual(historicalCategory);
    expect(categorySelect.props('options')).toContainEqual(historicalCategory);
    await dialog.find('#titulo').setValue('Título corrigido');
    await dialog.find('form').trigger('submit');
    await flushPromises();
    expect(mocks.updateBills).toHaveBeenCalledWith(10, expect.objectContaining({ id_categoria: 42 }));
  });

  it('preserves a category ID missing from lookup data', async () => {
    invoice.id_categoria = 42;
    const dialog = await openInvoice();
    await dialog.find('form').trigger('submit');
    await flushPromises();
    expect(mocks.updateBills).toHaveBeenLastCalledWith(10, expect.objectContaining({ id_categoria: 42 }));
  });

  it('removes the historical category only when the user explicitly clears it', async () => {
    invoice.id_categoria = 42;
    mocks.findCategories.mockResolvedValue({ data: [{ id: 42, id_usuario: 1, nome: 'Antiga', ativo: 'N', tipo: 'D' }] });
    const dialog = await openInvoice();
    dialog.findAllComponents(Select).find((select) => select.props('inputId') === 'categoria-conta-edicao')!.vm.$emit('update:modelValue', null);
    await dialog.find('form').trigger('submit');
    await flushPromises();
    expect(mocks.updateBills).toHaveBeenCalledWith(10, expect.objectContaining({ id_categoria: null }));
  });

  it('rejects creation without a due date instead of inventing today', async () => {
    const dialog = await openCreate();
    await dialog.find('#titulo').setValue('Conta sem vencimento');
    dialog.findComponent(InputNumber).vm.$emit('update:modelValue', 100);
    await dialog.find('form').trigger('submit');
    await flushPromises();
    expect(mocks.createBills).not.toHaveBeenCalled();
    expect(mocks.toast).toHaveBeenCalledWith(expect.objectContaining({ severity: 'warn' }));
  });

  it('rejects zero paid value and sends the explicitly entered partial payment', async () => {
    const bank = { id: 5, descricao: 'Principal', saldo: 500, principal: 'S' };
    mocks.findBankAccounts.mockResolvedValue({ data: [bank] });
    const dialog = await openCreate();
    await fillAccount(dialog);
    await dialog.findAll('button').find((button) => button.text() === 'Continuar')!.trigger('click');
    await flushPromises();
    await dialog.findAll('button').find((button) => button.text() === 'Continuar')!.trigger('click');
    await flushPromises();
    dialog.findAllComponents(Select).find((select) => select.props('options')?.some((option: { value?: string }) => option.value === 'PA'))!.vm.$emit('update:modelValue', 'PA');
    await flushPromises();
    dialog.findAllComponents(Select).find((select) => select.props('inputId') === 'forma-pagamento-criacao')!.vm.$emit('update:modelValue', { id: 1, descricao: 'PIX' });
    dialog.findAllComponents(Select).find((select) => select.props('inputId') === 'banco-criacao')!.vm.$emit('update:modelValue', bank);
    dialog.findAllComponents(DatePicker).find((picker) => picker.props('inputId') === 'data-pagamento-criacao')!.vm.$emit('update:modelValue', new Date(2030, 0, 10));
    await dialog.find('form').trigger('submit');
    await flushPromises();
    expect(mocks.createBills).not.toHaveBeenCalled();
    dialog.findAllComponents(InputNumber).find((input) => input.props('inputId') === 'valor-pago-criacao')!.vm.$emit('update:modelValue', 40);
    await dialog.find('form').trigger('submit');
    await flushPromises();
    expect(mocks.createBills).toHaveBeenCalledWith(expect.objectContaining({
      valor: 100, valor_pago: 40, status: 'PA', id_conta_bancaria: 5,
      id_forma_pagamento: 1, data_pagamento: '2030-01-10', vencimento: '2030-01-31',
    }));
  });

  it('creates a recurring purchase on the credit card', async () => {
    const dialog = await openCreate();
    await fillAccount(dialog);
    const select = (inputId: string) => dialog.findAllComponents(Select).find((item) => item.props('inputId') === inputId)!;
    select('forma-pagamento-conta').vm.$emit('update:modelValue', { id: 2, descricao: 'CARTÃO DE CRÉDITO' });
    await flushPromises();
    select('cartao-conta').vm.$emit('update:modelValue', { id: 3, nome: 'Principal', limite_parcelas: 12 });
    select('repetir-cartao-conta').vm.$emit('update:modelValue', 'S');
    await flushPromises();
    const months = () => dialog.findAllComponents(InputNumber).find((input) => input.props('inputId') === 'meses-cartao-conta')!;
    months().vm.$emit('update:modelValue', 1);
    await dialog.find('form').trigger('submit');
    await flushPromises();
    expect(mocks.createBills).not.toHaveBeenCalled();
    months().vm.$emit('update:modelValue', 6);
    await flushPromises();
    expect(dialog.find('button[type="submit"]').text()).toBe('Criar compras no cartão');
    await dialog.find('form').trigger('submit');
    await flushPromises();
    expect(mocks.createBills).toHaveBeenCalledWith(expect.objectContaining({
      id_forma_pagamento: 2, id_cartao_credito: 3, parcelas_cartao: 1, frequencia: 6, status: 'PE', valor: 100,
    }));
    expect(mocks.createBills.mock.calls[0][0]).not.toHaveProperty('parcelas');
  });

  it('reuses the idempotency key after an ambiguous creation failure', async () => {
    mocks.createBills.mockRejectedValueOnce({ message: 'Resposta perdida' });
    const dialog = await openCreate();
    await fillAccount(dialog);
    await dialog.find('form').trigger('submit');
    await flushPromises();
    const firstPayload = mocks.createBills.mock.calls[0][0];
    expect(firstPayload.chave_idempotencia).toMatch(/^[a-f0-9-]{36}$/);
    await dialog.find('form').trigger('submit');
    await flushPromises();
    expect(mocks.createBills.mock.calls[1][0]).toEqual(firstPayload);
  });

  it('edits only metadata of a paid account and disables financial fields', async () => {
    invoice.status = 'PA';
    const dialog = await openInvoice();
    expect(dialog.findComponent(InputNumber).props('disabled')).toBe(true);
    expect(dialog.findComponent(DatePicker).props('disabled')).toBe(true);
    await dialog.find('#titulo').setValue('Descrição corrigida');
    await dialog.find('form').trigger('submit');
    await flushPromises();
    expect(mocks.updateBills).toHaveBeenCalledWith(10, { titulo: 'Descrição corrigida', descricao: '', id_categoria: null, id_contato: null });
  });

  it('offers an explicit reversal for a paid account and displays backend refusals', async () => {
    invoice.status = 'PA';
    mocks.updateBills.mockRejectedValueOnce({ message: 'O saldo restante já foi pago.' });
    await mountBills();
    const menu = wrapper.findComponent(SplitButton).props('model') as MenuItem[];
    const undo = menu.find((item) => item.label === 'Desfazer baixa')!;
    undo.command!({ originalEvent: new Event('click'), item: undo });
    await mocks.confirm.mock.calls[0][0].accept();
    await flushPromises();
    expect(mocks.updateBills).toHaveBeenCalledWith(10, { status: 'PE' });
    expect(mocks.toast).toHaveBeenCalledWith(expect.objectContaining({ severity: 'error', detail: 'O saldo restante já foi pago.' }));
  });
});


describe('due-date period totals', () => {
  it('uses the same December dates for the list and totals and requests due-date accounting', async () => {
    await mountBills();
    const current = mocks.resumes.mock.calls.at(-1)![0];
    expect(current.base).toBe('vencimento');
    const filters = wrapper.findComponent({ name: 'ModalFilters' });
    const selected = filters.props('filterSelected');
    filters.vm.$emit('apply-filters', { ...selected, period: { label: 'Próximo mês', value: 2 } });
    await flushPromises();
    const nextStart = moment().add(1, 'month').startOf('month').format('YYYY-MM-DD');
    const nextEnd = moment().add(1, 'month').endOf('month').format('YYYY-MM-DD');
    expect(mocks.resumes).toHaveBeenLastCalledWith(expect.objectContaining({ inicio: nextStart, fim: nextEnd, base: 'vencimento' }));
    expect(mocks.findBills.mock.calls.at(-1)![0].filter.vencimento.BETWEEN).toEqual([nextStart, nextEnd]);
    const december = { ...selected, period: { label: 'Personalizado', value: 3 },
      radioTypeFilterPeriod: 'date', datePeriod: [new Date(2026, 11, 1), new Date(2026, 11, 31)] };
    filters.vm.$emit('apply-filters', december);
    await flushPromises();
    expect(mocks.resumes).toHaveBeenLastCalledWith(expect.objectContaining({
      inicio: '2026-12-01', fim: '2026-12-31', base: 'vencimento',
    }));
    expect(mocks.findBills.mock.calls.at(-1)![0].filter.vencimento.BETWEEN).toEqual(['2026-12-01', '2026-12-31']);
    expect(wrapper.text()).toContain('Totais por vencimento do período');
  });
});

describe('account contact', () => {
  const contactSelect = (dialog: VueWrapper, inputId: string) =>
    dialog.findAllComponents(Select).find((select) => select.props('inputId') === inputId)!;

  it('shows, keeps, changes and clears the contact of an account', async () => {
    invoice.id_contato = 5;
    const dialog = await openInvoice();
    expect(wrapper.text()).toContain('Ana');
    expect(contactSelect(dialog, 'contato-conta-edicao').props('modelValue')).toMatchObject({ id: 5 });
    for (const [choice, expected] of [[undefined, 5], [{ id: 6, nome: 'Bia' }, 6], [null, null]] as const) {
      if (choice !== undefined) contactSelect(dialog, 'contato-conta-edicao').vm.$emit('update:modelValue', choice);
      mocks.updateBills.mockRejectedValueOnce({ message: 'mantém o formulário aberto' });
      await dialog.find('form').trigger('submit');
      await flushPromises();
      expect(mocks.updateBills).toHaveBeenLastCalledWith(10, expect.objectContaining({ id_contato: expected }));
    }
  });

  it('sends the selected contact when creating an account', async () => {
    await mountBills();
    await wrapper.findAll('button').find((button) => button.text() === 'Nova conta')!.trigger('click');
    await flushPromises();
    const dialog = wrapper.findAllComponents(Dialog).find((item) => item.props('header') === 'Adicionar conta')!;
    contactSelect(dialog, 'contato-conta').vm.$emit('update:modelValue', { id: 6, nome: 'Bia' });
    await dialog.find('#titulo').setValue('Aluguel');
    dialog.findComponent(InputNumber).vm.$emit('update:modelValue', 100);
    dialog.findComponent(DatePicker).vm.$emit('update:modelValue', new Date(2031, 1, 3));
    await dialog.find('form').trigger('submit');
    await flushPromises();
    expect(mocks.createBills).toHaveBeenCalledWith(expect.objectContaining({ titulo: 'Aluguel', id_contato: 6 }));
  });
});

describe('bills list controls', () => {
  it('starts with 10 rows, switches the type and goes back to the first page when the size changes', async () => {
    mocks.findBills.mockResolvedValue({ total: 60, data: [invoice] });
    await mountBills();
    expect(mocks.findBills).toHaveBeenLastCalledWith(expect.objectContaining({ limit: 10, offset: 0 }));

    wrapper.findComponent(Paginator).vm.$emit('page', { first: 20 });
    await flushPromises();
    expect(mocks.findBills).toHaveBeenLastCalledWith(expect.objectContaining({ limit: 10, offset: 20 }));

    wrapper.findAllComponents(Select).find((select) => select.props('inputId') === 'contas-por-pagina')!.vm.$emit('update:modelValue', 50);
    await flushPromises();
    expect(mocks.findBills).toHaveBeenLastCalledWith(expect.objectContaining({ limit: 50, offset: 0 }));
    expect(wrapper.findComponent(Paginator).props('rows')).toBe(50);

    const choose = async (label: string) => {
      await wrapper.findComponent(SelectButton).findAll('button').find((button) => button.text() === label)!.trigger('click');
      await flushPromises();
      return mocks.findBills.mock.lastCall![0];
    };
    expect(await choose('Receitas')).toMatchObject({ filter: { tipo: 'R' }, limit: 50, offset: 0 });
    expect(await choose('Despesas')).toMatchObject({ filter: { tipo: 'D' } });
    expect((await choose('Todas')).filter).not.toHaveProperty('tipo');
  });
});

describe('bill situation', () => {
  it('shows only Pendente or Pago, including card purchases and partial payments', async () => {
    mocks.findBills.mockResolvedValue({ total: 4, data: [
      { ...invoice, id: 1, origem_cartao: 'compra', status: 'PE' },
      { ...invoice, id: 2, origem_cartao: 'compra', status: 'PA' },
      { ...invoice, id: 3, origem_cartao: null, status: 'PA', id_conta_resultante: 9 },
      { ...invoice, id: 4, origem_cartao: null, status: 'VE' },
    ] });
    await mountBills();
    const column = wrapper.findAll('thead th').findIndex((header) => header.text() === 'Situação');
    expect(wrapper.findAll('tbody tr').map((row) => row.findAll('td')[column].text())).toEqual(['Pendente', 'Pago', 'Pago', 'Pendente']);
  });
});

describe('changing a series of accounts', () => {
  const dialogs = () => ({
    edit: wrapper.findAllComponents(Dialog).find((item) => item.props('header') === 'Editar conta'),
    scope: wrapper.findAllComponents(Dialog).find((item) => item.props('header') === 'Quais contas alterar?')!,
  });
  const option = (label: string) => dialogs().scope.findAll('button').find((button) => button.text().startsWith(label))!;

  async function submitEdit(related: { anteriores: number; proximas: number }) {
    Object.assign(invoice, { origem_cartao: null, id_cartao_credito: null, token_unico: 'serie', num_parcela: 1 });
    mocks.relatedBills.mockResolvedValue(related);
    await mountBills();
    const edit = (wrapper.findComponent(SplitButton).props('model') as MenuItem[]).find((item) => item.label === 'Editar')!;
    edit.command!({ originalEvent: new Event('click'), item: edit });
    await flushPromises();
    await dialogs().edit!.find('#titulo').setValue('Novo título');
    await dialogs().edit!.find('form').trigger('submit');
    await flushPromises();
  }

  it('closes the editor, asks for the scope and saves with it', async () => {
    await submitEdit({ anteriores: 0, proximas: 4 });
    expect(mocks.relatedBills).toHaveBeenCalledWith(10);
    expect(mocks.updateBills).not.toHaveBeenCalled();
    expect(wrapper.find('#titulo').exists()).toBe(false);
    expect(dialogs().scope.props('visible')).toBe(true);
    expect(option('Alterar somente essa').attributes('disabled')).toBeUndefined();
    expect(option('Alterar essa e as anteriores').attributes('disabled')).toBeDefined();
    expect(option('Alterar essa, as próximas e anteriores').text()).toContain('5 contas');

    mocks.updateBills.mockRejectedValueOnce({ message: 'Fatura paga' });
    await option('Alterar essa e as próximas').trigger('click');
    await flushPromises();
    expect(dialogs().scope.props('visible')).toBe(true);
    expect(mocks.toast).toHaveBeenLastCalledWith(expect.objectContaining({ detail: 'Fatura paga' }));

    mocks.updateBills.mockResolvedValueOnce({ ...invoice, contas_alteradas: 5, contas_pagas_preservadas: 1 });
    await option('Alterar essa e as próximas').trigger('click');
    await flushPromises();
    expect(mocks.updateBills).toHaveBeenLastCalledWith(10, expect.objectContaining({ titulo: 'Novo título', escopo: 'proximas' }));
    expect(mocks.toast).toHaveBeenLastCalledWith(expect.objectContaining({ summary: '5 contas alteradas' }));
    expect(dialogs().scope.props('visible')).toBe(false);
  });

  it('goes back to the editor without losing the changes', async () => {
    await submitEdit({ anteriores: 2, proximas: 0 });
    await option('Voltar à edição').trigger('click');
    await flushPromises();
    expect(dialogs().scope.props('visible')).toBe(false);
    expect((dialogs().edit!.find('#titulo').element as HTMLInputElement).value).toBe('Novo título');
    expect(mocks.updateBills).not.toHaveBeenCalled();
  });

  it('saves directly when no other account of the series is left', async () => {
    await submitEdit({ anteriores: 0, proximas: 0 });
    expect(mocks.updateBills).toHaveBeenCalledTimes(1);
    expect(mocks.updateBills.mock.calls[0][1]).not.toHaveProperty('escopo');
    expect(dialogs().scope.props('visible')).toBe(false);
  });

  async function askDelete(related: object) {
    Object.assign(invoice, { origem_cartao: null, id_cartao_credito: null, token_unico: 'serie', num_parcela: 3 });
    mocks.relatedBills.mockResolvedValue(related);
    await mountBills();
    const remove = (wrapper.findComponent(SplitButton).props('model') as MenuItem[]).find((item) => item.label === 'Excluir')!;
    remove.command!({ originalEvent: new Event('click'), item: remove });
    await flushPromises();
  }

  it('offers the same options when deleting, without counting paid accounts', async () => {
    await askDelete({ anteriores: 2, proximas: 3, anteriores_pagas: 2, proximas_pagas: 0 });
    const dialog = wrapper.findAllComponents(Dialog).find((item) => item.props('header') === 'Quais contas excluir?')!;
    const choice = (label: string) => dialog.findAll('button').find((button) => button.text().startsWith(label))!;
    expect(mocks.confirm).not.toHaveBeenCalled();
    expect(mocks.updateBills).not.toHaveBeenCalled();
    expect(choice('Excluir somente essa').exists()).toBe(true);
    expect(choice('Excluir essa e as anteriores').attributes('disabled')).toBeDefined();
    expect(choice('Excluir essa, as próximas e anteriores').text()).toContain('4 contas');
    mocks.updateBills.mockResolvedValueOnce({ ...invoice, contas_alteradas: 4, contas_pagas_preservadas: 0 });
    await choice('Excluir essa e as próximas').trigger('click');
    await flushPromises();
    expect(mocks.updateBills).toHaveBeenCalledWith(10, { deletado: 'S', escopo: 'proximas' });
    expect(mocks.toast).toHaveBeenLastCalledWith(expect.objectContaining({ summary: '4 contas excluídas' }));
  });

  it('keeps the simple confirmation when there is nothing else to delete', async () => {
    await askDelete({ anteriores: 2, proximas: 0, anteriores_pagas: 2, proximas_pagas: 0 });
    expect(mocks.confirm).toHaveBeenCalledTimes(1);
    expect(dialogs().scope.props('visible')).toBe(false);
  });
});

describe('contact filter', () => {
  it('filters the list by contact, keeps the chosen type and clears through the chip', async () => {
    await mountBills();
    const filters = wrapper.findComponent({ name: 'ModalFilters' });
    expect(filters.props('contacts')).toHaveLength(2);

    await wrapper.findComponent(SelectButton).findAll('button').find((button) => button.text() === 'Despesas')!.trigger('click');
    await flushPromises();
    filters.vm.$emit('apply-filters', { ...filters.props('filterSelected'), contactIds: [5] });
    await flushPromises();
    expect(mocks.findBills.mock.lastCall![0]).toMatchObject({ filter: { id_contato: { IN: [5] }, tipo: 'D' }, offset: 0 });

    const chip = wrapper.findAllComponents({ name: 'Chip' }).find((item) => item.text().includes('Ana'))!;
    await chip.find('.pi-minus-circle').trigger('click');
    await flushPromises();
    expect(mocks.findBills.mock.lastCall![0].filter).not.toHaveProperty('id_contato');
  });
});
