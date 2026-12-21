// Files: Vercel Blob online (BLOB_READ_WRITE_TOKEN); a local folder (.data/arquivos) on the machine.
import fs from 'fs';
import path from 'path';

const LOCAL = path.join(process.cwd(), '.data', 'arquivos');
const online = () => !!process.env.BLOB_READ_WRITE_TOKEN;

export async function salvarArquivo(nome, buffer, tipo = 'image/jpeg') {
  if (online()) {
    const { put } = await import('@vercel/blob');
    const r = await put(`remodule/${nome}`, buffer, { access: 'public', contentType: tipo, addRandomSuffix: true });
    return r.url;
  }
  const destino = path.join(LOCAL, nome);
  fs.mkdirSync(path.dirname(destino), { recursive: true });
  fs.writeFileSync(destino, buffer);
  return `/api/arquivo/${nome}`;
}

export async function lerArquivo(url) {
  if (url.startsWith('/api/arquivo/')) return fs.readFileSync(path.join(LOCAL, url.slice('/api/arquivo/'.length)));
  const r = await fetch(url);
  if (!r.ok) throw new Error(`Não consegui ler a imagem (${r.status})`);
  return Buffer.from(await r.arrayBuffer());
}

export async function apagarArquivos(urls) {
  const lista = urls.filter(Boolean);
  if (!lista.length) return;
  if (online()) { const { del } = await import('@vercel/blob'); await del(lista.filter(u => /^https?:/.test(u))); return; }
  for (const u of lista) { try { fs.unlinkSync(path.join(LOCAL, u.slice('/api/arquivo/'.length))); } catch {} }
}

export const caminhoLocal = (rel) => {
  const p = path.resolve(LOCAL, rel);
  return p.startsWith(path.resolve(LOCAL) + path.sep) ? p : null;
};
