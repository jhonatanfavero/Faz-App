-- V40.52.0: notas vinculadas também nas tarefas das Listas (escolha dele em 29/11, "Nos dois").
-- O mesmo formato de blocos.linked_note_ids: uma lista (jsonb) com os ids das notas. Tarefa que vira bloco leva as
-- dela; bloco que volta pra lista traz as dele. Coluna nova com padrão '[]': as linhas que já existem ficam como estão
-- (sem nota), e o app de antes (que não manda o campo) continua funcionando.
alter table public.tarefas add column if not exists linked_note_ids jsonb not null default '[]'::jsonb;
alter table public.tarefas drop constraint if exists tarefas_linked_note_ids_check;
alter table public.tarefas add constraint tarefas_linked_note_ids_check check (jsonb_typeof(linked_note_ids) = 'array');
