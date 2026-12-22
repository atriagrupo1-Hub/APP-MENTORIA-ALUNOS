-- Uma versão só do app (decisão do dono, 22/12/2026): todos veem a versão mentoria.
-- A versão geral (0103) fica guardada em configuracoes.versao_geral, sem uso; nada foi apagado.
create or replace function public.minha_versao()
returns text language sql stable security definer set search_path = public as $$
  select 'mentoria'::text;
$$;
revoke all on function public.minha_versao() from public, anon;
grant execute on function public.minha_versao() to authenticated;
