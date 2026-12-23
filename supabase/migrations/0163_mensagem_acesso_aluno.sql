-- Mensagem de acesso do aluno (decisão do dono, 23/12/2026): um modelo só, para todos os alunos,
-- editável por quem edita a área Alunos (a Suporte), em "Copiar acesso" → "Editar modelo".
alter table public.configuracoes add column if not exists mensagem_acesso_aluno text;

create or replace function public.salvar_mensagem_acesso_aluno(p_texto text)
returns void
language plpgsql
security definer
set search_path to 'public'
as $$
begin
  if not (select painel_edita_area('alunas')) then raise exception 'Acesso bloqueado.'; end if;
  if length(coalesce(p_texto, '')) > 4000 then raise exception 'Mensagem muito longa.'; end if;
  update configuracoes set mensagem_acesso_aluno = nullif(btrim(p_texto), '');
end $$;

revoke all on function public.salvar_mensagem_acesso_aluno(text) from public, anon;
grant execute on function public.salvar_mensagem_acesso_aluno(text) to authenticated;
