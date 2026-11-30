import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import Dialog from 'primevue/dialog';
import InputNumber from 'primevue/inputnumber';
import Select from 'primevue/select';
import SplitButton from 'primevue/splitbutton';
import type { MenuItem } from 'primevue/menuitem';
import definePrimeVue from '@/plugins/prime';
import BankAccounts from './BankAccounts.vue';

const mocks = vi.hoisted(() => ({ findBankAccounts: vi.fn(), transferBankBalance: vi.fn(), createBankAccount: vi.fn(), updateBankAccount: vi.fn(), toast: vi.fn() }));
vi.mock('@/services/api', () => ({ Api: class {
  findBankAccounts = mocks.findBankAccounts;
  transferBankBalance = mocks.transferBankBalance;
  createBankAccount = mocks.createBankAccount;
  updateBankAccount = mocks.updateBankAccount;
} }));
vi.mock('@/stores/user', () => ({ useUserStore: () => ({ user: { id: 1 } }) }));
vi.mock('primevue/usetoast', () => ({ useToast: () => ({ add: mocks.toast }) }));
vi.mock('primevue/useconfirm', () => ({ useConfirm: () => ({ require: vi.fn() }) }));

let wrapper: VueWrapper;
beforeEach(() => {
  vi.clearAllMocks();
  mocks.findBankAccounts.mockResolvedValue({ data: [
    { id: 1, id_usuario: 1, descricao: 'Origem', saldo: 100, principal: 'S' },
    { id: 2, id_usuario: 1, descricao: 'Destino', saldo: 25, principal: 'N' },
  ] });
  mocks.transferBankBalance.mockResolvedValue(undefined);
  mocks.createBankAccount.mockResolvedValue({ id: 3 });
  mocks.updateBankAccount.mockResolvedValue({ id: 1 });
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
});
afterEach(async () => {
  wrapper?.unmount();
  await flushPromises();
  document.body.innerHTML = '';
  vi.unstubAllGlobals();
});

async function openTransfer() {
  wrapper = mount(BankAccounts, { attachTo: document.body, global: { plugins: [definePrimeVue], stubs: { teleport: true } } });
  await flushPromises();
  const menu = wrapper.findComponent(SplitButton).props('model') as MenuItem[];
  const transfer = menu.find((item) => item.label === 'Transferir saldo')!;
  transfer.command!({ originalEvent: new Event('click'), item: transfer });
  await flushPromises();
  const dialog = wrapper.findAllComponents(Dialog).find((entry) => entry.props('header') === 'Transferir saldo')!;
  dialog.findComponent(Select).vm.$emit('update:modelValue', 2);
  dialog.findComponent(InputNumber).vm.$emit('update:modelValue', 12.34);
  await flushPromises();
  return dialog;
}

describe('transfer retry protection', () => {
  it('reuses the operation key on retry after an ambiguous network error', async () => {
    mocks.transferBankBalance.mockRejectedValueOnce(new Error('Resposta perdida'));
    const dialog = await openTransfer();
    const submit = () => dialog.findAll('button').find((button) => button.text() === 'Transferir')!.trigger('click');
    await submit();
    await flushPromises();
    expect(dialog.props('visible')).toBe(true);
    const first = mocks.transferBankBalance.mock.calls[0][0];
    expect(first).toEqual(expect.objectContaining({ id_origem: 1, id_destino: 2, valor: 12.34, chave_idempotencia: expect.any(String) }));
    await submit();
    await flushPromises();
    expect(mocks.transferBankBalance.mock.calls[1][0]).toEqual(first);
    expect(dialog.props('visible')).toBe(false);
  });

  it('disables another submission while the first transfer is still pending', async () => {
    let complete!: () => void;
    mocks.transferBankBalance.mockReturnValueOnce(new Promise<void>((resolve) => { complete = resolve; }));
    const dialog = await openTransfer();
    const button = dialog.findAll('button').find((entry) => entry.text() === 'Transferir')!;
    await button.trigger('click');
    await button.trigger('click');
    expect(mocks.transferBankBalance).toHaveBeenCalledTimes(1);
    expect(button.attributes('disabled')).toBeDefined();
    complete();
    await flushPromises();
    expect(dialog.props('visible')).toBe(false);
  });
});

describe('bank balance input', () => {
  it('does not turn a cleared balance into zero and preserves the form after a backend refusal', async () => {
    wrapper = mount(BankAccounts, { attachTo: document.body, global: { plugins: [definePrimeVue], stubs: { teleport: true } } });
    await flushPromises();
    await wrapper.findAll('button').find((button) => button.text() === 'Nova conta')!.trigger('click');
    const dialog = wrapper.findAllComponents(Dialog).find((entry) => entry.props('header') === 'Nova Conta Bancária')!;
    await dialog.find('#descricao').setValue('Conta com cheque especial');
    dialog.findComponent(InputNumber).vm.$emit('update:modelValue', null);
    const save = () => dialog.findAll('button').find((button) => button.text() === 'Salvar')!.trigger('click');
    await save();
    await flushPromises();
    expect(mocks.createBankAccount).not.toHaveBeenCalled();
    mocks.createBankAccount.mockRejectedValueOnce({ response: { data: { message: 'Não foi possível registrar o ajuste.' } } });
    dialog.findComponent(InputNumber).vm.$emit('update:modelValue', -25.01);
    await save();
    await flushPromises();
    expect(mocks.createBankAccount).toHaveBeenCalledWith({ descricao: 'Conta com cheque especial', saldo: -25.01, principal: 'N' });
    expect(dialog.props('visible')).toBe(true);
    expect((dialog.find('#descricao').element as HTMLInputElement).value).toBe('Conta com cheque especial');
    expect(mocks.toast).toHaveBeenCalledWith(expect.objectContaining({ detail: 'Não foi possível registrar o ajuste.' }));
  });
});
