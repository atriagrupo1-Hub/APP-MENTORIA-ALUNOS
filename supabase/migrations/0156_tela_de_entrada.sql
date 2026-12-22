-- Tela de entrada configurável (Experiência do aluno → Menu inicial, 0156).
-- A tela de entrada aparece antes do login, então o app lê a configuração
-- sem sessão: só por esta função, que devolve apenas a coluna `entrada`
-- (logo, textos e cores). Vale para as duas versões do app.
alter table public.configuracoes add column if not exists entrada jsonb not null default '{}'::jsonb;
alter table public.configuracoes drop constraint if exists configuracoes_entrada_objeto;
alter table public.configuracoes add constraint configuracoes_entrada_objeto
  check (jsonb_typeof(entrada) = 'object' and octet_length(entrada::text) <= 20000);

create or replace function public.entrada_publica()
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce((select entrada from configuracoes limit 1), '{}'::jsonb);
$$;
revoke all on function public.entrada_publica() from public;
grant execute on function public.entrada_publica() to anon, authenticated;
