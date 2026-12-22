-- 0150 — Comentários de quem saiu da equipe continuam com nome e foto (decisão do dono, 04/12/2026).
-- Antes: remover alguém da equipe APAGAVA as respostas dela (FK em cascata).
-- Agora: o perfil removido fica guardado em `equipe_removida` e os comentários continuam;
-- aluno removido continua tendo os comentários apagados, como antes.
create table if not exists public.equipe_removida (
  id uuid primary key,
  nome text not null,
  nome_comentario text,
  foto text,
  papel text,
  removido_em timestamptz not null default now()
);
alter table public.equipe_removida enable row level security;
revoke all on public.equipe_removida from anon, authenticated;
grant all on public.equipe_removida to service_role;

alter table public.comentarios drop constraint if exists comentarios_autora_id_fkey;

create or replace function public.antes_de_remover_perfil() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if old.papel in ('dono', 'admin', 'suporte') then
    insert into equipe_removida (id, nome, nome_comentario, foto, papel)
    values (old.id, old.nome, nullif(old.nome_comentario, ''),
            coalesce(old.foto_comentario, (select f.foto from fotos_aluna f where f.aluna_id = old.id)), old.papel)
    on conflict (id) do update set nome = excluded.nome, nome_comentario = excluded.nome_comentario,
      foto = excluded.foto, papel = excluded.papel, removido_em = now();
  else
    delete from comentarios where autora_id = old.id;
  end if;
  return old;
end $$;
drop trigger if exists antes_de_remover_perfil on public.profiles;
create trigger antes_de_remover_perfil before delete on public.profiles
  for each row execute function public.antes_de_remover_perfil();

-- Leitura: quem saiu aparece com o nome e a foto que tinha.
create or replace function public.comentarios_do_conteudo(p_aula uuid)
 returns table(id uuid, aula_id uuid, texto text, posicao_segundos integer, criado_em timestamptz, autora_nome text, minha boolean, resposta_a uuid, eh_instrutor boolean, autora_foto text, autora_cor text, pendente boolean)
 language sql stable security definer set search_path to 'public' as $$
  select c.id, c.aula_id, c.texto, c.posicao_segundos, c.criado_em,
         case when c.nome_visivel then
           case when p.papel in ('dono','admin','suporte') then coalesce(nullif(p.nome_comentario, ''), p.nome)
                when p.id is null and r.id is not null then coalesce(r.nome_comentario, r.nome)
                else p.nome end
         end,
         c.autora_id = auth.uid(),
         c.resposta_a,
         coalesce(p.papel in ('dono','admin','suporte'), r.id is not null),
         case when c.nome_visivel then
           case when p.papel in ('dono','admin','suporte') then coalesce(p.foto_comentario, f.foto)
                when p.id is null then r.foto
                else f.foto end
         end,
         case when c.nome_visivel then p.cor_nome end,
         c.status <> 'publicado'
  from comentarios c
  left join profiles p        on p.id = c.autora_id
  left join equipe_removida r on r.id = c.autora_id
  left join fotos_aluna f     on f.aluna_id = c.autora_id
  left join comentarios pai   on pai.id = c.resposta_a
  where c.aula_id = p_aula
    and (c.status = 'publicado' or (c.autora_id = auth.uid() and c.status = 'pendente'))
    and (c.resposta_a is null or pai.status = 'publicado')
    and (pode_ver_aula(p_aula) or eh_equipe())
  order by coalesce(pai.criado_em, c.criado_em) desc, c.resposta_a nulls first, c.criado_em asc;
$$;

create or replace function public.comentarios_da_aula(p_aula uuid)
 returns table(id uuid, aula_id uuid, texto text, posicao_segundos integer, criado_em timestamptz, autora_nome text, minha boolean, resposta_a uuid, eh_instrutor boolean)
 language sql stable security definer set search_path to 'public' as $$
  select c.id, c.aula_id, c.texto, c.posicao_segundos, c.criado_em,
         case when c.nome_visivel then coalesce(p.nome, r.nome) end,
         c.autora_id = auth.uid(), c.resposta_a,
         coalesce(p.papel in ('dono','admin','suporte'), r.id is not null)
  from comentarios c
  left join profiles p        on p.id = c.autora_id
  left join equipe_removida r on r.id = c.autora_id
  left join comentarios pai   on pai.id = c.resposta_a
  where c.aula_id = p_aula and c.status = 'publicado'
    and (c.resposta_a is null or pai.status = 'publicado')
    and (pode_ver_aula(p_aula) or eh_equipe())
  order by coalesce(pai.criado_em, c.criado_em) desc, c.resposta_a nulls first, c.criado_em asc;
