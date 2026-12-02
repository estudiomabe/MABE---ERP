-- Notas fiscais (seção entre Financeiro e Centro de Custos), 02/12/2026.
-- Rode no SQL Editor do Supabase e recarregue o ERP. Pode rodar mais de uma vez: não duplica nada.
--
-- Uma linha por nota emitida. Etapa 1: as notas emitidas fora do ERP (no Emissor Nacional ou na SEFAZ-RJ) são
-- registradas aqui à mão, ligadas ao pedido; quando o ERP passar a emitir, a nota emitida entra nesta mesma tabela.
--   tipo      'servico' (NFS-e) ou 'produto' (NF-e)
--   numero    número da nota; serie só na NF-e
--   data      data de emissão
--   venda_id  o pedido (vendas.id), quando houver; cli_id o cliente (clientes.id)
--   chave     NF-e: chave de acesso (44 números); NFS-e: chave ou código de verificação
--   status    'Emitida' ou 'Cancelada' (a cancelada não soma nos totais)
--   arquivos  [{path, nome, url}] — o PDF e o XML, guardados no Storage (orcamentos-anexos/notas/<id>/...)
--   origem    'manual' (registrada à mão) ou, no futuro, 'erp' (emitida pelo ERP)
create table if not exists public.notas_fiscais (
  id         text primary key,
  tipo       text not null default 'servico',
  numero     text,
  serie      text,
  data       date,
  venda_id   text,
  cli_id     text,
  valor      numeric default 0,
  descricao  text,
  chave      text,
  status     text default 'Emitida',
  obs        text,
  arquivos   jsonb default '[]'::jsonb,
  origem     text default 'manual',
  created_at timestamptz default now()
);
create index if not exists notas_fiscais_venda_idx on public.notas_fiscais (venda_id);
