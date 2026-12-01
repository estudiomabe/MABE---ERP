// Função do Supabase (Edge Function) "lembrete-estoque" — 29/11/2026.
// Manda a notificação do celular, mesmo com o ERP fechado, para os aparelhos que tocaram em "Ativar notificações".
//
// - Chamada pela agenda (pg_cron) todo dia às 17h de Brasília: se hoje é dia de lembrete (dia 30; em fevereiro,
//   o último dia) e o estoque do mês ainda não foi marcado como verificado no ERP, avisa todos os aparelhos.
// - Chamada pelo botão "Enviar teste" do ERP ({teste:true, endpoint}): avisa só aquele aparelho.
// - Aparelho que não existe mais (o serviço responde 404/410) sai da lista sozinho.
//
// Segredos (Edge Functions > Secrets, no painel do Supabase — nunca no código):
//   VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT (ex.: mailto:o e-mail do estúdio).
// SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY o próprio Supabase fornece.
// Publicar com "Verify JWT" DESLIGADO: quem chama é a agenda e o ERP; a função só manda avisos fixos.
import webpush from "npm:web-push@3.6.7";
import { createClient } from "npm:@supabase/supabase-js@2";

const PUB = Deno.env.get("VAPID_PUBLIC_KEY") ?? "";
const PRIV = Deno.env.get("VAPID_PRIVATE_KEY") ?? "";
const SUBJ = Deno.env.get("VAPID_SUBJECT") ?? "mailto:erp@example.com";
const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const INICIO = "2026-11";

type Inscricao = { endpoint: string; p256dh: string; auth: string };

function agoraBrasilia() {
  // "2026-11-30 17:00:05"
  const s = new Date().toLocaleString("sv-SE", { timeZone: "America/Sao_Paulo" });
  const [d, h] = s.split(" ");
  const [a, m, dia] = d.split("-").map(Number);
  return { a, m, dia, hora: Number(h.slice(0, 2)), iso: d };
}
const diaDoLembrete = (a: number, m: number) => Math.min(30, new Date(a, m, 0).getDate()); // m de 1 a 12

async function enviar(lista: Inscricao[], aviso: Record<string, string>) {
  let enviados = 0;
  const mortos: string[] = [];
  const falhas: string[] = [];
  for (const s of lista) {
    try {
      await webpush.sendNotification(
        { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
        JSON.stringify(aviso),
        { TTL: 6 * 3600 },
      );
      enviados++;
    } catch (e) {
      const st = (e as { statusCode?: number }).statusCode;
      if (st === 404 || st === 410) mortos.push(s.endpoint);
      else falhas.push(String((e as Error).message || e).slice(0, 120));
    }
  }
  if (mortos.length) await sb.from("push_inscricoes").delete().in("endpoint", mortos);
  return { enviados, removidos: mortos.length, falhas };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  const resp = (o: unknown, st = 200) =>
    new Response(JSON.stringify(o), { status: st, headers: { ...CORS, "Content-Type": "application/json" } });
  if (!PUB || !PRIV) return resp({ erro: "faltam os segredos VAPID_PUBLIC_KEY e VAPID_PRIVATE_KEY" }, 500);
  webpush.setVapidDetails(SUBJ, PUB, PRIV);

  let corpo: Record<string, unknown> = {};
  try { corpo = await req.json(); } catch (_) { /* sem corpo */ }

  // teste pedido pelo ERP: só para o aparelho que pediu (e só se ele estiver inscrito)
  if (corpo.teste) {
    const { data } = await sb.from("push_inscricoes").select("endpoint,p256dh,auth").eq("endpoint", String(corpo.endpoint ?? ""));
    if (!data || !data.length) return resp({ erro: "este aparelho não está inscrito" }, 404);
    return resp(await enviar(data, {
      titulo: "Teste do ERP",
      corpo: "As notificações estão funcionando neste aparelho.",
      url: "./#/insumos",
      tag: "teste",
    }));
  }

  // a agenda: só no dia do lembrete, e só se o estoque do mês ainda não foi verificado
  const t = agoraBrasilia();
  if (t.dia !== diaDoLembrete(t.a, t.m)) return resp({ nada: "hoje não é dia de lembrete", hoje: t.iso });
  const ym = t.a + "-" + String(t.m).padStart(2, "0");
  if (ym < INICIO) return resp({ nada: "antes do início" });
  const { data: cfg } = await sb.from("config").select("valor").eq("campo", "lembreteEstoque").maybeSingle();
  let feitos: Record<string, unknown> = {};
  try { feitos = (JSON.parse(String(cfg?.valor ?? "{}")).feitos) ?? {}; } catch (_) { /* config vazia */ }
  if (feitos[ym]) return resp({ nada: "estoque já verificado", ym });
  const { data: todos } = await sb.from("push_inscricoes").select("endpoint,p256dh,auth");
  return resp(await enviar(todos ?? [], {
    titulo: "Verificar estoque",
    corpo: "Hoje é dia de conferir o estoque de material e insumos.",
    url: "./#/insumos",
    tag: "lembrete-estoque",
  }));
});
