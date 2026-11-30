import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import Select from 'primevue/select';
import moment from 'moment';
import type { ResumeBills } from '@/types/types';
import definePrimeVue from '@/plugins/prime';
import DashboardView from './DashboardView.vue';

const mocks = vi.hoisted(() => ({
  findBills: vi.fn(), resumes: vi.fn(), resumesYear: vi.fn(), categorySummary: vi.fn(),
  resumesPeriod: vi.fn(), findBankAccounts: vi.fn(),
}));
vi.mock('@/services/api', () => ({ Api: class {
  findBills = mocks.findBills;
  resumes = mocks.resumes;
  resumesYear = mocks.resumesYear;
  categorySummary = mocks.categorySummary;
  resumesPeriod = mocks.resumesPeriod;
  findBankAccounts = mocks.findBankAccounts;
} }));
vi.mock('@/stores/user', () => ({ useUserStore: () => ({ user: { id: 1 } }) }));

let wrapper: VueWrapper;
const resume = (saldo: number): ResumeBills => ({
  saldo, totalPagar: 0, totalPago: 0, totalFaltaPagar: 0,
  totalReceber: saldo, totalRecebido: saldo, totalFaltaReceber: 0,
  quantidadeFaltaPagar: 0, quantidadePaga: 0, quantidadeTotalPagar: 0,
  quantidadeFaltaReceber: 0, quantidadeRecebida: 0, quantidadeTotalReceber: 0,
});

beforeEach(() => {
  vi.clearAllMocks();
  mocks.findBills.mockResolvedValue({ data: [] });
  mocks.resumes.mockResolvedValue(resume(100));
  mocks.resumesYear.mockResolvedValue([]);
  mocks.categorySummary.mockResolvedValue({ categorias: [], total_gasto: 0, quantidade_sem_categoria: 0, media_por_categoria: 0 });
  mocks.resumesPeriod.mockResolvedValue([]);
  mocks.findBankAccounts.mockResolvedValue({ data: [] });
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
});

afterEach(async () => {
  wrapper?.unmount();
  await flushPromises();
  document.body.innerHTML = '';
  vi.unstubAllGlobals();
});

function mountDashboard() {
  wrapper = mount(DashboardView, {
    attachTo: document.body,
    global: { plugins: [definePrimeVue], stubs: { Chart: true, OrbitLoader: true, teleport: true } },
  });
}

describe('dashboard period consistency', () => {
  it('ignores an older period response that finishes after the selected period', async () => {
    let resolveOld!: (value: ResumeBills) => void;
    let resolveCurrent!: (value: ResumeBills) => void;
    mocks.resumes.mockReturnValueOnce(new Promise<ResumeBills>((resolve) => { resolveOld = resolve; }))
      .mockReturnValueOnce(new Promise<ResumeBills>((resolve) => { resolveCurrent = resolve; }));
    mountDashboard();
    await flushPromises();
    expect(mocks.resumes).toHaveBeenCalledWith(expect.objectContaining({ base: 'vencimento' }));
    expect(mocks.resumesYear).toHaveBeenCalledWith(expect.objectContaining({ base: 'vencimento' }));
    expect(mocks.resumesPeriod).toHaveBeenCalledWith(expect.objectContaining({ base: 'vencimento' }));
    const selectedMonth = moment().month() === 11 ? 1 : 12;
    wrapper.findComponent(Select).vm.$emit('update:modelValue', selectedMonth);
    await flushPromises();
    resolveCurrent(resume(200));
    await flushPromises();
    const currentValue = wrapper.find('.balance-content h3').text();
    expect(currentValue).toContain('200');
    resolveOld(resume(50));
    await flushPromises();
    expect(wrapper.find('.balance-content h3').text()).toBe(currentValue);
    expect(wrapper.findComponent(Select).props('modelValue')).toBe(selectedMonth);
  });

  it('hides previous financial values and shows a visible error when the new period fails', async () => {
    mountDashboard();
    await flushPromises();
    expect(wrapper.find('.balance-content h3').text()).toContain('100');
    mocks.resumes.mockRejectedValueOnce(new Error('network failure'));
    wrapper.findComponent(Select).vm.$emit('update:modelValue', moment().month() === 11 ? 1 : 12);
    await flushPromises();
    expect(wrapper.find('.balance-content h3').exists()).toBe(false);
    expect(wrapper.text()).toContain('Não foi possível carregar os indicadores deste período');
    expect(wrapper.text()).not.toContain('Saldo previsto');
    await wrapper.findAll('button').find((button) => button.text() === 'Tentar novamente')!.trigger('click');
    await flushPromises();
    expect(wrapper.find('.balance-content h3').text()).toContain('100');
  });
});
