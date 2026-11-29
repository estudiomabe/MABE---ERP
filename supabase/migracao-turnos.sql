-- Turnos da oficina por pedido (Produção › aba Turnos).
--   turnos  lista de turnos trabalhados neste pedido:
--           [{ "id", "data" (AAAA-MM-DD), "turno" ("manha" ou "tarde"),
--              "pessoa" (id na equipe de Configurações), "nome",
--              "tipoId" (mão de obra), "horas", "valor" (R$ do turno),
--              "valorHora", "por" (quem lançou), "em" (data e hora ISO) }]
--   As horas e o valor ficam como eram no dia do lançamento: o valor fixo do
--   turno da pessoa (Configurações › Equipe e turnos) ou, sem ele, horas ×
--   valor da hora da mão de obra.
--   Só o quadro de Turnos grava esta coluna; o Salvar Pedido não mexe nela.
--
-- Rode uma vez no SQL Editor do Supabase. É seguro rodar de novo: não faz nada
-- se a coluna já existir, e não toca em nenhum pedido que já está lá.

alter table public.vendas
  add column if not exists turnos jsonb default '[]'::jsonb;
