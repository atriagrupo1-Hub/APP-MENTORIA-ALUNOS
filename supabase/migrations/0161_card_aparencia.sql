-- Aparência do card do curso feita no editor de produto (Informações Aa Estilo + Visual card/botão).
-- Só as partes mudadas em relação ao padrão; vazio = visual padrão do app.
alter table public.produtos add column if not exists card_aparencia jsonb;
alter table public.produtos drop constraint if exists produtos_card_aparencia_obj;
alter table public.produtos add constraint produtos_card_aparencia_obj check (card_aparencia is null or jsonb_typeof(card_aparencia) = 'object');
