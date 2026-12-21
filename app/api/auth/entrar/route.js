import { query } from '@/lib/db';
import { conferirSenha, abrirSessao } from '@/lib/auth';

export async function POST(req) {
  const b = await req.json().catch(() => ({}));
  const email = String(b.email || '').trim().toLowerCase();
  const u = (await query('select * from usuarios where email = $1', [email]))[0];
  if (!u || !(await conferirSenha(String(b.senha || ''), u.senha_hash))) return Response.json({ erro: 'E-mail ou senha incorretos.' }, { status: 401 });
  if (!u.ativo) return Response.json({ erro: 'Este acesso foi desativado pelo administrador.' }, { status: 403 });
  await abrirSessao(u);
  return Response.json({ ok: true });
}
