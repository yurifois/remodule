import { fecharSessao } from '@/lib/auth';

export async function POST() {
  await fecharSessao();
  return Response.json({ ok: true });
}
