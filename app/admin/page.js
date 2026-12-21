import { redirect } from 'next/navigation';
import { usuarioAtual } from '@/lib/auth';
import Painel from '@/components/Painel';

export const dynamic = 'force-dynamic';

export default async function PaginaAdmin() {
  const u = await usuarioAtual();
  if (!u) redirect('/entrar');
  if (u.papel !== 'admin') redirect('/estudio');
  return <Painel usuario={{ id: u.id, nome: u.nome }} />;
}
