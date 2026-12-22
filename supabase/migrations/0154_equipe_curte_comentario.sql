-- 0154 — A equipe pode curtir qualquer comentário publicado (pode_ver_aula não vale para a equipe).
create or replace function public.alternar_curtida_comentario(p_comentario uuid)
returns boolean language plpgsql security definer set search_path to 'public' as $$
declare v_aula uuid; v_existe boolean;
begin
  select aula_id into v_aula from comentarios where id = p_comentario and status = 'publicado';
  if v_aula is null or not ((select eh_equipe()) or pode_ver_aula(v_aula)) then return false; end if;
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
