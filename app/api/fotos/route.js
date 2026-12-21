import sharp from 'sharp';
import { query, novoId } from '@/lib/db';
import { exigir } from '@/lib/auth';
import { salvarArquivo } from '@/lib/storage';

export const runtime = 'nodejs';

// one photo per call (the browser already shrinks it to ≤ 2400 px, so it stays under the 4.5 MB request limit)
export async function POST(req) {
  const { u, erro } = await exigir(); if (erro) return erro;
  const form = await req.formData();
  const loteId = String(form.get('loteId') || '');
  const arquivo = form.get('arquivo');
  const lote = (await query('select * from lotes where id = $1', [loteId]))[0];
  if (!lote || (lote.usuario_id !== u.id && u.papel !== 'admin')) return Response.json({ erro: 'Lote não encontrado.' }, { status: 404 });
  const n = Number((await query('select count(*)::int as n from fotos where lote_id = $1', [loteId]))[0].n);
  if (n >= 20) return Response.json({ erro: 'Um lote tem no máximo 20 fotos.' }, { status: 400 });
  if (!arquivo || typeof arquivo.arrayBuffer !== 'function') return Response.json({ erro: 'Arquivo ausente.' }, { status: 400 });
  let buf;
  try { buf = await sharp(Buffer.from(await arquivo.arrayBuffer())).rotate().resize(2400, 2400, { fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 92 }).toBuffer(); }
  catch { return Response.json({ erro: 'Esse arquivo não é uma imagem que eu consiga ler (use JPG, PNG ou WEBP).' }, { status: 400 }); }
  const meta = await sharp(buf).metadata();
  const id = novoId();
  const nomeArq = String(arquivo.name || 'foto').replace(/\.[^.]+$/, '').replace(/[^\w.-]+/g, '-').slice(0, 60) || 'foto';
  const url = await salvarArquivo(`${loteId}/${id}-original.jpg`, buf, 'image/jpeg');
  await query('insert into fotos (id, lote_id, usuario_id, nome_arquivo, url_original, largura, altura) values ($1, $2, $3, $4, $5, $6, $7)', [id, loteId, lote.usuario_id, nomeArq, url, meta.width, meta.height]);
  return Response.json({ foto: { id, lote_id: loteId, nome_arquivo: nomeArq, url_original: url, largura: meta.width, altura: meta.height, geracoes: [] } });
}
