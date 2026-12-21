// Database: Postgres on Vercel (Neon, DATABASE_URL); an embedded Postgres (PGlite) on the local machine.
// One function for both: query(sql, params) → rows.
import path from 'path';

const SCHEMA = `
create table if not exists usuarios (
  id text primary key, email text unique not null, nome text not null, senha_hash text not null,
  papel text not null default 'usuario', limite_dia integer not null default 100, ativo boolean not null default true,
  criado_em timestamptz not null default now()
);
create table if not exists convites (
  codigo text primary key, criado_por text, usado_por text, nota text,
  criado_em timestamptz not null default now(), usado_em timestamptz
);
create table if not exists lotes (
  id text primary key, usuario_id text not null, nome text not null, formato text not null default 'original',
  criado_em timestamptz not null default now()
);
create table if not exists fotos (
  id text primary key, lote_id text not null, usuario_id text not null, nome_arquivo text not null,
  url_original text not null, largura integer, altura integer, apagada boolean not null default false,
  criado_em timestamptz not null default now()
);
create table if not exists geracoes (
  id text primary key, foto_id text not null, lote_id text not null, usuario_id text not null,
  modo text not null, formato text not null default 'original', modelo text, status text not null,
  url_resultado text, erro text, tokens_entrada integer default 0, tokens_imagem integer default 0, tokens_texto integer default 0,
  custo_usd numeric(12,6) default 0, segundos integer default 0, base_geracao text,
  criado_em timestamptz not null default now()
);
create index if not exists geracoes_usuario_dia on geracoes (usuario_id, criado_em);
alter table geracoes add column if not exists lote_nome text;
alter table geracoes add column if not exists arquivo text;
alter table geracoes add column if not exists cotacao numeric(10,4);
update geracoes g set lote_nome = l.nome from lotes l where l.id = g.lote_id and g.lote_nome is null;
update geracoes g set arquivo = f.nome_arquivo from fotos f where f.id = g.foto_id and g.arquivo is null;
create table if not exists avisos (
  id text primary key, tipo text not null, mensagem text not null, lido boolean not null default false,
  criado_em timestamptz not null default now()
);
create table if not exists config (chave text primary key, valor jsonb not null);
`;

let pronto = null;
const g = globalThis;

async function conexao() {
  if (process.env.DATABASE_URL) {
    if (!g.__neon) {
      const { neon } = await import('@neondatabase/serverless');
      const sql = neon(process.env.DATABASE_URL);
      g.__neon = async (q, p = []) => { const r = await sql.query(q, p); return Array.isArray(r) ? r : (r.rows || []); };
    }
    return g.__neon;
  }
  if (!g.__pglite) {
    const { PGlite } = await import('@electric-sql/pglite');
    const pasta = path.join(process.cwd(), '.data', 'db');
    (await import('fs')).mkdirSync(path.dirname(pasta), { recursive: true });
    const db = new PGlite(pasta);
    g.__pglite = async (q, p = []) => (await db.query(q, p)).rows;
    g.__pgliteExec = (q) => db.exec(q);
  }
  return g.__pglite;
}

async function preparar() {
  const q = await conexao();
  if (process.env.DATABASE_URL) { for (const cmd of SCHEMA.split(';').map(s => s.trim()).filter(Boolean)) await q(cmd); }
  else await g.__pgliteExec(SCHEMA);
  return q;
}

export async function query(sql, params = []) {
  if (!pronto) pronto = preparar().catch(e => { pronto = null; throw e; });
  const q = await pronto;
  return q(sql, params);
}

export const novoId = () => crypto.randomUUID();

// days are counted on Brasília time (the database runs on UTC)
export const FUSO = 'America/Sao_Paulo';
export const INICIO_HOJE = `(date_trunc('day', now() at time zone '${FUSO}') at time zone '${FUSO}')`;
export const INICIO_MES = `(date_trunc('month', now() at time zone '${FUSO}') at time zone '${FUSO}')`;

// settings kept in the database (prices, pinned model, dollar rate, model state)
export async function lerConfig(chave, padrao = null) {
  const r = await query('select valor from config where chave = $1', [chave]);
  return r[0] ? r[0].valor : padrao;
}
export async function gravarConfig(chave, valor) {
  await query('insert into config (chave, valor) values ($1, $2) on conflict (chave) do update set valor = excluded.valor', [chave, JSON.stringify(valor)]);
}
export async function aviso(tipo, mensagem) {
  await query('insert into avisos (id, tipo, mensagem) values ($1, $2, $3)', [novoId(), tipo, mensagem.slice(0, 500)]);
}
