-- 002 — Vários vídeos por dia: horários fixos da loja + limite diário do TikTok
-- Rode no SQL Editor do Supabase DEPOIS do schema.sql. Pode rodar mais de uma vez sem problema.

-- 1) Horários fixos de postagem de cada loja (ex.: 12:00, 18:00, 21:00)
create table if not exists public.preferencias (
  user_id         uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  horarios_fixos  text[] not null default array['12:00','18:00','21:00'],
  updated_at      timestamptz not null default now(),
  constraint preferencias_qtd_horarios check (coalesce(array_length(horarios_fixos, 1), 0) <= 15)
);

alter table public.preferencias enable row level security;

drop policy if exists "pref_select" on public.preferencias;
drop policy if exists "pref_insert" on public.preferencias;
drop policy if exists "pref_update" on public.preferencias;

create policy "pref_select" on public.preferencias
  for select using (auth.uid() = user_id);
create policy "pref_insert" on public.preferencias
  for insert with check (auth.uid() = user_id);
create policy "pref_update" on public.preferencias
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- 2) Limite de 15 vídeos por dia por loja (o TikTok aceita cerca de 15 posts por dia por conta).
--    O painel já avisa antes; esta regra garante o limite mesmo se alguém tentar por fora.
--    Itens com status 'erro' não contam. O dia é contado no horário de Fortaleza.
create or replace function public.checar_limite_diario()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  dia date := (new.publicar_em at time zone 'America/Fortaleza')::date;
  qtd int;
begin
  select count(*) into qtd
    from public.agendamentos a
   where a.user_id = new.user_id
     and a.id <> new.id
     and a.status <> 'erro'
     and (a.publicar_em at time zone 'America/Fortaleza')::date = dia;

  if qtd >= 15 then
    raise exception 'Limite de 15 vídeos por dia atingido em %. Escolha outro dia.', to_char(dia, 'DD/MM/YYYY');
  end if;
  return new;
end;
$$;

drop trigger if exists limite_diario on public.agendamentos;
create trigger limite_diario
  before insert or update of publicar_em on public.agendamentos
  for each row execute function public.checar_limite_diario();
