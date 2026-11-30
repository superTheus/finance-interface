import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import Dialog from 'primevue/dialog';
import InputNumber from 'primevue/inputnumber';
import InputText from 'primevue/inputtext';
import Select from 'primevue/select';
import type { PurchaseItem } from '@/types/types';
import definePrimeVue from '@/plugins/prime';
import PurchasePlanView from './PurchasePlanView.vue';

const mocks = vi.hoisted(() => ({
  findPurchaseItems: vi.fn(), getFinancialSettings: vi.fn(), findCategories: vi.fn(),
  findBankAccounts: vi.fn(), payments: vi.fn(), listCreditCards: vi.fn(),
  getPurchaseItem: vi.fn(), buyPurchaseItem: vi.fn(), createPurchaseItem: vi.fn(), updatePurchaseItem: vi.fn(), toast: vi.fn(),
}));
vi.mock('@/services/api', () => ({ Api: class {
  findPurchaseItems = mocks.findPurchaseItems;
  getFinancialSettings = mocks.getFinancialSettings;
  findCategories = mocks.findCategories;
  findBankAccounts = mocks.findBankAccounts;
  payments = mocks.payments;
  listCreditCards = mocks.listCreditCards;
  getPurchaseItem = mocks.getPurchaseItem;
  buyPurchaseItem = mocks.buyPurchaseItem;
  createPurchaseItem = mocks.createPurchaseItem;
  updatePurchaseItem = mocks.updatePurchaseItem;
} }));
vi.mock('primevue/usetoast', () => ({ useToast: () => ({ add: mocks.toast }) }));
vi.mock('primevue/useconfirm', () => ({ useConfirm: () => ({ require: vi.fn() }) }));

let wrapper: VueWrapper;
let item: PurchaseItem;
let listedItem: PurchaseItem;

beforeEach(() => {
  vi.clearAllMocks();
  item = {
    id: 1, nome: 'Notebook', classificacao: 'Trabalho', prioridade: 'M',
    valor_minimo: 500, menor_opcao: 500, status: 'planejado', comprado: 'N',
    opcoes: [
      { id: 11, nome_loja: 'Loja A', link: 'https://example.com/a', valor: 500, valor_total: 500, disponivel: 'S', selecionada: 'N', data_pesquisa: '2030-01-01' },
      { id: 12, nome_loja: 'Loja B', link: 'https://example.com/b', valor: 1000, frete: 50, valor_total: 1050, disponivel: 'S', selecionada: 'S', data_pesquisa: '2030-01-01' },
      { id: 13, nome_loja: 'Indisponível', link: '', valor: 100, valor_total: 100, disponivel: 'N', selecionada: 'N', data_pesquisa: '2030-01-01' },
    ],
  };
  const { opcoes: _options, ...listItem } = item;
  listedItem = listItem;
  mocks.findPurchaseItems.mockResolvedValue({ total: 1, data: [listedItem], resumo: {
    total_itens_planejados: 1, itens_disponiveis_agora: 1, itens_meses_futuros: 0,
    itens_comprados: 0, valor_total_desejos: 500, menor_custo_possivel: 500,
    reserva_minima: 100, saldo_disponivel_compras: 2000, proxima_compra_sugerida: null, alertas: [],
  } });
  mocks.getFinancialSettings.mockResolvedValue({ reserva_minima: 100, utilizar_reserva: 'S', horizonte_meses: 6 });
  mocks.findCategories.mockResolvedValue({ data: [] });
  mocks.findBankAccounts.mockResolvedValue({ data: [{ id: 5, descricao: 'Banco', saldo: 2000, principal: 'S' }] });
  mocks.payments.mockResolvedValue([{ id: 1, descricao: 'PIX' }]);
  mocks.listCreditCards.mockResolvedValue([]);
  mocks.getPurchaseItem.mockImplementation(async () => item);
  mocks.buyPurchaseItem.mockResolvedValue({});
  mocks.createPurchaseItem.mockResolvedValue({});
  mocks.updatePurchaseItem.mockResolvedValue({});
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
});

describe('preserving manual purchase prices', () => {
  it('preserves a manual maximum explicitly set to null when editing another field', async () => {
    Object.assign(listedItem, { valor_minimo_manual: 300, valor_maximo_manual: null, valor_maximo: 1050 });
    await mountPlan();
    await wrapper.find('[aria-label="Editar item"]').trigger('click');
    await flushPromises();
    const dialog = wrapper.findAllComponents(Dialog).find((entry) => entry.props('header') === 'Editar item')!;
    expect(dialog.findAllComponents(InputNumber)[0].props('modelValue')).toBe(300);
    expect(dialog.findAllComponents(InputNumber)[1].props('modelValue')).toBe(null);
    await dialog.find('input').setValue('Notebook revisado');
    await dialog.find('form').trigger('submit');
    await flushPromises();
    expect(mocks.updatePurchaseItem).toHaveBeenCalledWith(1, expect.objectContaining({ nome: 'Notebook revisado', valor_minimo: 300, valor_maximo: null }));
  });

  it.each([
    { minimum: 1500, maximum: 2000, expectedMinimum: 1500, expectedMaximum: 2000 },
    { minimum: 0, maximum: null, expectedMinimum: 500, expectedMaximum: 500 },
  ])('keeps a valid manual range and uses offers only as fallback ($minimum)', async ({ minimum, maximum, expectedMinimum, expectedMaximum }) => {
    await mountPlan();
    await wrapper.findAll('button').find((button) => button.text() === 'Novo item')!.trigger('click');
    await flushPromises();
    const dialog = wrapper.findAllComponents(Dialog).find((entry) => entry.props('header') === 'Novo item')!;
    await dialog.find('input').setValue('Nova compra');
    const prices = dialog.findAllComponents(InputNumber);
    prices[0].vm.$emit('update:modelValue', minimum);
    prices[1].vm.$emit('update:modelValue', maximum);
    const optionEditor = dialog.find('.option-editor');
    optionEditor.findComponent(InputText).vm.$emit('update:modelValue', 'Loja pesquisada');
    optionEditor.findComponent(InputNumber).vm.$emit('update:modelValue', 500);
    await dialog.findAll('button').find((button) => button.text() === 'Adicionar opção')!.trigger('click');
    await flushPromises();
    await dialog.find('form').trigger('submit');
    await flushPromises();
    expect(mocks.createPurchaseItem).toHaveBeenCalledWith(expect.objectContaining({
      valor_minimo: expectedMinimum, valor_maximo: expectedMaximum,
      opcoes: [expect.objectContaining({ nome_loja: 'Loja pesquisada', valor: 500 })],
    }));
  });
});

