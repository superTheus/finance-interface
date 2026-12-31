<script setup lang="ts">
import { Api } from '@/services/api';
import type { Contact, ContactInput, PixKeyType } from '@/types/types';
import { useConfirm } from 'primevue/useconfirm';
import { useToast } from 'primevue/usetoast';
import { computed, onMounted, ref } from 'vue';

type ContactForm = {
  nome: string;
  email: string;
  telefone: string;
  tipo_chave_pix: PixKeyType | null;
  chave_pix: string;
};

const pixTypes: { label: string; value: PixKeyType; placeholder: string }[] = [
  { label: 'CPF', value: 'CPF', placeholder: '000.000.000-00' },
  { label: 'CNPJ', value: 'CNPJ', placeholder: '00.000.000/0000-00' },
  { label: 'Email', value: 'EMAIL', placeholder: 'nome@exemplo.com' },
  { label: 'Telefone', value: 'TELEFONE', placeholder: '(92) 99999-9999' },
  { label: 'Chave aleatória', value: 'ALEATORIA', placeholder: '00000000-0000-0000-0000-000000000000' },
];

const api = new Api();
const toast = useToast();
const confirm = useConfirm();
const contacts = ref<Contact[]>([]);
const loading = ref(true);
const saving = ref(false);
const dialogVisible = ref(false);
const editingId = ref<number | null>(null);
const form = ref<ContactForm>(emptyForm());
const dialogTitle = computed(() => editingId.value === null ? 'Novo contato' : 'Editar contato');
const pixPlaceholder = computed(() =>
  pixTypes.find((type) => type.value === form.value.tipo_chave_pix)?.placeholder ?? 'Selecione o tipo da chave');

function emptyForm(): ContactForm {
  return { nome: '', email: '', telefone: '', tipo_chave_pix: null, chave_pix: '' };
}

function pixLabel(type: PixKeyType | null): string {
  return pixTypes.find((item) => item.value === type)?.label ?? '';
}

function errorMessage(error: unknown): string {
  const failure = error as { response?: { data?: { message?: string } } } | null;
  return failure?.response?.data?.message || 'Não foi possível concluir a operação.';
}

async function loadContacts(): Promise<void> {
  loading.value = true;
  try {
    contacts.value = await api.listContacts();
  } catch (error) {
    toast.add({ severity: 'error', summary: 'Erro ao carregar contatos', detail: errorMessage(error), life: 4000 });
  } finally {
    loading.value = false;
  }
}

function openCreate(): void {
  editingId.value = null;
  form.value = emptyForm();
  dialogVisible.value = true;
}

function openEdit(contact: Contact): void {
  editingId.value = contact.id;
  form.value = {
    nome: contact.nome,
    email: contact.email ?? '',
    telefone: contact.telefone ?? '',
    tipo_chave_pix: contact.tipo_chave_pix,
    chave_pix: contact.chave_pix ?? '',
  };
  dialogVisible.value = true;
}

async function save(): Promise<void> {
  if (saving.value) return;
  const payload: ContactInput = {
    nome: form.value.nome.trim(),
    email: form.value.email.trim() || null,
    telefone: form.value.telefone.trim() || null,
    tipo_chave_pix: form.value.tipo_chave_pix,
    chave_pix: form.value.chave_pix.trim() || null,
  };
  if (!payload.nome) {
    toast.add({ severity: 'warn', summary: 'Informe o nome do contato', life: 4000 });
    return;
  }
  if (!payload.tipo_chave_pix !== !payload.chave_pix) {
    toast.add({ severity: 'warn', summary: 'Confira a chave Pix', detail: 'Informe a chave Pix junto com o tipo da chave.', life: 4000 });
    return;
  }

  saving.value = true;
  try {
    if (editingId.value === null) {
      await api.createContact(payload);
    } else {
      await api.updateContact(editingId.value, payload);
    }
    dialogVisible.value = false;
    toast.add({ severity: 'success', summary: 'Contato salvo', life: 3000 });
    await loadContacts();
  } catch (error) {
    toast.add({ severity: 'error', summary: 'Erro ao salvar contato', detail: errorMessage(error), life: 4000 });
  } finally {
    saving.value = false;
  }
}

