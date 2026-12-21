// Batches with their photos and generations (one user, or everybody for the administrator)
import { query, INICIO_HOJE } from './db';

export async function lotesCom({ usuarioId = null, limite = 30 } = {}) {
  const lotes = await query(
    `select l.*, u.nome as usuario_nome, u.email as usuario_email from lotes l join usuarios u on u.id = l.usuario_id
     ${usuarioId ? 'where l.usuario_id = $1' : ''} order by l.criado_em desc limit ${Number(limite) || 30}`,
    usuarioId ? [usuarioId] : []);
  if (!lotes.length) return [];
  const ids = lotes.map(l => l.id);
  const fotos = await query('select * from fotos where lote_id = any($1) order by criado_em', [ids]);
  const gers = await query('select * from geracoes where lote_id = any($1) order by criado_em', [ids]);
  return lotes.map(l => ({
    ...l,
    fotos: fotos.filter(f => f.lote_id === l.id).map(f => ({ ...f, geracoes: gers.filter(g => g.foto_id === f.id).map(g => ({ ...g, custo_usd: Number(g.custo_usd) })) }))
  }));
}

export async function usoHoje(usuarioId) {
  const r = await query(`select count(*)::int as n from geracoes where usuario_id = $1 and status = 'ok' and criado_em >= ${INICIO_HOJE}`, [usuarioId]);
  return Number(r[0].n);
}
