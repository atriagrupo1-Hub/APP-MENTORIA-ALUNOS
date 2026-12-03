-- 0148 — Histórico de acesso da equipe (modelo "Colaboradores"): quem entrou e que telas abriu.
-- As alterações já são gravadas em historico_acoes (o painel junta as duas fontes na tela).
create table if not exists public.atividade_log (
  id bigint generated always as identity primary key,
  usuario_id uuid references auth.users(id) on delete cascade,
  email text,
  tipo text not null check (tipo in ('login', 'tela')),
  tela text,
  criado_em timestamptz not null default now()
);
create index if not exists atividade_log_usuario on public.atividade_log (usuario_id, criado_em desc);
create index if not exists atividade_log_data on public.atividade_log (criado_em desc);
alter table public.atividade_log enable row level security;
revoke all on public.atividade_log from anon;
grant select, insert on public.atividade_log to authenticated;
grant all on public.atividade_log to service_role;
drop policy if exists "dono le atividade" on public.atividade_log;
create policy "dono le atividade" on public.atividade_log for select to authenticated
  using ((select public.eh_dono_principal()));
drop policy if exists "equipe grava propria tela" on public.atividade_log;
create policy "equipe grava propria tela" on public.atividade_log for insert to authenticated
  with check ((select public.eh_equipe()) and usuario_id = (select auth.uid()) and tipo = 'tela'
              and tela ~ '^[a-zA-Z]{2,30}$');
drop policy if exists bloqueio_restritivo on public.atividade_log;
create policy bloqueio_restritivo on public.atividade_log as restrictive for all to authenticated
  using (not public.esta_bloqueado()) with check (not public.esta_bloqueado());

-- Cada entrada (last_sign_in_at mudou) de alguém da equipe vira uma linha.
create or replace function public.registrar_login_equipe() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.last_sign_in_at is distinct from old.last_sign_in_at
     and exists (select 1 from public.profiles p where p.id = new.id and p.papel in ('dono', 'admin', 'suporte')) then
    insert into public.atividade_log (usuario_id, email, tipo, criado_em) values (new.id, new.email, 'login', coalesce(new.last_sign_in_at, now()));
  end if;
  return new;
end $$;
drop trigger if exists registrar_login_equipe on auth.users;
create trigger registrar_login_equipe after update of last_sign_in_at on auth.users
  for each row execute function public.registrar_login_equipe();

-- Retenção de 180 dias.
select cron.unschedule('limpar-atividade') where exists (select 1 from cron.job where jobname = 'limpar-atividade');
select cron.schedule('limpar-atividade', '17 4 * * *', $$delete from public.atividade_log where criado_em < now() - interval '180 days'$$);
