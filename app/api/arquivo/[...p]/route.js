import fs from 'fs';
import { caminhoLocal } from '@/lib/storage';
import { usuarioAtual } from '@/lib/auth';

export const runtime = 'nodejs';

// local machine only: serves the files kept in .data/arquivos (online they live in Vercel Blob)
export async function GET(req, { params }) {
  if (process.env.BLOB_READ_WRITE_TOKEN) return new Response('Não encontrado', { status: 404 });
  if (!(await usuarioAtual())) return new Response('Faça login', { status: 401 });
  const { p } = await params;
  const arq = caminhoLocal(p.map(decodeURIComponent).join('/'));
  if (!arq || !fs.existsSync(arq)) return new Response('Não encontrado', { status: 404 });
  const tipo = arq.endsWith('.png') ? 'image/png' : 'image/jpeg';
  return new Response(fs.readFileSync(arq), { headers: { 'Content-Type': tipo, 'Cache-Control': 'private, max-age=3600' } });
}
