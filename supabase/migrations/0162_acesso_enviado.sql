-- Aba Alunos (decisão do dono, 23/12/2026): coluna "Acesso" — Enviar acesso (amarelo) / Enviado.
-- Quem já era aluno fica como Enviado; quem entrar daqui em diante começa em "Enviar acesso".
alter table public.profiles
  add column if not exists acesso_enviado_em timestamptz,
  add column if not exists acesso_enviado_por uuid;

update public.profiles set acesso_enviado_em = coalesce(criada_em, now())
 where papel = 'aluna' and acesso_enviado_em is null;

-- Marca/desmarca o envio do acesso. Só quem edita a área Alunos.
create or replace function public.marcar_acesso_enviado(p_aluna uuid, p_enviado boolean)
returns timestamptz
language plpgsql
security definer
set search_path to 'public'
as $$
declare v timestamptz;
begin
  if not (select painel_edita_area('alunas')) then raise exception 'Acesso bloqueado.'; end if;
  update profiles
     set acesso_enviado_em = case when p_enviado then now() end,
         acesso_enviado_por = case when p_enviado then auth.uid() end
   where id = p_aluna and papel = 'aluna'
  returning acesso_enviado_em into v;
  if not found then raise exception 'Aluno não encontrado.'; end if;
  return v;
end $$;

revoke all on function public.marcar_acesso_enviado(uuid, boolean) from public, anon;
grant execute on function public.marcar_acesso_enviado(uuid, boolean) to authenticated;
