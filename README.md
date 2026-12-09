# Agenda TikTok: painel de agendamento de vídeos de produtos

A loja entra no painel, **conecta a própria conta TikTok** (login oficial do TikTok), cadastra o produto, sobe o vídeo, gera a legenda com IA, escolhe as opções de publicação e o horário. Na hora marcada, o próprio painel publica pela **API oficial do TikTok (Content Posting API, Direct Post)**.

```
Navegador ──► Painel (Next.js) ──► Supabase (agendamentos + bucket "videos" + contas_tiktok)
                    ▲
                    │ a cada 1 min (crontab ou npm run agendador)
            /api/cron/publicar ──► baixa o vídeo do Supabase ──► TikTok (init + upload + status)
```

**Status no painel:** Na fila → Enviando → Publicando → Publicado (ou Erro, com botão "Tentar de novo").

> O fluxo antigo (n8n + Postiz) ficou obsoleto e não faz mais parte do projeto.

---

## ⚠️ Antes de vender: auditoria do TikTok

Enquanto o seu app de desenvolvedor do TikTok **não for auditado**:
- todo post sai **privado ("Só eu")**, e a conta do TikTok precisa estar privada;
- no máximo **5 contas** podem postar por dia pelo app.

Para pedir a auditoria, o TikTok exige um site público, os termos de uso, a política de privacidade e um vídeo de demonstração do fluxo (conectar a conta → escolher as opções → agendar → vídeo publicado).
Regras completas: `REGRAS-TIKTOK.md` na pasta de notas do projeto.

A tela de postagem já segue as regras do TikTok:
- mostra o apelido da conta;
- a privacidade não vem pré-marcada e só oferece as opções atuais da conta;
- comentários, dueto e costura começam desmarcados;
- tem a divulgação comercial ("Sua marca" / "Conteúdo de marca");
- mostra a frase de Confirmação de Uso de Música, a prévia do vídeo, a legenda editável e o aviso de processamento.

---

## 1. Supabase

1. Rode no SQL Editor, nesta ordem:
   - `supabase/schema.sql`: tabela, RLS e o bucket privado `videos`;
   - `supabase/002_varios_por_dia.sql`: horários fixos e o limite de 15 vídeos por dia;
   - `supabase/003_tiktok_direto.sql`: tabela `contas_tiktok` (tokens, só o servidor acessa), as colunas de publicação e os status novos.
   - `supabase/004_tiktokshop_afiliado.sql`: tabela `contas_tiktokshop` e as colunas `shop_*` (vídeo de afiliado com o produto).
2. **Authentication → Providers → Email:** desligue "Allow new users to sign up".
3. **Authentication → Users → Add user:** crie o login do cliente.
4. **Project Settings → API:** copie a `service_role` para `SUPABASE_SERVICE_ROLE_KEY` (só no servidor!).
5. O plano Free aceita até 50 MB por arquivo (`MAX_MB` em `src/lib/agenda-dados.ts`).

## 2. App no TikTok for Developers

1. Em developers.tiktok.com, crie um app (tipo Web).
2. Adicione os produtos **Login Kit** e **Content Posting API**, e ligue o **Direct Post**.
3. Escopos: `user.info.basic` e `video.publish`.
4. **Redirect URI** (Login Kit): `https://SEU-DOMINIO/api/tiktok/callback`. Precisa ser https, igual ao `TIKTOK_REDIRECT_URI` e sem `?`.
   - Para testar no PC, dá para usar o endereço do túnel do VS Code (`https://xxxx-3010.brs.devtunnels.ms/api/tiktok/callback`).
5. Copie a Client key e o Client secret para o `.env.local`.

Não é preciso verificar domínio: o painel envia o arquivo direto (FILE_UPLOAD), sem o TikTok baixar de uma URL.

## 2b. TikTok Shop: vídeo de afiliado com o link do produto (opcional)

Para o vídeo sair com a âncora laranja do produto ("Loja ·"), postado sozinho:

1. Em partner.tiktokshop.com, crie um app em **Conteúdo com produtos à venda**, tipo Personalizado, mercado BR.
2. Escopos: `creator.video.write`, `creator.showcase.read` e `creator.showcase.write`.
3. Redirect URL: `https://SEU-DOMINIO/api/tiktokshop/callback`.
4. Preencha `TIKTOKSHOP_APP_KEY` e `TIKTOKSHOP_APP_SECRET`. Com eles preenchidos, a tela **Conta TikTok** mostra "Conectar TikTok Shop".
5. Em **Novo vídeo → 🛍 Com produto do TikTok Shop**, escolha o produto da vitrine (ou cole o link do produto). O robô envia o vídeo, espera a pré-análise do TikTok Shop e publica.