$$;

create or replace function public.comentarios_para_moderacao(p_aula uuid default null)
 returns table(id uuid, aula_id uuid, modulo_numero smallint, aula_numero smallint, autora_id uuid, autora_nome text, texto text, posicao_segundos integer, status status_comentario, criado_em timestamptz, resposta_a uuid, eh_instrutor boolean)
 language sql stable security definer set search_path to 'public' as $$
  select c.id, c.aula_id, m.numero, a.numero, c.autora_id,
         coalesce(p.nome, r.nome || ' (saiu da equipe)'), c.texto, c.posicao_segundos, c.status, c.criado_em,
         c.resposta_a, coalesce(p.papel in ('dono','admin','suporte'), r.id is not null)
  from comentarios c
  join aulas a    on a.id = c.aula_id
  join modulos m  on m.id = a.modulo_id
  left join profiles p        on p.id = c.autora_id
  left join equipe_removida r on r.id = c.autora_id
  where eh_equipe() and (p.id is not null or r.id is not null)
    and (p_aula is null or c.aula_id = p_aula)
  order by c.criado_em desc;
$$;

-- Moderar e responder: a resposta de quem saiu continua contando como resposta da equipe.
create or replace function public.moderar_comentario(p_comentario uuid, p_status status_comentario)
 returns void language plpgsql security definer set search_path to 'public' as $$
begin
  if not exists (select 1 from comentarios where id = p_comentario) then raise exception 'comentario_nao_encontrado'; end if;
  if not pode(case when (select status from comentarios where id = p_comentario) = 'removido' then 'com_restaurar' when p_status = 'publicado' then 'com_aprovar' else 'com_ocultar' end) then raise exception 'Acesso bloqueado.'; end if;
  update comentarios set status = p_status, moderado_por = auth.uid(), moderado_em = now() where id = p_comentario;
  if not found then raise exception 'comentario_nao_encontrado'; end if;
  if p_status = 'publicado' then
    update comentarios c set status = 'publicado'
     where c.resposta_a = p_comentario and c.status = 'pendente'
       and (exists (select 1 from profiles p where p.id = c.autora_id and p.papel in ('dono', 'admin', 'suporte'))
            or exists (select 1 from equipe_removida r where r.id = c.autora_id));
  end if;
end $$;

create or replace function public.responder_comentario(p_comentario uuid, p_texto text, p_publicar boolean default true)
 returns uuid language plpgsql security definer set search_path to 'public' as $$
declare
  v_pai comentarios%rowtype; v_id uuid; v_texto text := btrim(coalesce(p_texto, '')); v_status status_comentario;
begin
  if not pode('com_responder') then raise exception 'Acesso bloqueado.'; end if;
  if length(v_texto) not between 1 and 600 then raise exception 'texto_invalido'; end if;
  select * into v_pai from comentarios where id = p_comentario and resposta_a is null;
  if not found then raise exception 'comentario_nao_encontrado'; end if;
  if p_publicar and v_pai.status = 'pendente' and pode('com_aprovar') then
    update comentarios set status = 'publicado', moderado_por = auth.uid(), moderado_em = now() where id = p_comentario;
    v_pai.status := 'publicado';
  end if;
  v_status := case when v_pai.status = 'publicado' then 'publicado' else 'pendente' end;
  -- Edita a resposta que a equipe ATUAL já deu; a de quem saiu fica como está (com o nome dela).
  select c.id into v_id from comentarios c join profiles p on p.id = c.autora_id
   where c.resposta_a = p_comentario and p.papel in ('dono', 'admin', 'suporte') and c.status <> 'removido'
   order by c.criado_em limit 1;
  if v_id is null then
    insert into comentarios (aula_id, autora_id, texto, posicao_segundos, status, resposta_a, nome_visivel)
    values (v_pai.aula_id, auth.uid(), v_texto, v_pai.posicao_segundos, v_status, p_comentario, true)
    returning id into v_id;
    if v_status = 'pendente' then update comentarios set status = 'pendente' where id = v_id; end if;
  else
    update comentarios set texto = v_texto, status = case when status = 'oculto' then status else v_status end where id = v_id;
  end if;
  return v_id;
end $$;
