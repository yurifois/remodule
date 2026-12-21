// Login: e-mail + password (bcrypt), session in a signed cookie (7 days).
import { cookies } from 'next/headers';
import { SignJWT, jwtVerify } from 'jose';
import bcrypt from 'bcryptjs';
import { query } from './db';

const COOKIE = 'remodule_sessao';
const segredo = () => {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 32) throw new Error('Configure AUTH_SECRET (32+ caracteres) nas variáveis de ambiente.');
  return new TextEncoder().encode(s);
};

export const hashSenha = (s) => bcrypt.hash(s, 10);
export const conferirSenha = (s, h) => bcrypt.compare(s, h);

export async function abrirSessao(usuario) {
  const token = await new SignJWT({ sub: usuario.id }).setProtectedHeader({ alg: 'HS256' }).setIssuedAt().setExpirationTime('7d').sign(segredo());
  (await cookies()).set(COOKIE, token, { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: 7 * 24 * 3600 });
}
export async function fecharSessao() { (await cookies()).delete(COOKIE); }

export async function usuarioAtual() {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, segredo());
    const r = await query('select id, email, nome, papel, limite_dia, ativo from usuarios where id = $1', [payload.sub]);
    return r[0] && r[0].ativo ? r[0] : null;
  } catch { return null; }
}

// for API routes: returns the user or a ready error response
export async function exigir({ admin = false } = {}) {
  const u = await usuarioAtual();
  if (!u) return { erro: Response.json({ erro: 'Faça login para continuar.' }, { status: 401 }) };
  if (admin && u.papel !== 'admin') return { erro: Response.json({ erro: 'Só o administrador pode fazer isso.' }, { status: 403 }) };
  return { u };
}
