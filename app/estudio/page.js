import { redirect } from 'next/navigation';
import { usuarioAtual } from '@/lib/auth';
import Estudio from '@/components/Estudio';

export const dynamic = 'force-dynamic';

export default async function PaginaEstudio() {
  const u = await usuarioAtual();
  if (!u) redirect('/entrar');
  return <Estudio usuario={{ id: u.id, nome: u.nome, papel: u.papel, limite: u.limite_dia }} />;
}
