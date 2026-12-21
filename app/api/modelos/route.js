import { lerConfig, gravarConfig } from '@/lib/db';
import { exigir } from '@/lib/auth';
import { listarModelos, ordemDeUso } from '@/lib/modelos';

export async function GET() {
  const { erro } = await exigir(); if (erro) return erro;
  const m = await listarModelos();
  return Response.json({ ...m, emUso: (await ordemDeUso())[0] || null, fixo: await lerConfig('modelo_fixo', ''), falhos: await lerConfig('modelos_falhos', {}) });
}

// admin: refresh the list now, or pin a model ("" = always the newest)
export async function POST(req) {
  const { erro } = await exigir({ admin: true }); if (erro) return erro;
  const b = await req.json().catch(() => ({}));
  if (typeof b.fixo === 'string') await gravarConfig('modelo_fixo', b.fixo);
  if (b.limparFalhas) await gravarConfig('modelos_falhos', {});
  const m = await listarModelos({ forcar: !!b.atualizar });
  return Response.json({ ...m, emUso: (await ordemDeUso())[0] || null, fixo: await lerConfig('modelo_fixo', ''), falhos: await lerConfig('modelos_falhos', {}) });
}
