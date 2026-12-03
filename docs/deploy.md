# Deploy automático

Todo push na `master` roda `.github/workflows/deploy.yml`:

1. instala as dependências (`yarn install --frozen-lockfile`);
2. roda os testes unitários (`vitest run`);
3. compila com type-check (`yarn build`), usando as variáveis do repositório;
4. envia `dist/` para `/www/wwwroot/orbitus.supertheus.site` na VPS por rsync;
5. confere se `https://orbitus.supertheus.site/` responde.

Se os testes ou o build falharem, nada é enviado. Também dá para rodar à mão em
**Actions → Deploy front → Run workflow**.

Detalhes do envio:

- `.user.ini` (imutável, do aaPanel) e `.well-known/` (certificado) nunca são tocados.
- Os arquivos trocam de uma vez no fim (`--delay-updates`).
- Assets antigos ficam 14 dias, para abas e o PWA ainda na versão anterior não quebrarem.

## Configuração no GitHub (Settings → Secrets and variables → Actions)

**Secrets**

| Nome | Valor |
| --- | --- |
| `VPS_HOST` | IP da VPS |
| `VPS_USER` | usuário SSH (hoje `root`) |
| `VPS_SSH_KEY` | chave privada exclusiva de deploy (`~/.ssh/orbitus_deploy`) |
| `VPS_KNOWN_HOSTS` | linha do `ssh-keyscan -t ed25519 <IP>` da VPS |

**Variables** (públicas: entram no JavaScript do navegador)

| Nome | Exemplo |
| --- | --- |
| `VITE_API_BASE_URL` | `https://apifinance.supertheus.site` |
| `VITE_AGENT_URL_BASE` | URL pública do agente (opcional) |
| `VITE_GOOGLE_CLIENT_ID` | ID do cliente OAuth do Google |

Para revogar o acesso do GitHub à VPS, apague a linha `github-actions-orbitus-deploy`
de `/root/.ssh/authorized_keys`.
