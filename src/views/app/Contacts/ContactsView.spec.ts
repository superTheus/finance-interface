import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import Dialog from 'primevue/dialog';
import Select from 'primevue/select';
import definePrimeVue from '@/plugins/prime';
import ContactsView from './ContactsView.vue';

const mocks = vi.hoisted(() => ({
  listContacts: vi.fn(), createContact: vi.fn(), updateContact: vi.fn(), deleteContact: vi.fn(), toast: vi.fn(), confirm: vi.fn(),
}));
vi.mock('@/services/api', () => ({ Api: class {
  listContacts = mocks.listContacts;
  createContact = mocks.createContact;
  updateContact = mocks.updateContact;
  deleteContact = mocks.deleteContact;
} }));
vi.mock('primevue/usetoast', () => ({ useToast: () => ({ add: mocks.toast }) }));
vi.mock('primevue/useconfirm', () => ({ useConfirm: () => ({ require: mocks.confirm }) }));

let wrapper: VueWrapper;

beforeEach(async () => {
  vi.clearAllMocks();
  mocks.listContacts.mockResolvedValue([
    { id: 7, nome: 'Ana', email: 'ana@example.com', telefone: null, tipo_chave_pix: 'EMAIL', chave_pix: 'ana@example.com' },
  ]);
  mocks.createContact.mockResolvedValue({ id: 8 });
  mocks.updateContact.mockResolvedValue({ id: 7 });
  mocks.deleteContact.mockResolvedValue(undefined);
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  wrapper = mount(ContactsView, { attachTo: document.body, global: { plugins: [definePrimeVue], stubs: { teleport: true } } });
  await flushPromises();
});

afterEach(async () => {
  wrapper.unmount();
  await flushPromises();
  document.body.innerHTML = '';
  vi.unstubAllGlobals();
});

async function open(label: string) {
  await wrapper.findAll('button').find((button) => button.text() === label || button.attributes('aria-label') === label)!.trigger('click');
  await flushPromises();
  return wrapper.findComponent(Dialog);
}

describe('contacts registration', () => {
  it('creates a contact with only a name', async () => {
    const dialog = await open('Novo contato');
    await dialog.find('#contact-name').setValue(' Bia ');
    await dialog.find('form').trigger('submit');
    await flushPromises();
    expect(mocks.createContact).toHaveBeenCalledWith({ nome: 'Bia', email: null, telefone: null, tipo_chave_pix: null, chave_pix: null });
    expect(dialog.props('visible')).toBe(false);
  });

  it('requires a name and a key type for the Pix key', async () => {
    const dialog = await open('Novo contato');
    await dialog.find('form').trigger('submit');
    await dialog.find('#contact-name').setValue('Bia');
    await dialog.find('#contact-pix-key').setValue('bia@example.com');
    await dialog.find('form').trigger('submit');
    await flushPromises();
    expect(mocks.createContact).not.toHaveBeenCalled();
    expect(mocks.toast).toHaveBeenCalledTimes(2);
    dialog.findComponent(Select).vm.$emit('update:modelValue', 'EMAIL');
    await dialog.find('form').trigger('submit');
    await flushPromises();
    expect(mocks.createContact).toHaveBeenCalledWith(expect.objectContaining({ tipo_chave_pix: 'EMAIL', chave_pix: 'bia@example.com' }));
  });

  it('edits keeping the other fields and deletes only after confirmation', async () => {
    const dialog = await open('Editar contato');
    await dialog.find('#contact-phone').setValue('(92) 99123-4567');
    await dialog.find('form').trigger('submit');
    await flushPromises();
    expect(mocks.updateContact).toHaveBeenCalledWith(7, {
      nome: 'Ana', email: 'ana@example.com', telefone: '(92) 99123-4567', tipo_chave_pix: 'EMAIL', chave_pix: 'ana@example.com',
    });
    await open('Excluir contato');
    expect(mocks.deleteContact).not.toHaveBeenCalled();
    await mocks.confirm.mock.calls[0][0].accept();
    expect(mocks.deleteContact).toHaveBeenCalledWith(7);
  });

  it('shows the server refusal and keeps the form open', async () => {
    mocks.createContact.mockRejectedValueOnce(Object.assign(new Error('Request failed with status code 422'), {
      response: { data: { message: 'Informe um CPF válido na chave Pix.' } },
    }));
    const dialog = await open('Novo contato');
    await dialog.find('#contact-name').setValue('Bia');
    await dialog.find('form').trigger('submit');
    await flushPromises();
    expect(mocks.toast).toHaveBeenCalledWith(expect.objectContaining({ detail: 'Informe um CPF válido na chave Pix.' }));
    expect(dialog.props('visible')).toBe(true);
  });
});
