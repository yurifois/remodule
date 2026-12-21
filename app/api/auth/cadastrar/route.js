import { query, novoId } from '@/lib/db';
import { hashSenha, abrirSessao } from '@/lib/auth';

// the very first account is the administrator; after that, an invitation code is required
export async function POST(req) {
  const b = await req.json().catch(() => ({}));
  const nome = String(b.nome || '').trim().slice(0, 80), email = String(b.email || '').trim().toLowerCase().slice(0, 160), senha = String(b.senha || '');
  if (!nome || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return Response.json({ erro: 'Informe nome e um e-mail válido.' }, { status: 400 });
  if (senha.length < 8) return Response.json({ erro: 'A senha precisa de pelo menos 8 caracteres.' }, { status: 400 });
  const total = Number((await query('select count(*)::int as n from usuarios'))[0].n);
  let convite = null;
  if (total > 0) {
    const codigo = String(b.convite || '').trim().toUpperCase();
    convite = (await query('select * from convites where codigo = $1 and usado_por is null', [codigo]))[0];
    if (!convite) return Response.json({ erro: 'Código de convite inválido ou já usado.' }, { status: 403 });
  }
  if ((await query('select 1 from usuarios where email = $1', [email])).length) return Response.json({ erro: 'Este e-mail já tem cadastro. Use "Entrar".' }, { status: 409 });
  const id = novoId();
  await query('insert into usuarios (id, email, nome, senha_hash, papel) values ($1, $2, $3, $4, $5)', [id, email, nome, await hashSenha(senha), total === 0 ? 'admin' : 'usuario']);
  if (convite) await query('update convites set usado_por = $1, usado_em = now() where codigo = $2', [id, convite.codigo]);
  await abrirSessao({ id });
  return Response.json({ ok: true, admin: total === 0 });
}
