// Image models: the list comes from the Google key itself (models.list), refreshed every 6 h.
// The newest becomes the default; a model that disappears or breaks is skipped for 24 h and the admin is warned.
import { lerConfig, gravarConfig, aviso } from './db';

const SEIS_HORAS = 6 * 3600 * 1000, UM_DIA = 24 * 3600 * 1000;

// newer and safer first: "nano-banana-3" > "nano-banana-2.1" > gemini 3.1 > 3 > 2.5; preview, lite and pro a bit lower
function nota(id) {
  const nb = id.match(/nano-banana-(\d+(?:\.\d+)?)/);
  let v = nb ? 10 + Number(nb[1]) : Number((id.match(/gemini-(\d+(?:\.\d+)?)/) || [])[1] || 0);
  if (/preview/.test(id)) v -= 0.05;
  if (/lite/.test(id)) v -= 0.5;
  if (/pro/.test(id)) v -= 0.3;
  return v;
}

export async function listarModelos({ forcar = false } = {}) {
  const atual = await lerConfig('modelos', null);
  if (!forcar && atual && Date.now() - atual.em < SEIS_HORAS) return atual;
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error('Configure GEMINI_API_KEY nas variáveis de ambiente.');
  const todos = [];
  let page = '';
  do {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?pageSize=200${page ? `&pageToken=${page}` : ''}`, { headers: { 'x-goog-api-key': key } });
    const j = await r.json();
    if (!r.ok) { if (atual) return atual; throw new Error(`Google respondeu ${r.status}: ${j.error?.message || ''}`); }
    todos.push(...(j.models || []));
    page = j.nextPageToken || '';
  } while (page);
  const lista = todos
    .filter(m => (m.supportedGenerationMethods || []).includes('generateContent'))
    .filter(m => /image|banana/i.test(`${m.name} ${m.displayName || ''}`) && !/imagen/i.test(m.name))
    .map(m => ({ id: m.name.replace('models/', ''), nome: m.displayName || m.name, descricao: (m.description || '').slice(0, 140) }))
    .sort((a, b) => nota(b.id) - nota(a.id));
  const novo = { em: Date.now(), lista };
  // a new model on the list becomes the default — and the admin is told
  if (atual?.lista?.length && lista[0] && lista[0].id !== atual.lista[0]?.id && !atual.lista.some(m => m.id === lista[0].id))
    await aviso('modelo', `Novo modelo de imagem disponível: ${lista[0].nome} (${lista[0].id}). Ele passou a ser o padrão.`);
  for (const m of atual?.lista || []) if (!lista.some(x => x.id === m.id)) await aviso('modelo', `O modelo ${m.nome} (${m.id}) saiu da lista do Google e não será mais usado.`);
  await gravarConfig('modelos', novo);
  return novo;
}

// order to try: the pinned one (if any), then the newest; recently broken ones go last
export async function ordemDeUso() {
  const { lista } = await listarModelos();
  const fixo = await lerConfig('modelo_fixo', '');
  const falhos = await lerConfig('modelos_falhos', {});
  const ok = (id) => !falhos[id] || Date.now() - falhos[id].em > UM_DIA;
  const ids = [...new Set([fixo, ...lista.map(m => m.id)].filter(Boolean))].filter(id => lista.some(m => m.id === id));
  return [...ids.filter(ok), ...ids.filter(id => !ok(id))];
}

export async function marcarFalho(id, erro) {
  const falhos = await lerConfig('modelos_falhos', {});
  falhos[id] = { em: Date.now(), erro: String(erro).slice(0, 200) };
  await gravarConfig('modelos_falhos', falhos);
  await aviso('modelo', `O modelo ${id} falhou ("${String(erro).slice(0, 120)}"). O app passou a usar o próximo da lista por 24 h.`);
  await listarModelos({ forcar: true }).catch(() => null);   // maybe the list changed
}

// a failure that means "this model is not usable" (not a problem of this photo)
export const erroDeModelo = (msg) => /not.?found|404|is not (supported|available)|deprecated|no longer|unsupported model|invalid model|model .* (does not exist|not exist)|permission.*model/i.test(String(msg || ''));
