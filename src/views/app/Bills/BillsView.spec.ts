import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import moment from 'moment';
import DatePicker from 'primevue/datepicker';
import Dialog from 'primevue/dialog';
import InputNumber from 'primevue/inputnumber';
import Select from 'primevue/select';
import SplitButton from 'primevue/splitbutton';
import type { MenuItem } from 'primevue/menuitem';
import type { Bills } from '@/types/types';
import definePrimeVue from '@/plugins/prime';
import BillsView from './BillsView.vue';

const mocks = vi.hoisted(() => ({
  findBills: vi.fn(), resumes: vi.fn(), payments: vi.fn(), findBankAccounts: vi.fn(),
  findCategories: vi.fn(), listCreditCards: vi.fn(), updateBills: vi.fn(), createBills: vi.fn(), toast: vi.fn(), confirm: vi.fn(),
}));
vi.mock('@/services/api', () => ({ Api: class {
  findBills = mocks.findBills;
  resumes = mocks.resumes;
  payments = mocks.payments;
  findBankAccounts = mocks.findBankAccounts;
  findCategories = mocks.findCategories;
  listCreditCards = mocks.listCreditCards;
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
      descricao: '', id_categoria: null, id_forma_pagamento: null,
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
    expect(mocks.updateBills).toHaveBeenCalledWith(10, { titulo: 'Descrição corrigida', descricao: '', id_categoria: null });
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
