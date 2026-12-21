import { query } from '@/lib/db';

// tells the login screen whether this is the first access (the administrator account is being created)
export async function GET() {
  const n = Number((await query('select count(*)::int as n from usuarios'))[0].n);
  return Response.json({ primeiroAcesso: n === 0 });
}
