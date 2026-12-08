-- 004 — Vídeos de AFILIADO com o link do produto do TikTok Shop (âncora laranja "Loja ·").
-- Usa a API do TikTok Shop (Partner Center, Affiliate Creator API), separada do login do TikTok.
-- Rode no SQL Editor DEPOIS do 003. Pode rodar mais de uma vez.

-- 1) Conta TikTok Shop (criador afiliado) conectada por cada loja.
--    SEM nenhuma regra de acesso (policy) => só o servidor (service_role) lê e grava os tokens.
create table if not exists public.contas_tiktokshop (
  user_id            uuid primary key references auth.users(id) on delete cascade,
  open_id            text,
  nome               text,
  regiao             text,
  access_token       text not null,
  refresh_token      text not null,
  access_expira_em   timestamptz not null,
  refresh_expira_em  timestamptz not null,
  escopos            text,
  conectado_em       timestamptz not null default now(),
  atualizado_em      timestamptz not null default now()
);
alter table public.contas_tiktokshop enable row level security;
revoke all on public.contas_tiktokshop from anon, authenticated;

-- 2) Produto ligado ao vídeo e o andamento da postagem pelo TikTok Shop.
--    shop_produto_id preenchido = o robô posta pelo TikTok Shop (com o link do produto).
alter table public.agendamentos
  add column if not exists shop_produto_id     text,
  add column if not exists shop_ancora         text,  -- texto do link do produto (menos de 30 letras)
  add column if not exists shop_produto_imagem text,
  add column if not exists shop_arquivo_id     text,  -- id do vídeo enviado ao TikTok Shop
  add column if not exists shop_precheck_id    text,  -- id da pré-análise do vídeo
  add column if not exists shop_video_id       text;  -- id do vídeo publicado

alter table public.agendamentos drop constraint if exists agendamentos_shop_ancora_check;
alter table public.agendamentos add constraint agendamentos_shop_ancora_check
  check (shop_ancora is null or char_length(shop_ancora) between 1 and 29);