function remove(contact: Contact): void {
  confirm.require({
    header: 'Excluir contato',
    message: `Deseja excluir “${contact.nome}”? As contas associadas continuam, mas ficam sem contato.`,
    icon: 'pi pi-exclamation-triangle',
    rejectLabel: 'Cancelar',
    acceptLabel: 'Excluir',
    acceptClass: 'p-button-danger',
    accept: async () => {
      try {
        await api.deleteContact(contact.id);
        toast.add({ severity: 'success', summary: 'Contato excluído', life: 3000 });
        await loadContacts();
      } catch (error) {
        toast.add({ severity: 'error', summary: 'Erro ao excluir contato', detail: errorMessage(error), life: 4000 });
      }
    },
  });
}

onMounted(loadContacts);
</script>

<template>
  <section class="contacts-page app-page">
    <div class="list-header">
      <div>
        <p class="eyebrow">Contatos</p>
        <h2>Seus contatos</h2>
        <span>Guarde os dados de quem você paga ou recebe e associe às suas contas.</span>
      </div>
      <div class="page-actions">
        <Button label="Novo contato" icon="pi pi-plus" class="p-button-sm" @click="openCreate" />
      </div>
    </div>

    <template v-if="loading"><!-- carregamento exibido pelo loader global --></template>
    <div v-else-if="!contacts.length" class="empty-state orbit-panel">
      <i class="pi pi-users"></i>
      <strong>Nenhum contato cadastrado</strong>
      <span>Adicione seu primeiro contato para começar.</span>
    </div>
    <div v-else class="responsive-table">
      <DataTable :value="contacts" stripedRows>
        <Column header="Nome">
          <template #body="{ data }"><strong>{{ data.nome }}</strong></template>
        </Column>
        <Column header="Email"><template #body="{ data }">{{ data.email || '—' }}</template></Column>
        <Column header="Telefone"><template #body="{ data }">{{ data.telefone || '—' }}</template></Column>
        <Column header="Chave Pix">
          <template #body="{ data }">
            <template v-if="data.chave_pix">
              <span class="pix-key">{{ data.chave_pix }}</span>
              <small class="block">{{ pixLabel(data.tipo_chave_pix) }}</small>
            </template>
            <template v-else>—</template>
          </template>
        </Column>
        <Column header="Ações">
          <template #body="{ data }">
            <div class="table-actions">
              <Button icon="pi pi-pencil" text rounded aria-label="Editar contato" @click="openEdit(data)" />
              <Button icon="pi pi-trash" text rounded severity="danger" aria-label="Excluir contato" @click="remove(data)" />
            </div>
          </template>
        </Column>
      </DataTable>
    </div>

    <Dialog v-model:visible="dialogVisible" modal :header="dialogTitle" class="contact-dialog">
      <form id="contact-form" class="form-grid" novalidate @submit.prevent="save">
        <div class="full">
          <label class="label" for="contact-name">Nome *</label>
          <InputText id="contact-name" v-model="form.nome" class="w-full" maxlength="100" />
        </div>
        <div>
          <label class="label" for="contact-email">Email</label>
          <InputText id="contact-email" v-model="form.email" type="email" class="w-full" maxlength="190" />
        </div>
        <div>
          <label class="label" for="contact-phone">Telefone</label>
          <InputText id="contact-phone" v-model="form.telefone" type="tel" class="w-full" maxlength="30" />
        </div>
        <div>
          <label class="label" for="contact-pix-type">Tipo de chave Pix</label>
          <Select inputId="contact-pix-type" v-model="form.tipo_chave_pix" :options="pixTypes" optionLabel="label"
            optionValue="value" showClear placeholder="Selecione" class="w-full" />
        </div>
        <div>
          <label class="label" for="contact-pix-key">Chave Pix</label>
          <InputText id="contact-pix-key" v-model="form.chave_pix" class="w-full" maxlength="190" :placeholder="pixPlaceholder" />
        </div>
      </form>
      <template #footer>
        <Button label="Cancelar" severity="secondary" @click="dialogVisible = false" />
        <Button type="submit" form="contact-form" label="Salvar contato" icon="pi pi-check" :loading="saving" :disabled="saving" />
      </template>
    </Dialog>
  </section>
</template>

<style scoped lang="scss">
.contacts-page { align-content: start; gap: .75rem; }
.empty-state i { font-size: 2rem; color: var(--orbit-purple); }
.empty-state strong, .empty-state span { display: block; margin-top: .4rem; }
.table-actions { display: flex; gap: .1rem; }
.pix-key { overflow-wrap: anywhere; }
:global(.contact-dialog) { width: min(38rem, calc(100vw - 2rem)); }
</style>
