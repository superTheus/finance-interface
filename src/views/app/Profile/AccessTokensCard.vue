<script setup lang="ts">
import PasswordInput from '@/components/PasswordInput.vue';
import { Api } from '@/services/api';
import type { AccessToken, CreatedAccessToken } from '@/types/types';
import { onMounted, ref } from 'vue';
import { useConfirm } from 'primevue/useconfirm';
import { useToast } from 'primevue/usetoast';

const api = new Api();
const toast = useToast();
const confirm = useConfirm();
const tokens = ref<AccessToken[]>([]);
const name = ref('');
const loading = ref(false);
const creating = ref(false);
const created = ref<CreatedAccessToken | null>(null);

function message(error: unknown): string {
  if (error && typeof error === 'object') {
    const response = (error as { response?: { data?: { message?: string } } }).response;
    if (response?.data?.message) return response.data.message;
    if ('message' in error) return String(error.message);
  }
  return 'Não foi possível concluir a operação.';
}

function formatDate(value: string | null): string {
  if (!value) return 'Nunca usado';
  const date = new Date(value.replace(' ', 'T'));
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
}

async function loadTokens(): Promise<void> {
  loading.value = true;
  try {
    tokens.value = await api.listAccessTokens();
  } catch (error) {
    toast.add({ severity: 'error', summary: 'Erro ao carregar tokens', detail: message(error), life: 4500 });
  } finally {
    loading.value = false;
  }
}

async function createToken(): Promise<void> {
  creating.value = true;
  try {
    created.value = await api.createAccessToken({ nome: name.value.trim() });
    name.value = '';
    toast.add({ severity: 'success', summary: 'Token gerado', detail: 'Copie o token agora: ele não será exibido novamente.', life: 4500 });
    await loadTokens();
  } catch (error) {
    toast.add({ severity: 'error', summary: 'Erro ao gerar token', detail: message(error), life: 4500 });
  } finally {
    creating.value = false;
  }
}

async function copyToken(): Promise<void> {
  if (!created.value) return;
  try {
    await navigator.clipboard.writeText(created.value.token);
    toast.add({ severity: 'success', summary: 'Token copiado', life: 2500 });
  } catch {
    toast.add({ severity: 'warn', summary: 'Não foi possível copiar', detail: 'Mostre o token e copie manualmente.', life: 4000 });
  }
}

function revoke(token: AccessToken): void {
  confirm.require({
    header: 'Revogar token',
    message: `Deseja revogar “${token.nome}”? Integrações que usam este token deixarão de funcionar.`,
    icon: 'pi pi-exclamation-triangle',
    rejectLabel: 'Cancelar',
    acceptLabel: 'Revogar',
    acceptClass: 'p-button-danger',
    accept: async () => {
      try {
        await api.revokeAccessToken(token.id);
        if (created.value?.id === token.id) created.value = null;
        toast.add({ severity: 'success', summary: 'Token revogado', life: 3000 });
        await loadTokens();
      } catch (error) {
        toast.add({ severity: 'error', summary: 'Erro ao revogar token', detail: message(error), life: 4500 });
      }
    },
  });
}

onMounted(loadTokens);
</script>

<template>
  <Card>
    <template #title>Tokens de acesso externo</template>
    <template #content>
      <div class="tokens">
        <p class="tokens__hint">
          Use um token para que ferramentas externas acessem seus dados pela API, enviando o header
          <code>Authorization: Bearer &lt;token&gt;</code>. O token não permite alterar senha, email nem gerenciar tokens.
        </p>

        <form class="tokens__form" @submit.prevent="createToken">
          <div>
            <label for="token-name" class="label">Nome do token</label>
            <InputText id="token-name" v-model="name" class="w-full" maxlength="100" placeholder="Ex.: Planilha, ERP, automação" />
          </div>
          <Button type="submit" label="Gerar token" icon="pi pi-key" :loading="creating" />
        </form>

        <Message v-if="created" severity="warn" :closable="false" class="tokens__created">
          <div class="tokens__created-body">
            <strong>Copie seu novo token agora. Ele não será exibido novamente.</strong>
            <div class="tokens__secret">
              <PasswordInput id="created-token" :model-value="created.token" readonly toggle-label="token"
                aria-label="Token gerado" autocomplete="off" />
              <Button icon="pi pi-copy" label="Copiar" severity="secondary" @click="copyToken" />
            </div>
            <Button label="Já copiei" text size="small" class="tokens__dismiss" @click="created = null" />
          </div>
        </Message>

        <template v-if="loading"><!-- carregamento exibido pelo loader global --></template>
        <div v-else-if="!tokens.length" class="tokens__empty">Nenhum token ativo.</div>
        <ul v-else class="tokens__list">
          <li v-for="token in tokens" :key="token.id" class="tokens__item">
            <div class="tokens__info">
              <strong>{{ token.nome }}</strong>
              <code>{{ token.prefixo }}…</code>
              <small>Criado em {{ formatDate(token.dthr_criacao) }} · Último uso: {{ formatDate(token.dthr_ultimo_uso) }}</small>
            </div>
            <Button icon="pi pi-trash" text rounded severity="danger" :aria-label="`Revogar token ${token.nome}`" @click="revoke(token)" />
          </li>
        </ul>
      </div>
    </template>
  </Card>
</template>

<style scoped lang="scss">
.tokens { display: grid; gap: 1rem; }
.tokens__hint { margin: 0; color: var(--app-text-muted); font-size: .85rem; line-height: 1.45; }
.tokens__hint code, .tokens__info code { overflow-wrap: anywhere; font-size: .8rem; }
.tokens__form { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 1rem; align-items: end; }
.tokens__created-body { display: grid; gap: .6rem; width: 100%; }
.tokens__secret { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: .5rem; }
.tokens__dismiss { justify-self: end; }
.tokens__empty { color: var(--app-text-muted); font-size: .85rem; }
.tokens__list { display: grid; gap: .5rem; margin: 0; padding: 0; list-style: none; }
.tokens__item {
  display: flex; align-items: center; justify-content: space-between; gap: .75rem;
  padding: .65rem .8rem; border: 1px solid var(--p-content-border-color); border-radius: var(--p-border-radius-md, 6px);
}
.tokens__info { display: grid; gap: .15rem; min-width: 0; }
.tokens__info strong { color: var(--app-text); overflow-wrap: anywhere; }
.tokens__info small { color: var(--app-text-muted); font-size: .75rem; }
:deep(.tokens__created .p-message-text) { width: 100%; }
@media (max-width: 600px) {
  .tokens__form, .tokens__secret { grid-template-columns: 1fr; }
}
</style>
