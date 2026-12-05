-- 0153 — Equipe curte comentários pelo painel; aluno recebe aviso no celular
-- quando a equipe responde ou curte o comentário dele (decisão do dono, 05/12/2026).

-- 1) Tipos novos de aviso.
alter table avisos_enviados drop constraint if exists avisos_enviados_tipo_check;
alter table avisos_enviados add constraint avisos_enviados_tipo_check
  check (tipo = any (array['aula', 'presente', 'resposta', 'curtida']));

-- 2) Painel: curtidas de cada comentário e se eu curti.
create or replace function public.curtidas_comentarios_painel()
returns table (comentario_id uuid, total integer, eu boolean)
language sql stable security definer set search_path to 'public' as $$
  select cc.comentario_id, count(*)::int, bool_or(cc.aluna_id = auth.uid())
    from curtidas_comentario cc
   where (select eh_equipe())
   group by cc.comentario_id;
$$;
revoke all on function public.curtidas_comentarios_painel() from public, anon;
grant execute on function public.curtidas_comentarios_painel() to authenticated;

-- 3) O que avisar. Mesmo formato de antes; para resposta/curtida:
--    titulo = título da aula, modulo_id = id da aula, modulo_titulo = nome de quem
--    respondeu/curtiu + texto da resposta (separados por uma quebra de linha).
create or replace function public.avisos_pendentes()
returns table (aluna_id uuid, tipo text, ref_id uuid, titulo text, modulo_id uuid, modulo_titulo text)
language sql stable security definer set search_path to 'public' as $$
  with al as (
    select distinct pi.aluna_id as id from push_inscricoes pi
      join profiles pf on pf.id = pi.aluna_id
     where pf.status = 'ativa' and (pf.acesso_ate is null or pf.acesso_ate > now())
  )
  select al.id, l.tipo, l.ref_id, coalesce(a.titulo, pr.titulo), m.id, m.titulo
    from al
    cross join lateral liberados_da_aluna(al.id) l
    left join aulas a on l.tipo = 'aula' and a.id = l.ref_id
    left join modulos m on m.id = a.modulo_id
    left join presentes pr on l.tipo = 'presente' and pr.id = l.ref_id
   where not exists (select 1 from avisos_enviados e where e.aluna_id = al.id and e.tipo = l.tipo and e.ref_id = l.ref_id)
  union all
  select c.autora_id, 'resposta', r.id, a.titulo, a.id,
         coalesce(nullif(eq.nome_comentario, ''), eq.nome, 'Equipe') || chr(10) || left(r.texto, 140)
    from comentarios r
    join comentarios c on c.id = r.resposta_a and c.status = 'publicado'
    join al on al.id = c.autora_id
    join profiles eq on eq.id = r.autora_id and eq.papel <> 'aluna'
    join aulas a on a.id = c.aula_id
   where r.status = 'publicado'
     and not exists (select 1 from avisos_enviados e where e.aluna_id = c.autora_id and e.tipo = 'resposta' and e.ref_id = r.id)
  union all
  select distinct on (c.id) c.autora_id, 'curtida', c.id, a.titulo, a.id,
         coalesce(nullif(eq.nome_comentario, ''), eq.nome, 'Equipe') || chr(10) || left(c.texto, 140)
    from curtidas_comentario cc
    join comentarios c on c.id = cc.comentario_id and c.status = 'publicado'
    join al on al.id = c.autora_id
    join profiles eq on eq.id = cc.aluna_id and eq.papel <> 'aluna'
    join aulas a on a.id = c.aula_id
   where not exists (select 1 from avisos_enviados e where e.aluna_id = c.autora_id and e.tipo = 'curtida' and e.ref_id = c.id);
$$;

-- 4) O que já existe não vira aviso agora (só o que acontecer daqui para frente).
insert into avisos_enviados (aluna_id, tipo, ref_id)
select c.autora_id, 'resposta', r.id
  from comentarios r join comentarios c on c.id = r.resposta_a
  join profiles pa on pa.id = c.autora_id and pa.papel = 'aluna'
 where r.resposta_a is not null
on conflict do nothing;
insert into avisos_enviados (aluna_id, tipo, ref_id)
select c.autora_id, 'curtida', c.id
  from comentarios c join profiles pa on pa.id = c.autora_id and pa.papel = 'aluna'
 where c.status = 'publicado'
on conflict do nothing;

-- 5) Pedido do dono: curtir todos os comentários de alunos já aprovados (como o dono principal).
insert into curtidas_comentario (aluna_id, comentario_id)
select d.id, c.id
  from comentarios c
  join profiles pa on pa.id = c.autora_id and pa.papel = 'aluna'
  cross join (select id from profiles where dono_principal limit 1) d
 where c.status = 'publicado'
on conflict do nothing;
