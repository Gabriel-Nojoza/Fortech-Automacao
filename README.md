# Agenda TikTok: painel de agendamento de vídeos de produtos

O cliente entra no painel, cadastra o produto, sobe o vídeo, gera a legenda com IA e escolhe o horário. O n8n pega o vídeo e agenda no **Postiz** (hospedado na sua VPS), e o Postiz publica no TikTok na hora certa.

```
Painel (Next.js) ──► Supabase (tabela + bucket "videos")
                           │  a cada 5 min
                           ▼
                        n8n ──► Postiz (/upload + /posts) ──► TikTok
```

**Status no painel:** Na fila → Enviando → Agendado → Publicado (ou Erro, com botão "Tentar de novo").
O n8n só envia ao Postiz quando faltam **30 min** para o horário (dá para mudar em `minutos_antecedencia`). Até esse momento, o cliente ainda pode excluir o vídeo.

---

## ⚠️ Antes de vender: auditoria do TikTok

O Postiz self-hosted publica usando **o seu app** de desenvolvedor do TikTok. Enquanto esse app não passar na auditoria do TikTok:
- os posts saem **privados (só eu)**, mesmo escolhendo público;
- a conta do TikTok precisa estar privada, e no máximo 5 contas podem postar por dia.

Você tem duas saídas até a aprovação sair:
1. **`posting_method = UPLOAD`** no n8n: o vídeo cai na caixa de entrada do app do TikTok do cliente e ele toca em "Publicar" (precisa ser em até 24 h). Legenda e configurações extras se perdem; só o título vai junto.
2. Pedir a auditoria já com o painel funcionando. O TikTok pede site público, termos de uso, política de privacidade e um vídeo de demonstração do fluxo de postagem.

---

## 1. Supabase

1. Crie um projeto e rode no SQL Editor, nesta ordem:
   - `supabase/schema.sql`: tabela, regras de acesso (RLS) e o bucket privado `videos`;
   - `supabase/002_varios_por_dia.sql`: horários fixos da loja (tabela `preferencias`) e o limite de 15 vídeos por dia.
2. **Authentication → Providers → Email:** desligue "Allow new users to sign up".
3. **Authentication → Users → Add user:** crie o login do cliente (e-mail + senha).
4. O limite de upload no plano Free é 50 MB por arquivo. Para aceitar vídeos maiores, aumente em Storage → Settings e mude `MAX_MB` em `src/app/novo/page.tsx`.

## 2. Postiz na VPS

1. Suba o Postiz com Docker (docs.postiz.com, seção de instalação) num subdomínio HTTPS, ex.: `postiz.seudominio.com.br`.
2. Crie o app em developers.tiktok.com:
   - produtos **Login Kit** + **Content Posting API** (ligue **Direct Post**);
   - escopos: `user.info.basic`, `user.info.profile`, `video.create`, `video.publish`, `video.upload`;
   - redirect: `https://postiz.seudominio.com.br/integrations/social/tiktok`;
   - verifique o domínio do Postiz (o TikTok baixa o vídeo de lá).
3. No `.env` do Postiz: `TIKTOK_CLIENT_ID` e `TIKTOK_CLIENT_SECRET`. Depois reinicie.
4. No Postiz: **Add Channel → TikTok** e faça login com a conta do cliente.
5. **Settings → Public API:** copie a API key.
6. Pegue o ID do canal TikTok:
   ```bash
   curl -H "Authorization: SUA_API_KEY" https://postiz.seudominio.com.br/api/public/v1/integrations
   ```
   > No Docker padrão (um domínio só), a API pública fica em `/api/public/v1`. Se você separou o backend em outro domínio, use `https://BACKEND/public/v1`. Se o curl acima responder 404, é esse o caso.

## 3. n8n

1. Importe `n8n/workflow-tiktok-postiz.json`.
2. Abra o nó **Configuração** e preencha:

| Campo | Valor |
|---|---|
| `supabase_url` | URL do projeto |
| `supabase_service_key` | service_role key (Settings → API). **Nunca coloque no painel.** |
| `postiz_api_url` | ex.: `https://postiz.seudominio.com.br/api/public/v1` |
| `postiz_api_key` | API key do Postiz |
| `tiktok_integration_id` | ID do passo 2.6 |
| `posting_method` | `DIRECT_POST` (app auditado) ou `UPLOAD` (rascunho no app) |
| `privacy_level` | `PUBLIC_TO_EVERYONE` |
| `minutos_antecedencia` | `30` |

3. Ative o workflow.

No nó "Agendar no Postiz", o post sai marcado como **conteúdo da própria marca** (`brand_organic_toggle: true`), que é o que o TikTok exige quando uma loja divulga os próprios produtos. Se for publi paga para terceiros, troque para `brand_content_toggle: true`.

## 4. Painel (Next.js)

```bash
cp .env.example .env.local   # preencha
npm install
npm run build
pm2 start npm --name painel-tiktok -- start   # porta 3010
```

No nginx, faça o proxy de `agenda.dominiodocliente.com.br` para `127.0.0.1:3010` e gere o certificado com o certbot.

Variáveis:
- `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `GEMINI_API_KEY` / `GEMINI_MODEL` (padrão `gemini-3.5-flash-lite`, que tem plano grátis no Google AI Studio)
- `NEXT_PUBLIC_NOME_LOJA`: nome que aparece no painel

---

## Estrutura

```
supabase/schema.sql               tabela agendamentos + RLS + bucket
n8n/workflow-tiktok-postiz.json   fila → Postiz
src/app/login                     login do cliente
src/app/page.tsx                  lista (Próximos / Já publicados)
src/app/novo                      novo vídeo + legenda IA + horário (aceita ?de=<id> para duplicar)
src/app/lote                      vários vídeos de uma vez (até 10), horários automáticos
src/app/horarios                  horários fixos de postagem da loja
src/components/SeletorHorario.tsx calendário + horários, contagem por dia, limite de 15
src/lib/horarios.ts               regras de horário (próximo livre, limite diário)
src/lib/agenda-dados.ts           leituras/gravações no Supabase e chamada da IA
src/app/api/legenda               gera título, legenda e hashtags (Gemini)
src/app/actions.ts                excluir / tentar de novo / sair
```

## Para vários clientes

O ideal é **um Supabase + um deploy do painel por cliente**, com um canal no mesmo Postiz e uma cópia do workflow por cliente (muda só o nó Configuração). Assim cada cliente fica isolado e a cobrança é simples.
