'use client';
import { useCallback, useEffect, useState } from 'react';
import { Topo, expiraEm } from './Estudio';
import Lote from './Lote';
import Uso, { ymd } from './Uso';

const brl = (usd, c) => `R$ ${(usd * c).toFixed(2).replace('.', ',')}`;
const data = (d) => d ? new Date(d).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '—';

// administrator: everything everybody does — usage, real cost, failures, models, invitations, people
export default function Painel({ usuario }) {
  const [r, setR] = useState(null);
  const [mod, setMod] = useState(null);
  const [lotes, setLotes] = useState([]);
  const [erro, setErro] = useState('');
  const [novoConvite, setNovoConvite] = useState(null);
  const [nota, setNota] = useState('');
  const [precos, setPrecos] = useState(null);
  const [aba, setAba] = useState('resumo');
  const [usoDe, setUsoDe] = useState(undefined);
  const verUso = (id) => { setUsoDe(id || ''); setAba('uso'); };
  const carregar = useCallback(async () => {
    try {
      const [a, b, c] = await Promise.all([fetch('/api/admin/resumo'), fetch('/api/modelos'), fetch('/api/lotes?todos=1')]);
      const ja = await a.json(), jb = await b.json(), jc = await c.json();
      if (!a.ok) throw new Error(ja.erro);
      setR(ja); setPrecos(ja.precos.padrao); setMod(b.ok ? jb : { erro: jb.erro }); setLotes(jc.lotes || []);
    } catch (e) { setErro(e.message); }
  }, []);
  useEffect(() => { carregar(); }, [carregar]);
  const acao = async (corpo) => { const x = await fetch('/api/admin', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) }); const j = await x.json(); if (!x.ok) throw new Error(j.erro); return j; };
  const modelos = async (corpo) => { const x = await fetch('/api/modelos', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) }); const j = await x.json(); if (x.ok) setMod(j); else setErro(j.erro); };
  if (!r) return <><Topo usuario={{ ...usuario, papel: 'admin' }} admin /><main className="wrap"><p className="muted">{erro || 'Carregando…'}</p></main></>;
  const c = r.cotacao.valor;
  const hoje = r.dias.find(d => d.dia === ymd(new Date())) || { ok: 0, erro: 0, custo: 0 };
  const mes = r.usuarios.reduce((a, u) => a + u.custo_mes, 0), total = r.usuarios.reduce((a, u) => a + u.custo_total, 0);
  const totOk = r.usuarios.reduce((a, u) => a + u.total_ok, 0), totErro = r.usuarios.reduce((a, u) => a + u.total_erro, 0);
  const naoLidos = r.avisos.filter(a => !a.lido).length;
  const link = (cod) => `${location.origin}/entrar?convite=${cod}`;

  return (
    <>
      <Topo usuario={{ ...usuario, papel: 'admin' }} admin />
      <main className="wrap">
        <h1>Painel do administrador</h1>
        <p className="sub">Tudo o que acontece no Remodule: quem usa, quantas imagens, o custo real de cada uma (tokens informados pelo Google × preço) e o que falhou. Dólar a R$ {c.toFixed(2).replace('.', ',')} ({r.cotacao.fonte}).</p>
        {erro && <div className="erro">{erro}</div>}
        {naoLidos > 0 && <div className="aviso linha" style={{ marginBottom: 12 }}>{naoLidos} aviso{naoLidos > 1 ? 's' : ''} novo{naoLidos > 1 ? 's' : ''} (modelos, falhas). <button className="btn peq" onClick={() => setAba('modelos')}>Ver</button></div>}
        <div className="abas" style={{ maxWidth: 820, marginBottom: 16 }}>
          {[['resumo', 'Resumo'], ['uso', 'Uso e contabilidade'], ['imoveis', `Imóveis (${lotes.length})`], ['modelos', `Modelos${naoLidos ? ` (${naoLidos})` : ''}`], ['pessoas', 'Pessoas e convites']].map(([k, n]) => <button key={k} className={aba === k ? 'on' : ''} onClick={() => setAba(k)}>{n}</button>)}
        </div>

        {aba === 'resumo' && <>
          <div className="grade-num">
            <div className="num"><b>{hoje.ok}</b><span>imagens hoje · {brl(hoje.custo, c)}</span></div>
            <div className="num"><b>{brl(mes, c)}</b><span>gasto este mês (US$ {mes.toFixed(2)})</span></div>
            <div className="num"><b>{totOk}</b><span>imagens no total · {brl(total, c)}</span></div>
            <div className="num"><b>{totOk ? brl(total / totOk, c) : '—'}</b><span>custo médio por imagem</span></div>
            <div className="num"><b style={{ color: totErro ? 'var(--bad)' : undefined }}>{totErro}</b><span>falhas no total</span></div>
          </div>
          <div className="secao card"><h2>Por pessoa</h2><div className="tabela"><table>
            <thead><tr><th>Pessoa</th><th>Convite</th><th>Hoje</th><th>Imagens</th><th>Falhas</th><th>Mês</th><th>Total</th><th>Último uso</th><th></th></tr></thead>
            <tbody>{r.usuarios.map(u => <tr key={u.id}><td><b>{u.nome}</b>{u.papel === 'admin' && <> <span className="selo">admin</span></>}<div className="muted pequeno">{u.email}</div></td><td className="codigo">{u.convite || '—'}</td><td>{u.hoje}{u.papel !== 'admin' && ` / ${u.limite_dia}`}</td><td>{u.total_ok}</td><td>{u.total_erro}</td><td>{brl(u.custo_mes, c)}</td><td>{brl(u.custo_total, c)}</td><td>{data(u.ultima)}</td><td><button className="btn peq" onClick={() => verUso(u.id)}>Ver dias e horários</button></td></tr>)}</tbody>
          </table></div></div>
          <div className="secao card"><h2>Por modelo</h2><div className="tabela"><table>
            <thead><tr><th>Modelo</th><th>Ok</th><th>Falhas</th><th>Tempo médio</th><th>Custo médio/imagem</th><th>Total</th></tr></thead>
            <tbody>{r.porModelo.map(m => <tr key={m.modelo}><td>{m.modelo}</td><td>{m.ok}</td><td>{m.erro}</td><td>{Math.round(m.seg)} s</td><td>{brl(m.custo_medio, c)} <span className="muted">(US$ {m.custo_medio.toFixed(4)})</span></td><td>{brl(m.custo, c)}</td></tr>)}</tbody>
          </table></div></div>
          <div className="secao card"><h2>Últimos 30 dias</h2><div className="tabela"><table>
            <thead><tr><th>Dia</th><th>Imagens</th><th>Falhas</th><th>Custo</th></tr></thead>
            <tbody>{r.dias.map(d => <tr key={d.dia}><td>{d.dia.split('-').reverse().join('/')}</td><td>{d.ok}</td><td>{d.erro}</td><td>{brl(d.custo, c)} <span className="muted">(US$ {d.custo.toFixed(3)})</span></td></tr>)}</tbody>
          </table></div></div>
          <div className="secao card"><h2>Falhas recentes</h2>{!r.erros.length ? <p className="muted">Nenhuma falha.</p> : <div className="tabela"><table>
            <thead><tr><th>Quando</th><th>Quem</th><th>Modo</th><th>Modelo</th><th>Motivo</th></tr></thead>
            <tbody>{r.erros.map(e => <tr key={e.id}><td>{data(e.criado_em)}</td><td>{e.nome}</td><td>{e.modo}</td><td>{e.modelo || '—'}</td><td>{e.erro}</td></tr>)}</tbody>
          </table></div>}</div>
          <div className="secao card"><h2>Tabela de preço (US$ por 1 milhão de tokens)</h2>
            <p className="muted pequeno">O custo de cada imagem = tokens que o Google informa na resposta × estes preços. Ajuste se o Google mudar a tabela (preço padrão da família Nano Banana: entrada 1,50 · imagem gerada 30 · texto/raciocínio 7,50). Uma imagem 2K tem ~1.680 tokens de imagem ≈ US$ 0,05.</p>
            {precos && <div className="linha">
              {[['entrada', 'Entrada (foto + instrução)'], ['saidaImagem', 'Imagem gerada'], ['saidaTexto', 'Texto/raciocínio']].map(([k, n]) => <label key={k} className="campo">{n}<input type="number" step="0.01" min="0" value={precos[k]} onChange={e => setPrecos({ ...precos, [k]: e.target.value })} style={{ width: 150 }} /></label>)}
              <button className="btn" style={{ alignSelf: 'flex-end' }} onClick={async () => { try { await acao({ acao: 'precos', padrao: precos }); carregar(); } catch (e) { setErro(e.message); } }}>Salvar preços</button>
            </div>}
          </div>
        </>}

        {aba === 'uso' && <Uso usuarios={r.usuarios} inicial={usoDe} />}

        {aba === 'imoveis' && <>
          <p className="muted">Todos os imóveis de todas as pessoas, com as fotos e os resultados — para acompanhar se está saindo tudo certo.</p>
          {!lotes.length ? <p className="muted">Nenhum imóvel ainda.</p> : lotes.map(l => (
            <div key={l.id}>
              <div className="muted pequeno" style={{ marginTop: 18 }}>expira em {expiraEm(l.criado_em)} dia(s)</div>
              <Lote lote={l} cotacao={c} pendentes={{}} mostrarDono enfileirar={() => alert('Para tratar, abra o imóvel no seu Estúdio. Aqui é só acompanhamento.')} pincel={async () => { throw new Error('Use o Estúdio para editar.'); }} excluir={async (id) => { await fetch(`/api/lotes?id=${id}`, { method: 'DELETE' }); carregar(); }} />
            </div>
          ))}
        </>}

        {aba === 'modelos' && <>
          <div className="card"><h2>Modelos de imagem desta chave do Google</h2>
            {mod?.erro ? <div className="erro">{mod.erro}</div> : mod && <>
              <p className="muted pequeno">A lista é lida da sua chave do Google a cada 6 horas (última leitura: {data(mod.em)}). O mais novo vira o padrão sozinho; se um modelo falhar ou sumir, o app passa para o próximo e avisa aqui.</p>
              <div className="linha" style={{ marginBottom: 10 }}>
                <label className="campo">Modelo usado<select value={mod.fixo || ''} onChange={e => modelos({ fixo: e.target.value })}>
                  <option value="">Automático — sempre o mais novo</option>
                  {mod.lista.map(m => <option key={m.id} value={m.id}>{m.nome} ({m.id})</option>)}
                </select></label>
                <button className="btn" style={{ alignSelf: 'flex-end' }} onClick={() => modelos({ atualizar: true })}>Atualizar a lista agora</button>
                {Object.keys(mod.falhos || {}).length > 0 && <button className="btn" style={{ alignSelf: 'flex-end' }} onClick={() => modelos({ limparFalhas: true })}>Liberar modelos marcados como falhos</button>}
              </div>
              <div className="tabela"><table>
                <thead><tr><th>Modelo</th><th>Id</th><th>Situação</th></tr></thead>
                <tbody>{mod.lista.map((m, i) => <tr key={m.id}><td><b>{m.nome}</b><div className="muted pequeno">{m.descricao}</div></td><td className="pequeno">{m.id}</td>
                  <td>{m.id === mod.emUso ? <span className="selo">em uso</span> : mod.falhos?.[m.id] ? <span className="selo bad" title={mod.falhos[m.id].erro}>falhou {data(mod.falhos[m.id].em)}</span> : i === 0 ? <span className="selo">mais novo</span> : <span className="muted pequeno">reserva</span>}</td></tr>)}</tbody>
              </table></div>
            </>}
          </div>
          <div className="secao card"><div className="linha"><h2 style={{ margin: 0 }}>Avisos</h2><span className="espaco" />{naoLidos > 0 && <button className="btn peq" onClick={async () => { await acao({ acao: 'avisosLidos' }); carregar(); }}>Marcar como lidos</button>}</div>
            {!r.avisos.length ? <p className="muted">Nenhum aviso.</p> : <ul style={{ paddingLeft: 18 }}>{r.avisos.map(a => <li key={a.id} style={{ fontWeight: a.lido ? 400 : 700, marginBottom: 6 }}>{data(a.criado_em)} — {a.mensagem}</li>)}</ul>}
          </div>
        </>}

        {aba === 'pessoas' && <>
          <div className="card"><h2>Convidar alguém</h2>
            <p className="muted pequeno">Cada convite vale para uma conta. Mande o link para a pessoa; ela cria o login e a senha dela.</p>
            <div className="linha">
              <input type="text" value={nota} onChange={e => setNota(e.target.value)} placeholder="Para quem é (opcional)" aria-label="Para quem é o convite" />
              <button className="btn prim" onClick={async () => { try { const j = await acao({ acao: 'convite', nota }); setNovoConvite(j.codigo); setNota(''); carregar(); } catch (e) { setErro(e.message); } }}>Gerar convite</button>
            </div>
            {novoConvite && <div className="aviso" style={{ marginTop: 10 }}>Código <span className="codigo">{novoConvite}</span> · link: <a href={link(novoConvite)}>{link(novoConvite)}</a> <button className="btn peq" onClick={() => navigator.clipboard.writeText(link(novoConvite))}>Copiar link</button></div>}
            <div className="tabela secao"><table>
              <thead><tr><th>Código</th><th>Para</th><th>Criado</th><th>Usado por</th><th>Imagens</th><th>Gasto</th><th>Último uso</th><th></th></tr></thead>
              <tbody>{r.convites.map(v => <tr key={v.codigo}><td className="codigo">{v.codigo}</td><td>{v.nota || '—'}</td><td>{data(v.criado_em)}</td><td>{v.usado_nome ? `${v.usado_nome} (${data(v.usado_em)})` : <span className="muted">livre</span>}</td><td>{v.usado_por ? v.imagens : '—'}</td><td>{v.usado_por ? brl(v.custo, c) : '—'}</td><td>{v.usado_por ? data(v.ultima) : '—'}</td>
                <td>{v.usado_por ? <button className="btn peq" onClick={() => verUso(v.usado_por)}>Ver dias e horários</button> : <><button className="btn peq" onClick={() => navigator.clipboard.writeText(link(v.codigo))}>Copiar link</button> <button className="btn peq perigo" onClick={async () => { await acao({ acao: 'apagarConvite', codigo: v.codigo }); carregar(); }}>Apagar</button></>}</td></tr>)}</tbody>
            </table></div>
          </div>
          <div className="secao card"><h2>Pessoas</h2><div className="tabela"><table>
            <thead><tr><th>Pessoa</th><th>Limite por dia</th><th>Acesso</th><th>Desde</th></tr></thead>
            <tbody>{r.usuarios.map(u => <tr key={u.id}><td><b>{u.nome}</b><div className="muted pequeno">{u.email}</div></td>
              <td>{u.papel === 'admin' ? <span className="muted">sem limite</span> : <input type="number" min="0" defaultValue={u.limite_dia} style={{ width: 90 }} onBlur={async (e) => { if (+e.target.value !== u.limite_dia) { await acao({ acao: 'usuario', id: u.id, limite_dia: +e.target.value }); carregar(); } }} aria-label={`Limite de ${u.nome}`} />}</td>
              <td>{u.papel === 'admin' ? <span className="selo">admin</span> : <button className={`btn peq${u.ativo ? ' perigo' : ''}`} onClick={async () => { await acao({ acao: 'usuario', id: u.id, ativo: !u.ativo }); carregar(); }}>{u.ativo ? 'Desativar' : 'Reativar'}</button>}</td>
              <td>{data(u.criado_em)}</td></tr>)}</tbody>
          </table></div></div>
        </>}
      </main>
    </>
  );
}
