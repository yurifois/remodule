import { query } from '@/lib/db';
import { apagarArquivos } from '@/lib/storage';

export const runtime = 'nodejs';
export const maxDuration = 300;

// daily (Vercel Cron): a property (folder) older than 7 days is deleted whole — photos, results and the folder itself.
// Only the generation records stay (without files), so the administrator's cost history is kept.
export async function GET(req) {
  const segredo = process.env.CRON_SECRET;
  if (segredo && req.headers.get('authorization') !== `Bearer ${segredo}`) return new Response('Não autorizado', { status: 401 });
  const velhos = await query(`select id from lotes where criado_em < now() - interval '7 days'`);
  const ids = velhos.map(l => l.id);
  if (!ids.length) return Response.json({ imoveis: 0 });
  const fotos = await query('select url_original from fotos where lote_id = any($1)', [ids]);
  const gers = await query('select url_resultado from geracoes where lote_id = any($1) and url_resultado is not null', [ids]);
  await apagarArquivos([...fotos.map(f => f.url_original), ...gers.map(g => g.url_resultado)]);
  await query('update geracoes set url_resultado = null where lote_id = any($1)', [ids]);
  await query('delete from fotos where lote_id = any($1)', [ids]);
  await query('delete from lotes where id = any($1)', [ids]);
  return Response.json({ imoveis: ids.length, fotos: fotos.length, resultados: gers.length });
}
