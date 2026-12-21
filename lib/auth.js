// Login: e-mail + password (bcrypt), session in a signed cookie (7 days).
// The signing secret comes from AUTH_SECRET when set; otherwise the app creates one on first use and keeps it in the database.
import { cookies } from 'next/headers';
import { SignJWT, jwtVerify } from 'jose';
import bcrypt from 'bcryptjs';
import { query, lerConfig, gravarConfig } from './db';

const COOKIE = 'remodule_sessao';
let cache = null;
async function segredo() {
  if (cache) return cache;
  let s = process.env.AUTH_SECRET;
  if (!s || s.length < 32) {
    s = await lerConfig('auth_secret', null);
    if (!s) {
      s = Buffer.from(crypto.getRandomValues(new Uint8Array(48))).toString('base64url');
      await gravarConfig('auth_secret', s);
      s = (await lerConfig('auth_secret', s)) || s;   // two first requests at once: keep the one saved
    }
  }
  cache = new TextEncoder().encode(s);
  return cache;
}

export const hashSenha = (s) => bcrypt.hash(s, 10);
export const conferirSenha = (s, h) => bcrypt.compare(s, h);

export async function abrirSessao(usuario) {
  const token = await new SignJWT({ sub: usuario.id }).setProtectedHeader({ alg: 'HS256' }).setIssuedAt().setExpirationTime('7d').sign(await segredo());
  (await cookies()).set(COOKIE, token, { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: 7 * 24 * 3600 });
}
export async function fecharSessao() { (await cookies()).delete(COOKIE); }

export async function usuarioAtual() {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, await segredo());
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
