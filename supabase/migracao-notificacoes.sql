-- Notificações no celular (lembrete "Verificar estoque" com o ERP fechado), 29/11/2026.
-- Rode no SQL Editor do Supabase DEPOIS de publicar a função lembrete-estoque (Edge Functions).
-- Pode rodar mais de uma vez: não duplica nada.

-- 1) Os aparelhos que tocaram em "Ativar notificações" (o endereço que o serviço de notificações do celular deu).
--    endpoint: o endereço do aparelho; p256dh e auth: as chaves dele para cifrar a mensagem; usuario: quem ativou.
create table if not exists public.push_inscricoes (
  endpoint   text primary key,
  p256dh     text not null,
  auth       text not null,
  usuario    text,
  aparelho   text,
  criado_em  timestamptz default now()
);

-- 2) As extensões da agenda (pg_cron) e da chamada pela internet (pg_net).
create extension if not exists pg_cron;
create extension if not exists pg_net;

-- 3) Todo dia às 20h UTC (17h de Brasília) a agenda chama a função. Ela mesma confere se é dia de lembrete
--    (dia 30; em fevereiro, o último dia) e se o estoque do mês ainda não foi marcado como verificado.
select cron.unschedule('lembrete-estoque-17h') where exists (select 1 from cron.job where jobname = 'lembrete-estoque-17h');
select cron.schedule(
  'lembrete-estoque-17h',
  '0 20 * * *',
  $$ select net.http_post(
       url     := 'https://fzlkuceflazohljpnkgi.supabase.co/functions/v1/lembrete-estoque',
       headers := '{"Content-Type": "application/json"}'::jsonb,
       body    := '{"origem": "agenda"}'::jsonb
     ); $$
);
