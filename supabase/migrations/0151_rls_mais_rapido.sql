-- 0151 — Painel lento: as regras (RLS) chamavam funções de acesso LINHA POR LINHA
-- (ex.: sessoes_painel levava 5,4 s). Envolver em (select ...) faz o banco calcular
-- uma vez por consulta. Mesmo resultado, só mais rápido. Só mexe em chamadas sem
-- referência à linha (sem argumento ou com texto fixo).
do $$
declare r record; q text; c text; nq text; nc text;
  padrao constant text := '(?<!SELECT )\m(eh_dono_principal|eh_dono|eh_equipe|eh_admin_central|eh_admin|esta_bloqueado|usuario_bloqueado|painel_edita_area|painel_ve_area|aba_liberada|pode_grupo|pode|equipe_aal_ok|tem_acesso_painel)\(((''[^'']*''(::text)?)(, *''[^'']*''(::text)?)*)?\)';
begin
  for r in select n.nspname, c2.relname, p.polname, p.polqual, p.polwithcheck, p.polrelid
             from pg_policy p join pg_class c2 on c2.oid = p.polrelid join pg_namespace n on n.oid = c2.relnamespace
            where n.nspname = 'public' loop
    q := pg_get_expr(r.polqual, r.polrelid); c := pg_get_expr(r.polwithcheck, r.polrelid);
    nq := case when q is null then null else regexp_replace(q, padrao, '(SELECT \&)', 'g') end;
    nc := case when c is null then null else regexp_replace(c, padrao, '(SELECT \&)', 'g') end;
    if nq is distinct from q then execute format('alter policy %I on %I.%I using (%s)', r.polname, r.nspname, r.relname, nq); end if;
    if nc is distinct from c then execute format('alter policy %I on %I.%I with check (%s)', r.polname, r.nspname, r.relname, nc); end if;
  end loop;
end $$;
