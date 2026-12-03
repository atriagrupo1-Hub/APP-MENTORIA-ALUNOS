-- 0147 — Quem é da equipe edita o próprio perfil (nome; celular, e-mail de contato,
-- foto e perfil dos comentários já aceitavam a própria pessoa). O acesso continua só com o dono.
create or replace function salvar_meu_nome(p_nome text)
returns void language plpgsql security definer set search_path = public as $$
declare v text := btrim(coalesce(p_nome, ''));
begin
  if auth.uid() is null or esta_bloqueado() then raise exception 'sem_permissao'; end if;
  if not exists (select 1 from profiles where id = auth.uid() and papel in ('dono', 'admin', 'suporte') and status = 'ativa') then raise exception 'sem_permissao'; end if;
  if length(v) not between 2 and 80 then raise exception 'nome_invalido'; end if;
  update profiles set nome = v where id = auth.uid();
end $$;
revoke all on function salvar_meu_nome(text) from public, anon;
grant execute on function salvar_meu_nome(text) to authenticated;

-- Os dados do próprio perfil para a janela "Meu perfil".
create or replace function meu_perfil_equipe()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id', p.id, 'nome', p.nome, 'email', coalesce(u.email, p.email, ''), 'papel', p.papel, 'acesso', p.acesso_tipo,
    'areas', coalesce(p.areas, '{}'::jsonb), 'funcao', p.funcao, 'produtos', p.produtos_vis, 'dono', p.dono_principal)
  from profiles p join auth.users u on u.id = p.id
  where p.id = auth.uid() and p.papel in ('dono', 'admin', 'suporte') and not esta_bloqueado();
$$;
revoke all on function meu_perfil_equipe() from public, anon;
grant execute on function meu_perfil_equipe() to authenticated;
