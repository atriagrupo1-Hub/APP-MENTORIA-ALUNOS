-- Quem não tem a mentoria não vê "Bênçãos Ilimitadas" (decisão do dono, 23/12/2026): fica oculta no app.
-- Tem a mentoria quem tem qualquer acesso à jornada (produto, categoria, módulo ou aula dela, ou acervo) ou "ver tudo".
create or replace function public.tenho_mentoria()
returns boolean
language sql
stable
security definer
set search_path to 'public'
as $$
  select coalesce((select ver_tudo from profiles where id = (select auth.uid())), false) or exists (
    select 1
    from configuracoes cfg
    join produtos p on p.id = cfg.produto_jornada
    join acessos ac on ac.aluna_id = (select auth.uid())
    where ac.escopo = 'acervo'
       or (ac.escopo = 'produto' and ac.produto_id = p.id)
       or (ac.escopo = 'categoria' and ac.categoria_id = p.categoria_id)
       or (ac.escopo = 'modulo' and ac.modulo_id in (select m.id from modulos m where m.produto_id = p.id))
       or (ac.escopo = 'aula' and ac.aula_id in (select a.id from aulas a join modulos m on m.id = a.modulo_id where m.produto_id = p.id))
  ) or (select cfg.produto_jornada is null from configuracoes cfg limit 1);
$$;
revoke all on function public.tenho_mentoria() from public, anon;
grant execute on function public.tenho_mentoria() to authenticated;
