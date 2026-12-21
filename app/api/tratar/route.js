import { query, novoId } from '@/lib/db';
import { exigir } from '@/lib/auth';
import { salvarArquivo, lerArquivo } from '@/lib/storage';
import { tratar, FORMATOS } from '@/lib/tratar';
import { usoHoje } from '@/lib/dados';
import { tokensDe, custoUSD, cotacao } from '@/lib/custo';

export const runtime = 'nodejs';
export const maxDuration = 300;

// treats one photo in one mode; every attempt (ok or failed) is recorded with its real token count and cost
export async function POST(req) {
  const { u, erro } = await exigir(); if (erro) return erro;
  const b = await req.json().catch(() => ({}));
  const modo = ['limpa', 'repaginada', 'pincel'].includes(b.modo) ? b.modo : null;
  if (!modo) return Response.json({ erro: 'Modo inválido.' }, { status: 400 });
  const formato = FORMATOS.includes(b.formato) ? b.formato : 'original';
  const foto = (await query('select * from fotos where id = $1', [b.fotoId]))[0];
  if (!foto || (foto.usuario_id !== u.id && u.papel !== 'admin')) return Response.json({ erro: 'Foto não encontrada.' }, { status: 404 });
  if (u.papel !== 'admin' && (await usoHoje(u.id)) >= u.limite_dia) return Response.json({ erro: `Limite de ${u.limite_dia} imagens por dia atingido. Fale com o administrador.` }, { status: 429 });
  // the brush works on the original or on a result already made
  let baseUrl = foto.url_original, baseId = null;
  if (b.baseGeracaoId) {
    const g = (await query('select * from geracoes where id = $1 and foto_id = $2', [b.baseGeracaoId, foto.id]))[0];
    if (!g?.url_resultado) return Response.json({ erro: 'A imagem de base não existe mais.' }, { status: 404 });
    baseUrl = g.url_resultado; baseId = g.id;
  }
  const mascara = modo === 'pincel' ? Buffer.from(String(b.mascara || '').replace(/^data:image\/\w+;base64,/, ''), 'base64') : null;
  if (modo === 'pincel' && (!mascara || mascara.length < 100)) return Response.json({ erro: 'Pinte a área que deve sair.' }, { status: 400 });
  const id = novoId(), t0 = Date.now();
  // kept on every record so the accounting survives the 7-day cleanup: property name, file name and the day's dollar rate
  const loteNome = (await query('select nome from lotes where id = $1', [foto.lote_id]))[0]?.nome || null;
  const dolar = (await cotacao()).valor;
  try {
    const base = await lerArquivo(baseUrl);
    const r = await tratar({ base, modo, formato: modo === 'pincel' ? 'original' : formato, mascara });
    const url = await salvarArquivo(`${foto.lote_id}/${id}-${modo}.jpg`, r.jpeg, 'image/jpeg');
    await query(`insert into geracoes (id, foto_id, lote_id, usuario_id, modo, formato, modelo, status, url_resultado, tokens_entrada, tokens_imagem, tokens_texto, custo_usd, segundos, base_geracao, lote_nome, arquivo, cotacao)
      values ($1,$2,$3,$4,$5,$6,$7,'ok',$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)`,
      [id, foto.id, foto.lote_id, foto.usuario_id, modo, modo === 'pincel' ? 'original' : formato, r.modelo, url, r.tokens.entrada, r.tokens.imagem, r.tokens.texto, r.custo, r.segundos, baseId, loteNome, foto.nome_arquivo, dolar]);
    const g = (await query('select * from geracoes where id = $1', [id]))[0];
    return Response.json({ geracao: { ...g, custo_usd: Number(g.custo_usd) } });
  } catch (e) {
    const tk = tokensDe(e.uso || {});
    const custo = e.modelo ? await custoUSD(e.modelo, tk) : 0;
    await query(`insert into geracoes (id, foto_id, lote_id, usuario_id, modo, formato, modelo, status, erro, tokens_entrada, tokens_imagem, tokens_texto, custo_usd, base_geracao, segundos, lote_nome, arquivo, cotacao)
      values ($1,$2,$3,$4,$5,$6,$7,'erro',$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)`,
      [id, foto.id, foto.lote_id, foto.usuario_id, modo, formato, e.modelo || null, String(e.message || e).slice(0, 400), tk.entrada, tk.imagem, tk.texto, custo, baseId, Math.round((Date.now() - t0) / 1000), loteNome, foto.nome_arquivo, dolar]);
    return Response.json({ erro: String(e.message || e), geracaoId: id }, { status: 502 });
  }
}
