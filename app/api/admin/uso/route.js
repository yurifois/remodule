import { query, FUSO } from '@/lib/db';
import { exigir } from '@/lib/auth';
import { cotacao } from '@/lib/custo';

const MODOS = { limpa: 'Imagem limpa', repaginada: 'Repaginada', pincel: 'Pincel' };
const dia = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) ? v : null);

// every image (and failed attempt) in a period, with day, time and cost: for the accounting.
// ?usuario=<id> (empty = everybody) &de=YYYY-MM-DD &ate=YYYY-MM-DD (Brasília days) &csv=1 to download a spreadsheet
export async function GET(req) {
  const { erro } = await exigir({ admin: true }); if (erro) return erro;
  const p = new URL(req.url).searchParams;
  const de = dia(p.get('de')), ate = dia(p.get('ate')), usuario = p.get('usuario') || null;
  const cond = [], args = [];
  if (usuario) { args.push(usuario); cond.push(`g.usuario_id = $${args.length}`); }
  if (de) { args.push(de); cond.push(`g.criado_em >= ($${args.length}::date::timestamp at time zone '${FUSO}')`); }
  if (ate) { args.push(ate); cond.push(`g.criado_em < (($${args.length}::date + 1)::timestamp at time zone '${FUSO}')`); }
  const linhas = await query(`
    select g.id, g.criado_em, to_char(g.criado_em at time zone '${FUSO}', 'YYYY-MM-DD') as dia, to_char(g.criado_em at time zone '${FUSO}', 'HH24:MI') as hora,
      g.modo, g.formato, g.modelo, g.status, g.erro, g.segundos, g.custo_usd::float as custo_usd, g.cotacao::float as cotacao,
      coalesce(g.lote_nome, l.nome) as imovel, coalesce(g.arquivo, f.nome_arquivo) as arquivo,
      u.nome, u.email, (select string_agg(c.codigo, ', ') from convites c where c.usado_por = u.id) as convite
    from geracoes g join usuarios u on u.id = g.usuario_id
      left join lotes l on l.id = g.lote_id left join fotos f on f.id = g.foto_id
    ${cond.length ? 'where ' + cond.join(' and ') : ''}
    order by g.criado_em desc limit 5000`, args);
  const hoje = (await cotacao()).valor;
  // records made before the rate was stored use today's rate
  for (const l of linhas) { l.dolar = l.cotacao || hoje; l.custo_brl = l.custo_usd * l.dolar; }

  if (p.get('csv')) {
    const num = (v, casas) => Number(v || 0).toFixed(casas).replace('.', ',');
    const cel = (v) => { const t = String(v ?? ''); return /[;"\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };
    const cab = ['Data', 'Hora', 'Pessoa', 'E-mail', 'Convite', 'Imóvel', 'Foto', 'Tipo', 'Formato', 'Modelo', 'Situação', 'Segundos', 'Custo US$', 'Dólar (R$)', 'Custo R$', 'Motivo da falha'];
    const corpo = [...linhas].reverse().map(l => [l.dia.split('-').reverse().join('/'), l.hora, l.nome, l.email, l.convite || '', l.imovel || '', l.arquivo || '', MODOS[l.modo] || l.modo, l.formato, l.modelo || '', l.status === 'ok' ? 'ok' : 'falhou', l.segundos || 0, num(l.custo_usd, 4), num(l.dolar, 2), num(l.custo_brl, 2), l.erro || ''].map(cel).join(';'));
    const total = linhas.reduce((a, l) => a + l.custo_brl, 0), totalUsd = linhas.reduce((a, l) => a + l.custo_usd, 0);
    corpo.push('', ['Total', '', '', '', '', '', '', `${linhas.filter(l => l.status === 'ok').length} imagens`, '', '', `${linhas.filter(l => l.status !== 'ok').length} falhas`, '', num(totalUsd, 4), '', num(total, 2), ''].join(';'));
    const nome = `remodule-uso${de ? '-' + de : ''}${ate ? '-a-' + ate : ''}.csv`;
    return new Response('\uFEFF' + [cab.join(';'), ...corpo].join('\r\n'), { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="${nome}"` } });
  }
  return Response.json({ linhas, cotacaoHoje: hoje });
}
