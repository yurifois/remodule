import { query, gravarConfig, lerConfig } from '@/lib/db';
import { exigir } from '@/lib/auth';

const codigo = () => Array.from(crypto.getRandomValues(new Uint8Array(6))).map(b => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[b % 32]).join('');

// administrator actions: invitation, user limit/access, prices, mark warnings as read
export async function POST(req) {
  const { u, erro } = await exigir({ admin: true }); if (erro) return erro;
  const b = await req.json().catch(() => ({}));
  switch (b.acao) {
    case 'convite': {
      const c = codigo();
      await query('insert into convites (codigo, criado_por, nota) values ($1, $2, $3)', [c, u.id, String(b.nota || '').slice(0, 80)]);
      return Response.json({ codigo: c });
    }
    case 'apagarConvite':
      await query('delete from convites where codigo = $1 and usado_por is null', [String(b.codigo || '')]);
      return Response.json({ ok: true });
    case 'usuario': {
      const alvo = (await query('select * from usuarios where id = $1', [b.id]))[0];
      if (!alvo) return Response.json({ erro: 'Usuário não encontrado.' }, { status: 404 });
      if (alvo.papel === 'admin' && b.ativo === false) return Response.json({ erro: 'O administrador não pode ser desativado.' }, { status: 400 });
      const limite = Number.isFinite(Number(b.limite_dia)) ? Math.max(0, Math.min(5000, Math.round(Number(b.limite_dia)))) : alvo.limite_dia;
      await query('update usuarios set limite_dia = $1, ativo = $2 where id = $3', [limite, typeof b.ativo === 'boolean' ? b.ativo : alvo.ativo, alvo.id]);
      return Response.json({ ok: true });
    }
    case 'precos': {
      const num = (v, d) => (Number(v) >= 0 ? Number(v) : d);
      const atual = await lerConfig('precos', {});
      const p = b.padrao || {};
      await gravarConfig('precos', { ...atual, padrao: { entrada: num(p.entrada, 1.5), saidaImagem: num(p.saidaImagem, 30), saidaTexto: num(p.saidaTexto, 7.5) } });
      return Response.json({ ok: true });
    }
    case 'avisosLidos':
      await query('update avisos set lido = true where lido = false');
      return Response.json({ ok: true });
    default:
      return Response.json({ erro: 'Ação desconhecida.' }, { status: 400 });
  }
}
