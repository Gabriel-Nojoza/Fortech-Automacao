-- Painel de agendamento TikTok — rode no SQL Editor do Supabase

create table if not exists public.agendamentos (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null default auth.uid() references auth.users(id) on delete cascade,
  produto_nome     text not null,
  produto_descricao text,
  preco            text,
  link_produto     text,
  video_path       text not null,          -- caminho no bucket "videos"
  titulo           text,                   -- título do TikTok (máx. 90)
  legenda          text not null,          -- legenda + hashtags
  publicar_em      timestamptz not null,
  status           text not null default 'pendente'
                   check (status in ('pendente','enviando','agendado','erro')),
  postiz_post_id   text,
  erro             text,
  created_at       timestamptz not null default now()
);

create index if not exists agendamentos_status_idx on public.agendamentos (status, publicar_em);

alter table public.agendamentos enable row level security;

-- Cada usuário só vê e mexe nos próprios agendamentos.
-- O n8n usa a service_role key, que ignora RLS.
drop policy if exists "dono_select" on public.agendamentos;
drop policy if exists "dono_insert" on public.agendamentos;
drop policy if exists "dono_update" on public.agendamentos;
drop policy if exists "dono_delete" on public.agendamentos;

create policy "dono_select" on public.agendamentos
  for select using (auth.uid() = user_id);
create policy "dono_insert" on public.agendamentos
  for insert with check (auth.uid() = user_id);
-- O cliente só pode editar/apagar o que ainda não foi enviado ao Postiz
create policy "dono_update" on public.agendamentos
  for update using (auth.uid() = user_id and status in ('pendente','erro'))
  with check (auth.uid() = user_id and status in ('pendente','erro'));
create policy "dono_delete" on public.agendamentos
  for delete using (auth.uid() = user_id and status in ('pendente','erro'));

-- Bucket privado para os vídeos
insert into storage.buckets (id, name, public)
values ('videos', 'videos', false)
on conflict (id) do nothing;

-- Cada usuário grava/lê só na própria pasta: videos/<user_id>/arquivo.mp4
drop policy if exists "videos_insert" on storage.objects;
drop policy if exists "videos_select" on storage.objects;
drop policy if exists "videos_delete" on storage.objects;

create policy "videos_insert" on storage.objects
  for insert with check (bucket_id = 'videos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "videos_select" on storage.objects
  for select using (bucket_id = 'videos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "videos_delete" on storage.objects
  for delete using (bucket_id = 'videos' and (storage.foldername(name))[1] = auth.uid()::text);
