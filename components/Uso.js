'use client';
import { useEffect, useState } from 'react';

const MODOS = { limpa: 'Imagem limpa', repaginada: 'Repaginada', pincel: 'Pincel' };
const pad = (n) => String(n).padStart(2, '0');
export const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const reais = (v) => `R$ ${v.toFixed(2).replace('.', ',')}`;
const diaBR = (s) => { const [a, m, d] = s.split('-'); const sem = new Date(+a, +m - 1, +d).toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', ''); return `${d}/${m}/${a} · ${sem}`; };

function periodo(tipo) {
  const h = new Date();
  if (tipo === 'mes') return { de: ymd(new Date(h.getFullYear(), h.getMonth(), 1)), ate: ymd(h) };
  if (tipo === 'passado') return { de: ymd(new Date(h.getFullYear(), h.getMonth() - 1, 1)), ate: ymd(new Date(h.getFullYear(), h.getMonth(), 0)) };
  if (tipo === 'hoje') return { de: ymd(h), ate: ymd(h) };
  return { de: '', ate: '' };
}

// accounting: each image with day, time, who, which property and what it cost; totals by day; spreadsheet download
export default function Uso({ usuarios, inicial }) {
  const [f, setF] = useState({ usuario: inicial || '', ...periodo('mes') });
  const [r, setR] = useState(null);
  const [erro, setErro] = useState('');
  useEffect(() => { if (inicial !== undefined) setF(x => ({ ...x, usuario: inicial || '' })); }, [inicial]);
  const qs = new URLSearchParams(Object.entries(f).filter(([, v]) => v)).toString();
  useEffect(() => {
    let vivo = true; setR(null); setErro('');
    fetch(`/api/admin/uso?${qs}`).then(async x => { const j = await x.json(); if (!vivo) return; if (!x.ok) setErro(j.erro || 'Erro ao carregar.'); else setR(j); }).catch(e => vivo && setErro(e.message));
    return () => { vivo = false; };
  }, [qs]);

  const linhas = r?.linhas || [];
  const ok = linhas.filter(l => l.status === 'ok'), falhas = linhas.length - ok.length;
  const total = linhas.reduce((a, l) => a + l.custo_brl, 0), totalUsd = linhas.reduce((a, l) => a + l.custo_usd, 0);
  const dias = [];
  for (const l of linhas) { let d = dias[dias.length - 1]; if (!d || d.dia !== l.dia) dias.push(d = { dia: l.dia, itens: [] }); d.itens.push(l); }
  const todos = !f.usuario;

  return (
    <>
      <div className="card">
        <h2>Uso e contabilidade</h2>
        <p className="muted pequeno">Cada imagem gerada, com dia e hora (horário de Brasília), quem fez, o imóvel e quanto custou. O valor em reais usa o dólar do dia em que a imagem foi feita. Tentativas que falharam também aparecem, porque às vezes o Google cobra por elas.</p>
        <div className="linha">
          <label className="campo">Pessoa<select value={f.usuario} onChange={e => setF({ ...f, usuario: e.target.value })}>
            <option value="">Todas as pessoas</option>
            {usuarios.map(u => <option key={u.id} value={u.id}>{u.nome}{u.convite ? ` (convite ${u.convite})` : u.papel === 'admin' ? ' (admin)' : ''}</option>)}
          </select></label>
          <label className="campo">De<input type="date" value={f.de} onChange={e => setF({ ...f, de: e.target.value })} /></label>
          <label className="campo">Até<input type="date" value={f.ate} onChange={e => setF({ ...f, ate: e.target.value })} /></label>
        </div>
        <div className="linha" style={{ marginTop: 10 }}>
          {[['hoje', 'Hoje'], ['mes', 'Este mês'], ['passado', 'Mês passado'], ['tudo', 'Desde o início']].map(([k, n]) => <button key={k} className="btn peq" onClick={() => setF({ ...f, ...periodo(k) })}>{n}</button>)}
          <span className="espaco" />
          <a className="btn" href={`/api/admin/uso?${qs}${qs ? '&' : ''}csv=1`}>Baixar planilha (Excel)</a>
        </div>
      </div>

      {erro && <div className="erro secao">{erro}</div>}
      {!r && !erro && <p className="muted secao">Carregando…</p>}
      {r && <>
        <div className="grade-num secao">
          <div className="num"><b>{ok.length}</b><span>imagens geradas</span></div>
          <div className="num"><b>{reais(total)}</b><span>gasto no período (US$ {totalUsd.toFixed(2)})</span></div>
          <div className="num"><b>{ok.length ? reais(total / ok.length) : '—'}</b><span>custo médio por imagem</span></div>
          <div className="num"><b>{dias.length}</b><span>dias com uso</span></div>
          <div className="num"><b style={{ color: falhas ? 'var(--bad)' : undefined }}>{falhas}</b><span>tentativas que falharam</span></div>
        </div>
        {!linhas.length ? <p className="muted secao">Nenhuma imagem neste período.</p> : (
          <div className="secao card"><div className="tabela"><table>
            <thead><tr><th>Hora</th>{todos && <th>Pessoa</th>}<th>Imóvel</th><th>Foto</th><th>Tipo</th><th>Formato</th><th>Situação</th><th>Custo</th></tr></thead>
            {dias.map(d => {
              const sub = d.itens.reduce((a, l) => a + l.custo_brl, 0), n = d.itens.filter(l => l.status === 'ok').length;
              return (
                <tbody key={d.dia}>
                  <tr className="dia-uso"><td colSpan={todos ? 7 : 6}><b>{diaBR(d.dia)}</b> <span className="muted pequeno">· {n} {n === 1 ? 'imagem' : 'imagens'}</span></td><td><b>{reais(sub)}</b></td></tr>
                  {d.itens.map(l => <tr key={l.id}>
                    <td>{l.hora}</td>
                    {todos && <td>{l.nome}</td>}
                    <td>{l.imovel || <span className="muted">apagado</span>}</td>
                    <td className="pequeno">{l.arquivo || '—'}</td>
                    <td>{MODOS[l.modo] || l.modo}</td>
                    <td>{l.formato}</td>
                    <td>{l.status === 'ok' ? <span className="selo">ok</span> : <span className="selo bad" title={l.erro || ''}>falhou</span>}</td>
                    <td>{reais(l.custo_brl)} <span className="muted pequeno">US$ {l.custo_usd.toFixed(4)}</span></td>
                  </tr>)}
                </tbody>
              );
            })}
          </table></div></div>
        )}
      </>}
    </>
  );
}
