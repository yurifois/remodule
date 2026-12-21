import { redirect } from 'next/navigation';
import { usuarioAtual } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function Inicio() {
  const u = await usuarioAtual();
  redirect(u ? '/estudio' : '/entrar');
}
