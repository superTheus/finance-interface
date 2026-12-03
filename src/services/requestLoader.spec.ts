import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import axios from 'axios';
import { attachGlobalLoader, beginRequest, endRequest, isGlobalLoading } from './requestLoader';

beforeEach(() => vi.useFakeTimers());
afterEach(async () => {
  await vi.runAllTimersAsync();
  vi.useRealTimers();
});

describe('global request loader', () => {
  it('stays visible until the last of several concurrent requests finishes', () => {
    beginRequest();
    beginRequest();
    expect(isGlobalLoading.value).toBe(true);

    endRequest();
    vi.advanceTimersByTime(1000);
    expect(isGlobalLoading.value).toBe(true);

    endRequest();
    vi.advanceTimersByTime(1000);
    expect(isGlobalLoading.value).toBe(false);
  });

  it('keeps one continuous loader when a request starts right after another ends', () => {
    beginRequest();
    vi.advanceTimersByTime(600);
    endRequest();
    vi.advanceTimersByTime(100);
    beginRequest();
    vi.advanceTimersByTime(1000);
    expect(isGlobalLoading.value).toBe(true);

    endRequest();
    vi.advanceTimersByTime(199);
    expect(isGlobalLoading.value).toBe(true);
    vi.advanceTimersByTime(1);
    expect(isGlobalLoading.value).toBe(false);
  });

  it('does not flash: a fast request keeps the loader for the minimum time', () => {
    beginRequest();
    vi.advanceTimersByTime(10);
    endRequest();
    vi.advanceTimersByTime(400);
    expect(isGlobalLoading.value).toBe(true);
    vi.advanceTimersByTime(50);
    expect(isGlobalLoading.value).toBe(false);
  });

  it('tracks axios requests, including failed ones, unless globalLoader is false', async () => {
    const instance = axios.create();
    let resolveRequest!: () => void;
    instance.defaults.adapter = (config) => new Promise((resolve, reject) => {
      if (config.url === '/fail') return reject(Object.assign(new Error('boom'), { config }));
      resolveRequest = () => resolve({ data: {}, status: 200, statusText: 'OK', headers: {}, config });
    });
    attachGlobalLoader(instance);

    const ok = instance.get('/ok');
    await vi.advanceTimersByTimeAsync(0);
    expect(isGlobalLoading.value).toBe(true);
    resolveRequest();
    await ok;
    await vi.advanceTimersByTimeAsync(1000);
    expect(isGlobalLoading.value).toBe(false);

    await expect(instance.get('/fail')).rejects.toThrow('boom');
    expect(isGlobalLoading.value).toBe(true);
    await vi.advanceTimersByTimeAsync(1000);
    expect(isGlobalLoading.value).toBe(false);

    const silent = instance.get('/silent', { globalLoader: false });
    await vi.advanceTimersByTimeAsync(0);
    expect(isGlobalLoading.value).toBe(false);
    resolveRequest();
    await silent;
  });
});

describe('global request loader with an auth interceptor that can refuse', () => {
  it('does not get stuck when the request is refused before being sent', async () => {
    const instance = axios.create();
    instance.defaults.adapter = (config) => Promise.resolve({ data: {}, status: 200, statusText: 'OK', headers: {}, config });
    attachGlobalLoader(instance);
    instance.interceptors.request.use(() => { throw new Error('sem credenciais'); });

    await expect(instance.get('/chat')).rejects.toThrow('sem credenciais');
    await vi.advanceTimersByTimeAsync(1000);
    expect(isGlobalLoading.value).toBe(false);
  });
});