afterEach(async () => {
  wrapper?.unmount();
  await flushPromises();
  document.body.innerHTML = '';
  vi.unstubAllGlobals();
});

async function mountPlan() {
  wrapper = mount(PurchasePlanView, { attachTo: document.body, global: { plugins: [definePrimeVue], stubs: { teleport: true } } });
  await flushPromises();
}

async function openBuy() {
  await mountPlan();
  await wrapper.find('[aria-label="Marcar como comprado"]').trigger('click');
  await flushPromises();
  return wrapper.findAllComponents(Dialog).find((dialog) => dialog.props('header') === 'Marcar como comprado')!;
}

describe('confirming a planned purchase', () => {
  it('shows a retry instead of fictitious zero totals when loading fails', async () => {
    mocks.findPurchaseItems.mockRejectedValueOnce(new Error('Resposta perdida'));
    await mountPlan();
    expect(wrapper.find('.summary-grid').exists()).toBe(false);
    expect(wrapper.text()).toContain('Não foi possível carregar os valores do plano de compras.');
    expect(wrapper.text()).not.toContain('Nenhum item no plano');
    await wrapper.findAll('button').find((button) => button.text() === 'Tentar novamente')!.trigger('click');
    await flushPromises();
    expect(wrapper.find('.summary-grid').exists()).toBe(true);
    expect(wrapper.text()).toContain('Notebook');
  });
  it('loads current options before opening and honors the selected offer including shipping', async () => {
    const dialog = await openBuy();
    expect(mocks.getPurchaseItem).toHaveBeenCalledWith(1);
    expect(dialog.props('visible')).toBe(true);
    expect(dialog.findComponent(InputNumber).props('modelValue')).toBe(1050);
    expect((dialog.find('#loja-compra').element as HTMLInputElement).value).toBe('Loja B');
    const options = dialog.findAllComponents(Select).find((select) => select.props('optionLabel') === 'nome_loja')!;
    expect(options.props('modelValue')).toBe(12);
    expect(options.props('options')).toHaveLength(2);
  });

  it('updates amount, store and link together when choosing another offer', async () => {
    const dialog = await openBuy();
    dialog.findAllComponents(Select).find((select) => select.props('optionLabel') === 'nome_loja')!.vm.$emit('update:modelValue', 11);
    await flushPromises();
    expect(dialog.findComponent(InputNumber).props('modelValue')).toBe(500);
    await dialog.findAll('button').find((button) => button.text() === 'Confirmar compra')!.trigger('click');
    await flushPromises();
    expect(mocks.buyPurchaseItem).toHaveBeenCalledWith(1, expect.objectContaining({
      opcao_id: 11, valor_pago: 500, loja: 'Loja A', link: 'https://example.com/a',
      id_conta_bancaria: 5, id_forma_pagamento: 1,
    }));
  });

  it('keeps confirmation closed if current details cannot be fetched', async () => {
    mocks.getPurchaseItem.mockRejectedValueOnce({ message: 'Dados indisponíveis' });
    const dialog = await openBuy();
    expect(dialog.props('visible')).toBe(false);
    expect(mocks.buyPurchaseItem).not.toHaveBeenCalled();
    expect(mocks.toast).toHaveBeenCalledWith(expect.objectContaining({ severity: 'error', detail: 'Dados indisponíveis' }));
  });

  it('rejects invalid prices before registering any purchase', async () => {
    const dialog = await openBuy();
    dialog.findComponent(InputNumber).vm.$emit('update:modelValue', 0);
    await dialog.findAll('button').find((button) => button.text() === 'Confirmar compra')!.trigger('click');
    await flushPromises();
    expect(mocks.buyPurchaseItem).not.toHaveBeenCalled();
    expect(dialog.props('visible')).toBe(true);
  });

  it('does not offer a second purchase for an item bought since the list was loaded', async () => {
    item.comprado = 'S';
    item.status = 'comprado';
    const dialog = await openBuy();
    expect(dialog.props('visible')).toBe(false);
    expect(mocks.buyPurchaseItem).not.toHaveBeenCalled();
    expect(mocks.toast).toHaveBeenCalledWith(expect.objectContaining({ severity: 'warn' }));
  });
});
