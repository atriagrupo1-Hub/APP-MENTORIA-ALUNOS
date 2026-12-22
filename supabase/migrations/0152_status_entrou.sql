-- 0152 — "Convite pendente" some sozinho quando a pessoa entra (qualquer forma de entrada:
-- link de convite, e-mail ou nova senha). E o painel do dono fica sabendo na hora (Realtime).
create or replace function public.colaboradores_lista()
 returns jsonb language sql stable security definer set search_path to 'public' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', p.id, 'nome', p.nome, 'email', coalesce(u.email, p.email, ''),
    'papel', p.papel, 'acesso', p.acesso_tipo, 'areas', p.areas, 'funcao', p.funcao, 'produtos', p.produtos_vis,
    'bloqueado', p.status = 'bloqueada' or exists (select 1 from usuarios_bloqueados b where b.user_id = p.id),
    'pendente', coalesce((u.raw_app_meta_data ->> 'senha_propria')::boolean, false) is not true and u.last_sign_in_at is null,
    'ultimo', coalesce(u.last_sign_in_at, p.ultimo_acesso_em),
    'dono', p.dono_principal, 'eu', p.id = auth.uid(), 'criado', p.criada_em
  ) order by p.dono_principal desc, p.nome), '[]'::jsonb)
  from profiles p join auth.users u on u.id = p.id
  where (select eh_dono_principal()) and p.papel in ('dono', 'admin', 'suporte');
$$;
do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'atividade_log') then
    alter publication supabase_realtime add table public.atividade_log;
  end if;
end $$;
