-- 003 — Postagem direta pelo painel: cada loja conecta a PRÓPRIA conta TikTok
-- (substitui o Postiz/n8n). Rode no SQL Editor DEPOIS do 002. Pode rodar mais de uma vez.

-- 1) Contas TikTok conectadas. Guarda os tokens de acesso:
--    SEM nenhuma regra de acesso (policy) => só o servidor (service_role) lê e grava.
--    Os tokens nunca chegam ao navegador.
create table if not exists public.contas_tiktok (
  user_id            uuid primary key references auth.users(id) on delete cascade,
  open_id            text not null,
  nome               text,
  avatar_url         text,
  access_token       text not null,
  refresh_token      text not null,
  access_expira_em   timestamptz not null,
  refresh_expira_em  timestamptz not null,
  escopos            text,
  conectado_em       timestamptz not null default now(),
  atualizado_em      timestamptz not null default now()
);
alter table public.contas_tiktok enable row level security;
revoke all on public.contas_tiktok from anon, authenticated;

-- 2) Opções de publicação escolhidas pela loja em cada vídeo (exigência do TikTok:
--    privacidade, interações e divulgação comercial são escolhidas à mão, sem padrão).
alter table public.agendamentos
  add column if not exists privacidade text,
  add column if not exists permitir_comentario boolean not null default false,
  add column if not exists permitir_dueto boolean not null default false,
  add column if not exists permitir_costura boolean not null default false,
  add column if not exists divulgacao_sua_marca boolean not null default false,
  add column if not exists divulgacao_conteudo_marca boolean not null default false,
  add column if not exists tiktok_conta text,
  add column if not exists publish_id text,
  add column if not exists tiktok_post_id text,
  add column if not exists tentativas int not null default 0,
  add column if not exists atualizado_em timestamptz;

alter table public.agendamentos drop constraint if exists agendamentos_privacidade_check;
alter table public.agendamentos add constraint agendamentos_privacidade_check
  check (privacidade is null or privacidade in ('PUBLIC_TO_EVERYONE','MUTUAL_FOLLOW_FRIENDS','FOLLOWER_OF_CREATOR','SELF_ONLY'));

-- conteúdo de marca (parceria paga) não pode ser "Só eu" (regra do TikTok)
alter table public.agendamentos drop constraint if exists agendamentos_marca_nao_privada;
alter table public.agendamentos add constraint agendamentos_marca_nao_privada
  check (not (divulgacao_conteudo_marca and privacidade = 'SELF_ONLY'));

-- 3) Status novos: "processando" (TikTok recebendo/analisando) e "publicado"
alter table public.agendamentos drop constraint if exists agendamentos_status_check;
alter table public.agendamentos add constraint agendamentos_status_check
  check (status in ('pendente','enviando','processando','agendado','publicado','erro'));

create index if not exists agendamentos_processando_idx on public.agendamentos (status) where status in ('enviando','processando');
