import { query, novoId } from '@/lib/db';
import { exigir } from '@/lib/auth';
import { lotesCom, usoHoje } from '@/lib/dados';
import { apagarArquivos } from '@/lib/storage';
import { FORMATOS } from '@/lib/tratar';
import { cotacao } from '@/lib/custo';

export async function GET(req) {
  const { u, erro } = await exigir(); if (erro) return erro;
  const todos = new URL(req.url).searchParams.get('todos') === '1' && u.papel === 'admin';
  return Response.json({ lotes: await lotesCom({ usuarioId: todos ? null : u.id }), usoHoje: await usoHoje(u.id), limite: u.limite_dia, cotacao: (await cotacao()).valor });
}

export async function POST(req) {
  const { u, erro } = await exigir(); if (erro) return erro;
  const b = await req.json().catch(() => ({}));
  const formato = FORMATOS.includes(b.formato) ? b.formato : 'original';
  const id = novoId();
  const nome = String(b.nome || '').trim().slice(0, 80) || `Lote de ${new Date().toLocaleDateString('pt-BR')}`;
  await query('insert into lotes (id, usuario_id, nome, formato) values ($1, $2, $3, $4)', [id, u.id, nome, formato]);
  return Response.json({ lote: { id, nome, formato, fotos: [] } });
}

export async function DELETE(req) {
  const { u, erro } = await exigir(); if (erro) return erro;
  const id = new URL(req.url).searchParams.get('id');
  const l = (await query('select * from lotes where id = $1', [id]))[0];
  if (!l || (l.usuario_id !== u.id && u.papel !== 'admin')) return Response.json({ erro: 'Lote não encontrado.' }, { status: 404 });
  const fotos = await query('select url_original from fotos where lote_id = $1', [id]);
  const gers = await query('select url_resultado from geracoes where lote_id = $1', [id]);
  await apagarArquivos([...fotos.map(f => f.url_original), ...gers.map(g => g.url_resultado)]);
  // the generations stay (without their files): the administrator's cost report keeps counting them
  await query('update geracoes set url_resultado = null where lote_id = $1', [id]);
  await query('delete from fotos where lote_id = $1', [id]);
  await query('delete from lotes where id = $1', [id]);
  return Response.json({ ok: true });
}
