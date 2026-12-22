-- 0149 — Remover colaborador falhava quando a pessoa tinha moderado comentários ou concedido
-- acessos (FK sem ação). O registro continua; só a referência à pessoa removida fica vazia.
alter table public.comentarios drop constraint if exists comentarios_moderado_por_fkey;
alter table public.comentarios add constraint comentarios_moderado_por_fkey
  foreign key (moderado_por) references public.profiles(id) on delete set null;
alter table public.acessos drop constraint if exists acessos_concedido_por_fkey;
alter table public.acessos add constraint acessos_concedido_por_fkey
  foreign key (concedido_por) references public.profiles(id) on delete set null;
