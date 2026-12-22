-- Menu central do Início (Experiência do aluno → Menu central, 0158): atalhos entre o versículo e
-- "Sua mentoria". { exibir, max, tamanho, itens: [{ id: "tudo"|"cat:<uuid>"|"link:<url>", rotulo, icone, visivel }], cores }.
alter table public.configuracoes add column if not exists menu_central jsonb;
alter table public.configuracoes drop constraint if exists configuracoes_menu_central_objeto;
alter table public.configuracoes add constraint configuracoes_menu_central_objeto
  check (menu_central is null or (jsonb_typeof(menu_central) = 'object' and octet_length(menu_central::text) <= 20000));
