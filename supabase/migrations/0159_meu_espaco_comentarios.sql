drop function if exists public.meus_comentarios();
-- Meu espaço (Perfil → Meus cursos): os comentários do próprio aluno, com as respostas
-- publicadas e se a equipe curtiu. Só devolve o que é de quem pergunta (auth.uid()).
create or replace function public.meu_espaco_comentarios()
returns table(id uuid, aula_id uuid, texto text, criado_em timestamptz, status text,
              curtido_equipe boolean, resposta_id uuid, resposta_texto text, resposta_em timestamptz,
              resposta_nome text, resposta_equipe boolean, resposta_foto text)
language sql stable security definer set search_path to 'public'
as $$
  select c.id, c.aula_id, c.texto, c.criado_em, c.status::text,
         exists (select 1 from curtidas_comentario k join profiles q on q.id = k.aluna_id
                 where k.comentario_id = c.id and q.papel in ('dono','admin','suporte')),
         r.id, r.texto, r.criado_em,
         case when r.id is null then null
              when p.papel in ('dono','admin','suporte') then coalesce(nullif(p.nome_comentario, ''), p.nome)
              when p.id is null and e.id is not null then coalesce(e.nome_comentario, e.nome)
              when r.nome_visivel then p.nome end,
         coalesce(p.papel in ('dono','admin','suporte'), e.id is not null),
         case when p.papel in ('dono','admin','suporte') then coalesce(p.foto_comentario, f.foto)
              when p.id is null then e.foto end
  from comentarios c
  left join comentarios r on r.resposta_a = c.id and r.status = 'publicado' and r.autora_id is distinct from c.autora_id
  left join profiles p on p.id = r.autora_id
  left join equipe_removida e on e.id = r.autora_id
  left join fotos_aluna f on f.aluna_id = r.autora_id
  where c.autora_id = (select auth.uid())
    and c.resposta_a is null
    and c.status in ('publicado', 'pendente')
  order by c.criado_em desc, r.criado_em asc
  limit 500;
$$;
revoke all on function public.meu_espaco_comentarios() from public, anon;
grant execute on function public.meu_espaco_comentarios() to authenticated;
