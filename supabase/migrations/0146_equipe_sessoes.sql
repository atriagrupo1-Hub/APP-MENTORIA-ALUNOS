-- 0146 — Equipe: ver e encerrar as sessões abertas de quem é da equipe (só o dono principal).
create or replace function equipe_sessoes_abertas()
returns jsonb language sql stable security definer set search_path = public, auth as $$
  select coalesce(jsonb_object_agg(s.user_id, s.n), '{}'::jsonb)
    from (select se.user_id, count(*) n from auth.sessions se
           join public.profiles p on p.id = se.user_id and p.papel in ('dono', 'admin', 'suporte')
          where (se.not_after is null or se.not_after > now()) group by se.user_id) s
   where exists (select 1 from public.profiles d where d.id = auth.uid() and d.papel = 'dono' and d.dono_principal and d.status = 'ativa')
     and not public.esta_bloqueado();
$$;
revoke all on function equipe_sessoes_abertas() from public, anon;
grant execute on function equipe_sessoes_abertas() to authenticated;

create or replace function encerrar_sessoes_de(p_id uuid)
returns integer language plpgsql security definer set search_path = public, auth as $$
declare n integer;
begin
  if not exists (select 1 from public.profiles d where d.id = auth.uid() and d.papel = 'dono' and d.dono_principal and d.status = 'ativa') or public.esta_bloqueado() then
    raise exception 'Só o dono principal pode encerrar sessões.';
  end if;
  if p_id = auth.uid() then raise exception 'Use "Sair" para encerrar a sua própria sessão.'; end if;
  if not exists (select 1 from public.profiles where id = p_id and papel in ('dono', 'admin', 'suporte')) then raise exception 'Pessoa não encontrada na equipe.'; end if;
  delete from auth.sessions where user_id = p_id;
  get diagnostics n = row_count;
  insert into public.historico_central (ator_id, ator_nome, tipo, painel_slug, alvo_id, alvo_nome, detalhe)
  select auth.uid(), (select nome from public.profiles where id = auth.uid()), 'sessoes_encerradas', 'aion-adm', p_id, (select nome from public.profiles where id = p_id), n || ' sessão(ões)';
  return n;
end $$;
revoke all on function encerrar_sessoes_de(uuid) from public, anon;
grant execute on function encerrar_sessoes_de(uuid) to authenticated;
