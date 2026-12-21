import { query, lerConfig } from '@/lib/db';
import { exigir } from '@/lib/auth';
import { cotacao, tabela, PRECOS_PADRAO } from '@/lib/custo';

// everything the administrator follows: people, usage and real cost, failures, warnings, invitations
export async function GET() {
  const { erro } = await exigir({ admin: true }); if (erro) return erro;
  const usuarios = await query(`
    select u.id, u.nome, u.email, u.papel, u.limite_dia, u.ativo, u.criado_em,
      count(g.*) filter (where g.status = 'ok' and g.criado_em >= date_trunc('day', now()))::int as hoje,
      count(g.*) filter (where g.status = 'ok')::int as total_ok,
      count(g.*) filter (where g.status = 'erro')::int as total_erro,
      coalesce(sum(g.custo_usd), 0)::float as custo_total,
      coalesce(sum(g.custo_usd) filter (where g.criado_em >= date_trunc('month', now())), 0)::float as custo_mes,
      max(g.criado_em) as ultima
    from usuarios u left join geracoes g on g.usuario_id = u.id group by u.id order by u.criado_em`);
  const dias = await query(`
    select to_char(date_trunc('day', criado_em), 'YYYY-MM-DD') as dia, count(*) filter (where status = 'ok')::int as ok,
      count(*) filter (where status = 'erro')::int as erro, coalesce(sum(custo_usd), 0)::float as custo
    from geracoes where criado_em >= now() - interval '30 days' group by 1 order by 1 desc`);
  const porModelo = await query(`
    select coalesce(modelo, '—') as modelo, count(*) filter (where status = 'ok')::int as ok, count(*) filter (where status = 'erro')::int as erro,
      coalesce(avg(segundos) filter (where status = 'ok'), 0)::float as seg, coalesce(sum(custo_usd), 0)::float as custo,
      coalesce(avg(custo_usd) filter (where status = 'ok'), 0)::float as custo_medio
    from geracoes group by 1 order by ok desc`);
  const erros = await query(`select g.id, g.modo, g.modelo, g.erro, g.criado_em, u.nome from geracoes g join usuarios u on u.id = g.usuario_id where g.status = 'erro' order by g.criado_em desc limit 30`);
  const convites = await query(`select c.*, u.nome as usado_nome from convites c left join usuarios u on u.id = c.usado_por order by c.criado_em desc limit 50`);
  const avisos = await query('select * from avisos order by criado_em desc limit 40');
  const precos = await lerConfig('precos', {});
  return Response.json({ usuarios, dias, porModelo, erros, convites, avisos, cotacao: await cotacao(), precos: { padrao: { ...PRECOS_PADRAO, ...(precos.padrao || {}) }, porModelo: precos.porModelo || {} }, tabelaAtual: await tabela('') });
}
