-- 0155 — A equipe curte também comentário ainda não aprovado. O aviso ao aluno só sai
-- quando o comentário estiver publicado (avisos_pendentes já confere isso).
create or replace function public.alternar_curtida_comentario(p_comentario uuid)
returns boolean language plpgsql security definer set search_path to 'public' as $$
declare v_aula uuid; v_existe boolean; v_eq boolean := (select eh_equipe());
begin
  select aula_id into v_aula from comentarios where id = p_comentario and (status = 'publicado' or v_eq);
  if v_aula is null or not (v_eq or pode_ver_aula(v_aula)) then return false; end if;
  select exists (select 1 from curtidas_comentario where aluna_id = auth.uid() and comentario_id = p_comentario)
    into v_existe;
  if v_existe then
    delete from curtidas_comentario where aluna_id = auth.uid() and comentario_id = p_comentario;
    return false;
  end if;
  insert into curtidas_comentario (aluna_id, comentario_id) values (auth.uid(), p_comentario);
  return true;
end;
$$;
