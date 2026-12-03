import { readonly, ref } from 'vue';
import type { AxiosInstance, InternalAxiosRequestConfig } from 'axios';

declare module 'axios' {
  interface AxiosRequestConfig {
    /** `false` faz o request rodar sem abrir o loader global de tela cheia. */
    globalLoader?: boolean;
  }
  interface InternalAxiosRequestConfig {
    _globalLoaderTracked?: boolean;
  }
}

// Tempo mínimo na tela, para o loader não piscar em requests muito rápidos.
const MIN_VISIBLE_MS = 450;
// Espera depois do último request terminar: telas que encadeiam chamadas
// (uma termina e dispara a próxima) mantêm um único loader contínuo até tudo carregar.
const HIDE_GRACE_MS = 200;

const visible = ref(false);
let pending = 0;
let shownAt = 0;
let hideTimer: ReturnType<typeof setTimeout> | undefined;

/** `true` enquanto houver algum request em andamento (com as margens acima). */
export const isGlobalLoading = readonly(visible);

export function beginRequest() {
  pending += 1;
  clearTimeout(hideTimer);
  hideTimer = undefined;
  if (!visible.value) {
    visible.value = true;
    shownAt = Date.now();
  }
}

export function endRequest() {
  pending = Math.max(0, pending - 1);
  if (pending > 0) return;

  const wait = Math.max(HIDE_GRACE_MS, MIN_VISIBLE_MS - (Date.now() - shownAt));
  clearTimeout(hideTimer);
  hideTimer = setTimeout(() => {
    hideTimer = undefined;
    if (pending === 0) visible.value = false;
  }, wait);
}

function finish(config?: InternalAxiosRequestConfig) {
  if (!config?._globalLoaderTracked) return;
  config._globalLoaderTracked = false;
  endRequest();
}

/** Liga o loader global a todos os requests feitos por esta instância do axios. */
export function attachGlobalLoader(instance: AxiosInstance) {
  instance.interceptors.request.use((config) => {
    if (config.globalLoader !== false) {
      config._globalLoaderTracked = true;
      beginRequest();
    }
    return config;
  });

  instance.interceptors.response.use(
    (response) => {
      finish(response.config);
      return response;
    },
    (error) => {
      finish(error?.config);
      return Promise.reject(error);
    },
  );
}
