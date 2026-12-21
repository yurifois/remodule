'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import Lote from './Lote';
import { FORMATOS } from './Modais';

const SIMULTANEOS = 2;
const DIAS = 7;
export const expiraEm = (criado) => Math.max(0, Math.ceil((new Date(criado).getTime() + DIAS * 864e5 - Date.now()) / 864e5));

// shrinks a photo in the browser (≤ 2400 px, JPEG) so it uploads fast and fits the request limit
async function encolher(file) {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, 2400 / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise(r => c.toBlob(b => r(new File([b], file.name.replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg' })), 'image/jpeg', 0.9));
}

export function Topo({ usuario, usoHoje, limite, admin }) {
  return (
    <header className="topo"><div className="wrap">
      <a href="/estudio" className="marca" style={{ textDecoration: 'none', color: 'inherit' }}>Re<span>module</span></a>
      <span className="espaco" />
      {usoHoje != null && <span className="pill" title="Imagens geradas hoje / limite do dia">{usoHoje}{usuario.papel === 'admin' ? '' : ` / ${limite}`} hoje</span>}
      {usuario.papel === 'admin' && (admin ? <a className="btn peq" href="/estudio">Meus imóveis</a> : <a className="btn peq" href="/admin">Painel do administrador</a>)}
      <span className="muted pequeno">{usuario.nome}</span>
      <button className="btn peq" onClick={async () => { await fetch('/api/auth/sair', { method: 'POST' }); location.href = '/entrar'; }}>Sair</button>
    </div></header>
  );
}

function capa(l) {
  for (const f of l.fotos) { const g = [...f.geracoes].reverse().find(g => g.status === 'ok' && g.url_resultado); if (g) return g.url_resultado; }
  return l.fotos.find(f => !f.apagada)?.url_original || '';
}

export default function Estudio({ usuario }) {
  const [lotes, setLotes] = useState([]);
  const [info, setInfo] = useState({ usoHoje: 0, limite: usuario.limite, cotacao: 5.77 });
  const [carregando, setCarregando] = useState(true);
  const [aberto, setAberto] = useState(null);                 // the property (folder) being worked on
  const [nomeNovo, setNomeNovo] = useState('');
  const [opc, setOpc] = useState({ formato: 'original', limpa: true, repaginada: true });
  const [arquivos, setArquivos] = useState([]);
  const [envio, setEnvio] = useState(null);
  const [erro, setErro] = useState('');
  const [sobre, setSobre] = useState(false);
  const [pendentes, setPendentes] = useState({});
  const fila = useRef([]), rodando = useRef(0), contador = useRef(0);
  const input = useRef(null);

  const recarregar = useCallback(async () => {
    const r = await fetch('/api/lotes'); const j = await r.json();
    if (r.ok) { setLotes(j.lotes); setInfo({ usoHoje: j.usoHoje, limite: j.limite, cotacao: j.cotacao }); }
    setCarregando(false);
  }, []);
  useEffect(() => { recarregar(); }, [recarregar]);
  // the open property follows the address (?imovel=…), so the browser's back button works
  useEffect(() => {
    const ler = () => setAberto(new URLSearchParams(location.search).get('imovel'));
    ler(); window.addEventListener('popstate', ler);
    return () => window.removeEventListener('popstate', ler);
  }, []);
  const abrir = (id) => { history.pushState(null, '', id ? `/estudio?imovel=${id}` : '/estudio'); setAberto(id); setArquivos([]); setErro(''); window.scrollTo(0, 0); };

  const juntarGeracao = (fotoId, g) => setLotes(ls => ls.map(l => ({ ...l, fotos: l.fotos.map(f => f.id === fotoId ? { ...f, geracoes: [...f.geracoes, g] } : f) })));

  // the queue: at most 2 photos treated at the same time; it keeps going while you browse the other properties
  const tocar = useCallback(() => {
    while (rodando.current < SIMULTANEOS && fila.current.length) {
      const t = fila.current.shift();
      rodando.current++;
      setPendentes(p => ({ ...p, [t.chave]: { ...t, estado: 'gerando' } }));
      fetch('/api/tratar', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(t) })
        .then(async r => { const j = await r.json().catch(() => ({})); if (j.geracao) juntarGeracao(t.fotoId, j.geracao); else if (r.status === 502) await recarregar(); else setErro(j.erro || `Falhou (${r.status})`); })
        .catch(e => setErro(e.message))
        .finally(() => {
          rodando.current--;
          setPendentes(p => { const n = { ...p }; delete n[t.chave]; return n; });
          setInfo(i => ({ ...i, usoHoje: i.usoHoje + 1 }));
          tocar();
        });
    }
  }, [recarregar]);
  const enfileirar = useCallback((tarefas) => {
    for (const t of tarefas) {
      const item = { ...t, chave: `${t.fotoId}:${t.modo}:${t.formato}:${++contador.current}` };
      fila.current.push(item);
      setPendentes(p => ({ ...p, [item.chave]: { ...item, estado: 'fila' } }));
    }
    tocar();
  }, [tocar]);

  async function pincel(loteId, fotoId, baseGeracaoId, mascara) {
    const r = await fetch('/api/tratar', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ fotoId, modo: 'pincel', baseGeracaoId, mascara }) });
    const j = await r.json();
    if (!r.ok) throw new Error(j.erro || 'Não deu certo.');
    juntarGeracao(fotoId, j.geracao);
    setInfo(i => ({ ...i, usoHoje: i.usoHoje + 1 }));
  }
  async function excluir(id) {
    await fetch(`/api/lotes?id=${id}`, { method: 'DELETE' });
    setLotes(ls => ls.filter(l => l.id !== id));
    abrir(null);
  }
  async function criarImovel(e) {
    e.preventDefault();
    const nome = nomeNovo.trim();
    if (!nome) return;
    const r = await fetch('/api/lotes', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ nome }) });
    const j = await r.json();
    if (!r.ok) { setErro(j.erro || 'Não consegui criar o imóvel.'); return; }
    setLotes(ls => [{ ...j.lote, criado_em: new Date().toISOString(), fotos: [] }, ...ls]);
    setNomeNovo('');
    abrir(j.lote.id);
  }

  const imovel = lotes.find(l => l.id === aberto);
  function escolher(lista) {
    const vagas = 20 - (imovel?.fotos.length || 0);
    const imgs = [...lista].filter(f => /^image\//.test(f.type));
    setErro(imgs.length > vagas ? `Este imóvel aceita mais ${vagas} foto${vagas === 1 ? '' : 's'} (máximo 20) — fiquei com as primeiras.` : '');
    setArquivos(imgs.slice(0, Math.max(0, vagas)));
  }
  async function enviarETratar() {
    const modos = ['limpa', 'repaginada'].filter(m => opc[m]);
    if (!imovel || !arquivos.length) return;
    setErro('');
    setEnvio({ feito: 0, total: arquivos.length });
    const restante = [...arquivos];
    setArquivos([]);
    const subir = async (file) => {
      const fd = new FormData();
      fd.append('loteId', imovel.id);
      fd.append('arquivo', await encolher(file).catch(() => file));
      const r = await fetch('/api/fotos', { method: 'POST', body: fd });
      const j = await r.json().catch(() => ({}));
      setEnvio(e => e && { ...e, feito: e.feito + 1 });
      if (!r.ok) { setErro(`${file.name}: ${j.erro || 'falhou no envio'}`); return; }
      setLotes(ls => ls.map(l => l.id === imovel.id ? { ...l, fotos: [...l.fotos, j.foto] } : l));
      if (modos.length) enfileirar(modos.map(modo => ({ loteId: imovel.id, fotoId: j.foto.id, modo, formato: opc.formato })));
    };
    await Promise.all(Array.from({ length: 3 }, async () => { while (restante.length) await subir(restante.shift()); }));
    setEnvio(null);
  }
  const totalFila = Object.keys(pendentes).length;
  const estimativa = arquivos.length * ['limpa', 'repaginada'].filter(m => opc[m]).length;
  const reais = (n) => `R$ ${n.toFixed(2).replace('.', ',')}`;

  return (
    <>
      <Topo usuario={usuario} usoHoje={info.usoHoje} limite={info.limite} />
      <main className="wrap">
        {totalFila > 0 && <div className="aviso" style={{ marginTop: 14 }}>Tratando {totalFila} {totalFila > 1 ? 'imagens' : 'imagem'} (≈ 20–40 s cada, {SIMULTANEOS} por vez). Pode navegar entre os imóveis; só não feche esta aba.</div>}
        {erro && <div className="erro" style={{ marginTop: 12 }} role="alert">{erro}</div>}

        {!aberto && <>
          <h1>Meus imóveis</h1>
          <p className="sub">Cada imóvel é uma pasta: crie, envie até 20 fotos e trate. As pastas ficam <b>{DIAS} dias</b> no servidor e depois são apagadas sozinhas — baixe os resultados.</p>
          <form className="card linha" onSubmit={criarImovel}>
            <input type="text" value={nomeNovo} onChange={e => setNomeNovo(e.target.value)} placeholder="Nome do imóvel — ex.: Apto 302, Noroeste" aria-label="Nome do novo imóvel" style={{ flex: 1, minWidth: 220 }} maxLength={80} />
            <button className="btn prim" disabled={!nomeNovo.trim()}>+ Novo imóvel</button>
          </form>
          {carregando ? <p className="muted">Carregando…</p> : !lotes.length ? <p className="muted" style={{ marginTop: 24 }}>Nenhum imóvel ainda. Crie o primeiro acima.</p> : (
            <div className="pastas">
              {lotes.map(l => {
                const ok = l.fotos.flatMap(f => f.geracoes).filter(g => g.status === 'ok').length;
                const fila = Object.values(pendentes).filter(p => p.loteId === l.id).length;
                const dias = expiraEm(l.criado_em), c = capa(l);
                return (
                  <button key={l.id} className="pasta" onClick={() => abrir(l.id)}>
                    <div className="pasta-capa">{c ? <img src={c} alt="" /> : <span className="muted pequeno">sem fotos ainda</span>}</div>
                    <div className="pasta-txt">
                      <strong>{l.nome}</strong>
                      <span className="muted pequeno">{l.fotos.length} foto{l.fotos.length === 1 ? '' : 's'} · {ok} resultado{ok === 1 ? '' : 's'}{fila ? ` · ${fila} na fila` : ''}</span>
                      <span className={`selo${dias <= 1 ? ' bad' : dias <= 3 ? ' warn' : ''}`}>{dias === 0 ? 'expira hoje' : `expira em ${dias} dia${dias > 1 ? 's' : ''}`}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </>}

        {aberto && !imovel && !carregando && <p style={{ marginTop: 24 }}>Este imóvel não existe mais (expirou ou foi excluído). <a href="/estudio" onClick={(e) => { e.preventDefault(); abrir(null); }}>Voltar aos imóveis</a></p>}

        {imovel && <>
          <div className="linha" style={{ marginTop: 18 }}>
            <button className="btn peq" onClick={() => abrir(null)}>Voltar aos imóveis</button>
            <span className={`selo${expiraEm(imovel.criado_em) <= 1 ? ' bad' : ''}`}>{expiraEm(imovel.criado_em) === 0 ? 'expira hoje' : `expira em ${expiraEm(imovel.criado_em)} dias`}</span>
          </div>
          <h1>{imovel.nome}</h1>
          {imovel.fotos.length < 20 && (
            <div className="card novo">
              <div className={`solta${sobre ? ' sobre' : ''}`} onClick={() => input.current?.click()} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && input.current?.click()} role="button" tabIndex={0}
                onDragOver={(e) => { e.preventDefault(); setSobre(true); }} onDragLeave={() => setSobre(false)} onDrop={(e) => { e.preventDefault(); setSobre(false); escolher(e.dataTransfer.files); }}>
                <strong>{arquivos.length ? `${arquivos.length} foto${arquivos.length > 1 ? 's' : ''} escolhida${arquivos.length > 1 ? 's' : ''}` : 'Arraste as fotos do imóvel aqui'}</strong>
                <span className="muted pequeno">{arquivos.length ? arquivos.map(f => f.name).join(', ').slice(0, 160) : `ou clique para escolher · JPG, PNG ou WEBP · cabem mais ${20 - imovel.fotos.length}`}</span>
                <input ref={input} type="file" accept="image/*" multiple hidden onChange={(e) => { escolher(e.target.files); e.target.value = ''; }} />
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div className="linha">
                  <label className={`chip${opc.limpa ? ' on' : ''}`}><input type="checkbox" checked={opc.limpa} onChange={e => setOpc({ ...opc, limpa: e.target.checked })} />Imagem limpa</label>
                  <label className={`chip${opc.repaginada ? ' on' : ''}`}><input type="checkbox" checked={opc.repaginada} onChange={e => setOpc({ ...opc, repaginada: e.target.checked })} />Repaginada</label>
                </div>
                <label className="campo">Formato de entrega<select value={opc.formato} onChange={e => setOpc({ ...opc, formato: e.target.value })}>{FORMATOS.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select></label>
                <div className="linha">
                  <button className="btn prim" onClick={enviarETratar} disabled={!arquivos.length || !!envio}>{opc.limpa || opc.repaginada ? `Enviar e tratar ${arquivos.length || ''}` : 'Só enviar'}</button>
                  {estimativa > 0 && <span className="muted pequeno">{estimativa} {estimativa > 1 ? 'imagens' : 'imagem'} · ~{reais(estimativa * 0.0504 * info.cotacao)} estimado</span>}
                </div>
              </div>
            </div>
          )}
          {envio && <div className="card" style={{ marginTop: 12 }}><div className="pequeno">Enviando fotos… {envio.feito} de {envio.total}</div><div className="barra"><i style={{ width: `${(envio.feito / envio.total) * 100}%` }} /></div></div>}
          <Lote lote={imovel} cotacao={info.cotacao} pendentes={Object.fromEntries(Object.entries(pendentes).filter(([, v]) => v.loteId === imovel.id))} enfileirar={enfileirar} pincel={pincel} excluir={excluir} />
        </>}
      </main>
    </>
  );
}