A conta conectada precisa ser afiliada do TikTok Shop. Detalhes da API: `API-TIKTOKSHOP.md`, na pasta de notas.

## 3. Painel (Next.js)

Use Node 22 ou mais novo na VPS (o Supabase vai deixar de aceitar o Node 20).

```bash
cp .env.example .env.local   # preencha (APP_URL e TIKTOK_REDIRECT_URI com o domínio real)
npm ci
npm run build
pm2 start deploy/ecosystem.config.cjs && pm2 save   # porta 3010
```

Modelos prontos: `deploy/nginx.conf.exemplo` (proxy + cabeçalhos certos), `deploy/crontab.exemplo` (robô) e `deploy/ecosystem.config.cjs` (pm2).

Variáveis (veja `.env.example`):
- `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` (secreta)
- `GEMINI_API_KEY` / `GEMINI_MODEL`
- `TIKTOK_CLIENT_KEY` / `TIKTOK_CLIENT_SECRET` / `TIKTOK_REDIRECT_URI`
- `CRON_SECRET`: senha do robô de publicação
- `APP_URL` (opcional): endereço público, usado nos redirecionamentos
- `NEXT_PUBLIC_NOME_LOJA`

nginx: faça o proxy de `agenda.dominiodocliente.com.br` para `127.0.0.1:3010` com `proxy_set_header Host $host;` e `proxy_set_header X-Forwarded-Proto $scheme;`, e gere o certificado com o certbot.

## 4. Robô de publicação (obrigatório)

Algo precisa chamar `/api/cron/publicar` **a cada minuto**:

- **VPS (produção):** `crontab -e` e adicione:
  ```
  * * * * * curl -s -X POST -H "Authorization: Bearer SEU_CRON_SECRET" http://127.0.0.1:3010/api/cron/publicar > /dev/null
  ```
- **No PC (teste):** com o painel rodando, abra outro terminal e rode `npm run agendador`.

O que o robô faz em cada rodada:
1. Confere no TikTok os vídeos "Publicando" e marca como Publicado (com o link) ou Erro.
2. Pega até 5 vídeos da fila cuja hora chegou e, para cada um:
   - renova o token se precisar;
   - confere se a privacidade escolhida ainda vale;
   - baixa o vídeo do Supabase e envia ao TikTok.
3. Erros temporários (limite, instabilidade) voltam para a fila, com até 3 tentativas.
4. Envios que travaram viram Erro, sem reenvio automático, para não postar em dobro.

---

## Estrutura

```
supabase/schema.sql, 002, 003       banco (rode na ordem)
src/app/login                       login do cliente
src/app/page.tsx                    lista (Próximos / Já publicados)
src/app/novo                        novo vídeo + legenda IA + opções TikTok + horário (?de=<id> duplica)
src/app/lote                        vários vídeos de uma vez (até 10)
src/app/horarios                    horários fixos da loja
src/app/conta                       conectar / trocar / desconectar a conta TikTok
src/app/api/tiktok/*                conectar (OAuth), callback, desconectar, criador (dados da conta)
src/app/api/cron/publicar           robô de publicação
src/app/api/legenda                 legenda + hashtags (Gemini)
src/components/PublicacaoTikTok.tsx opções de publicação exigidas pelo TikTok
src/lib/tiktok.ts                   cliente da API do TikTok (só servidor)
src/lib/tiktok-contas.ts            tokens no banco + renovação automática
src/lib/tiktokshop.ts               API do TikTok Shop (assinatura, vitrine, vídeo com produto)
src/lib/tiktokshop-contas.ts        tokens do TikTok Shop + renovação
src/app/api/tiktokshop/*            conectar, callback, conta, desconectar, vitrine
src/components/ProdutoTikTokShop.tsx escolha do produto da vitrine
src/lib/supabase/admin.ts           cliente service_role (só servidor)
scripts/agendador.mjs               chama o robô a cada minuto (teste local)
```

## Para vários clientes

Hoje é **um Supabase + um deploy do painel por cliente**. Todos usam o **mesmo app do TikTok**: cada loja conecta a própria conta. Depois da auditoria, o mesmo app atende todas as lojas.
