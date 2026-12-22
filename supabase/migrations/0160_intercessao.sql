-- 0160 Intercessão Sagrada dentro do app (decisão do dono, 22/12/2026).
-- Veio do app separado (branch intersecao-sagrada do APP-OFICIAL). Aqui o aluno entra com o
-- login do app; quem tem o produto da Intercessão liberado (acessos, escopo produto) usa a tela.
-- Os pedidos só o próprio aluno lê; a equipe vê todos. Criar pedido passa pela Edge Function
-- `intercessao` (gera a oração com a IA); encerrar e listar são funções do banco.

alter table configuracoes add column if not exists produto_intercessao uuid references produtos(id) on delete set null;
alter table configuracoes add column if not exists intercessao_whatsapp text;

create table if not exists intercessao_pedidos (
  id uuid primary key default gen_random_uuid(),
  aluna_id uuid not null references auth.users(id) on delete cascade,
  desejo text not null check (char_length(desejo) between 1 and 500),
  titulo text, versiculo text, oracao text,
  instrucoes jsonb not null default '[]'::jsonb,
  guias jsonb not null default '[]'::jsonb,
  agenda jsonb not null default '[]'::jsonb,
  duracao_dias int not null check (duracao_dias in (0, 30, 90)),
  status text not null default 'Em Oração' check (status in ('Em Oração', 'Respondido', 'Cancelado')),
  inicio timestamptz not null default now(),
  encerrado_em timestamptz,
  motivo text,
  criado_em timestamptz not null default now()
);
create index if not exists intercessao_pedidos_aluna_idx on intercessao_pedidos (aluna_id, criado_em desc);
create unique index if not exists intercessao_um_ativo on intercessao_pedidos (aluna_id) where status = 'Em Oração';

alter table intercessao_pedidos enable row level security;
revoke all on intercessao_pedidos from anon;
grant select on intercessao_pedidos to authenticated;
drop policy if exists intercessao_ler on intercessao_pedidos;
create policy intercessao_ler on intercessao_pedidos for select to authenticated
  using (aluna_id = (select auth.uid()) or (select eh_equipe()));

-- Tem a Intercessão? O banco decide (produto liberado, conta ativa) — igual aos outros produtos.
create or replace function public.tenho_intercessao()
returns boolean language sql stable security definer set search_path to 'public'
as $$
  select coalesce((select pode_ver_produto(c.produto_intercessao) from configuracoes c where c.produto_intercessao is not null limit 1), false);
$$;
revoke all on function public.tenho_intercessao() from public, anon;
grant execute on function public.tenho_intercessao() to authenticated;

-- Pedidos do próprio aluno; fecha sozinho o que passou do prazo.
create or replace function public.intercessao_meus_pedidos()
returns setof intercessao_pedidos language plpgsql security definer set search_path to 'public'
as $$
begin
  if not tenho_intercessao() then return; end if;
  update intercessao_pedidos
     set status = 'Respondido', encerrado_em = inicio + make_interval(days => duracao_dias), motivo = 'Prazo esgotado'
   where aluna_id = (select auth.uid()) and status = 'Em Oração' and duracao_dias > 0
     and inicio + make_interval(days => duracao_dias) <= now();
  return query select * from intercessao_pedidos where aluna_id = (select auth.uid()) order by criado_em desc limit 200;
end $$;
revoke all on function public.intercessao_meus_pedidos() from public, anon;
grant execute on function public.intercessao_meus_pedidos() to authenticated;

-- Só o próprio aluno encerra o pedido dele.
create or replace function public.intercessao_encerrar(p_id uuid, p_motivo text)
returns boolean language sql security definer set search_path to 'public'
as $$
  with u as (
    update intercessao_pedidos
       set status = 'Respondido', encerrado_em = now(),
           motivo = case when p_motivo = 'bloqueio' then 'Encerrado por bloqueio' else 'Recebeu a graça' end
     where id = p_id and aluna_id = (select auth.uid()) and status = 'Em Oração'
     returning 1)
  select exists (select 1 from u);
$$;
revoke all on function public.intercessao_encerrar(uuid, text) from public, anon;
grant execute on function public.intercessao_encerrar(uuid, text) to authenticated;

-- O produto da Intercessão, na categoria "A NOVA INTERCESSÃO SAGRADA" (aba Presentes).
do $$
declare v uuid;
begin
  select produto_intercessao into v from configuracoes limit 1;
  if v is null then
    insert into produtos (categoria_id, categoria_aba_id, titulo, descricao, capa_path, ordem, publicado, rascunho, card_botao)
    select 'd7c620de-b805-4211-9f71-97ea966eed72', '53319b95-2bd4-47ca-8fb4-d66b6492fc49', 'Intercessão Sagrada',
           'Faça seu pedido de oração e escolha os missionários que vão orar por você.',
           (select capa_path from categorias_aba where id = '53319b95-2bd4-47ca-8fb4-d66b6492fc49'),
           1, true, false, 'Abrir a Intercessão'
    returning id into v;
    update configuracoes set produto_intercessao = v;
  end if;
end $$;
