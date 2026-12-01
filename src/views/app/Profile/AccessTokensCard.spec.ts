import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import definePrimeVue from '@/plugins/prime';
import AccessTokensCard from './AccessTokensCard.vue';

const mocks = vi.hoisted(() => ({
  listAccessTokens: vi.fn(), createAccessToken: vi.fn(), revokeAccessToken: vi.fn(),
  toast: vi.fn(), confirm: vi.fn(), writeText: vi.fn(),
}));
vi.mock('@/services/api', () => ({ Api: class {
  listAccessTokens = mocks.listAccessTokens;
  createAccessToken = mocks.createAccessToken;
  revokeAccessToken = mocks.revokeAccessToken;
} }));
vi.mock('primevue/usetoast', () => ({ useToast: () => ({ add: mocks.toast }) }));
vi.mock('primevue/useconfirm', () => ({ useConfirm: () => ({ require: mocks.confirm }) }));

const listed = { id: 7, nome: 'ERP', prefixo: 'orb_1a2b3c4d', dthr_criacao: '2026-12-01 10:00:00', dthr_ultimo_uso: null };
const secret = 'orb_1a2b3c4d_' + 'A'.repeat(43);
let wrapper: VueWrapper;

beforeEach(() => {
  vi.clearAllMocks();
  mocks.listAccessTokens.mockResolvedValue([]);
  mocks.createAccessToken.mockResolvedValue({ ...listed, token: secret });
  mocks.revokeAccessToken.mockResolvedValue(undefined);
  mocks.writeText.mockResolvedValue(undefined);
  vi.stubGlobal('navigator', { clipboard: { writeText: mocks.writeText } });
});
afterEach(() => {
  wrapper?.unmount();
  vi.unstubAllGlobals();
});

async function mountCard() {
  wrapper = mount(AccessTokensCard, { global: { plugins: [definePrimeVue] } });
  await flushPromises();
}

describe('AccessTokensCard', () => {
  it('shows a generated token once, hidden by default, and copies it', async () => {
    await mountCard();
    mocks.listAccessTokens.mockResolvedValue([listed]);
    await wrapper.find('#token-name').setValue('  ERP  ');
    await wrapper.find('form').trigger('submit');
    await flushPromises();

    expect(mocks.createAccessToken).toHaveBeenCalledWith({ nome: 'ERP' });
    const field = wrapper.find('#created-token');
    expect((field.element as HTMLInputElement).value).toBe(secret);
    expect(field.attributes('type')).toBe('password');
    expect(wrapper.text()).toContain('orb_1a2b3c4d…');
    expect(wrapper.text()).not.toContain(secret);

    await wrapper.findAll('button').find((button) => button.text() === 'Copiar')!.trigger('click');
    expect(mocks.writeText).toHaveBeenCalledWith(secret);

    await wrapper.findAll('button').find((button) => button.text() === 'Já copiei')!.trigger('click');
    expect(wrapper.find('#created-token').exists()).toBe(false);
  });

  it('revokes a token after confirmation and reloads the list', async () => {
    mocks.listAccessTokens.mockResolvedValue([listed]);
    await mountCard();
    await wrapper.find('[aria-label="Revogar token ERP"]').trigger('click');
    expect(mocks.confirm).toHaveBeenCalledOnce();

    mocks.listAccessTokens.mockResolvedValue([]);
    await mocks.confirm.mock.calls[0]![0].accept();
    await flushPromises();
    expect(mocks.revokeAccessToken).toHaveBeenCalledWith(7);
    expect(wrapper.text()).toContain('Nenhum token ativo.');
  });
});
