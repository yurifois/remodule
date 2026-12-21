'use client';
import { useState } from 'react';
import { Comparar, Pincel, baixar, MODO_NOME, FORMATOS } from './Modais';

const reais = (usd, cot) => `R$ ${(usd * cot).toFixed(2).replace('.', ',')}`;

export default function Lote({ lote, cotacao, pendentes, enfileirar, pincel, excluir, mostrarDono }) {
  const [ver, setVer] = useState(null);        // { antes, depois, titulo, mesma }
  const [pin, setPin] = useState(null);        // { foto, base (geracao|null) }
  const [outro, setOutro] = useState({ formato: '4:5', limpa: true, repaginada: false });
  const [zipando, setZipando] = useState(false);
  const gers = lote.fotos.flatMap(f => f.geracoes);
  const ok = gers.filter(g => g.status === 'ok');
  const custo = gers.reduce((a, g) => a + (g.custo_usd || 0), 0);
  const prontos = ok.filter(g => g.url_resultado);

  async function zip() {
    setZipando(true);
    try {
      const JSZip = (await import('jszip')).default;
      const z = new JSZip();
      for (const f of lote.fotos) for (const g of f.geracoes.filter(g => g.status === 'ok' && g.url_resultado)) {
        const b = await (await fetch(g.url_resultado)).blob();
        z.file(`${f.nome_arquivo}-${g.modo}${g.formato !== 'original' ? '-' + g.formato.replace(':', 'x') : ''}-${g.id.slice(0, 4)}.jpg`, b);
      }
      const blob = await z.generateAsync({ type: 'blob' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `${lote.nome.replace(/[\\/:*?"<>|]+/g, ' ')}.zip`; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    } finally { setZipando(false); }
  }
  function gerarOutro() {
    const modos = ['limpa', 'repaginada'].filter(m => outro[m]);
    enfileirar(lote.fotos.filter(f => !f.apagada).flatMap(f => modos.map(modo => ({ loteId: lote.id, fotoId: f.id, modo, formato: outro.formato }))));
  }

  return (
    <section className="card lote">
      <div className="lote-topo">
        <div>
          <h2>{lote.nome}</h2>
          <div className="muted pequeno">
            {mostrarDono && <><b>{lote.usuario_nome}</b> · </>}{new Date(lote.criado_em).toLocaleString('pt-BR')} · {lote.fotos.length} foto{lote.fotos.length === 1 ? '' : 's'} · {ok.length} resultado{ok.length === 1 ? '' : 's'} · custo real {reais(custo, cotacao)} (US$ {custo.toFixed(3)})
          </div>
        </div>
        <div className="linha">
          <button className="btn peq" onClick={zip} disabled={!prontos.length || zipando}>{zipando ? 'Montando .zip…' : `⤓ Baixar tudo (${prontos.length})`}</button>
          <button className="btn peq perigo" onClick={() => confirm('Excluir este imóvel, as fotos e os resultados dele?') && excluir(lote.id)}>Excluir</button>
        </div>
      </div>
      <div className="linha pequeno" style={{ marginBottom: 8 }}>
        <span className="muted">Gerar de novo em outro formato:</span>
        <select value={outro.formato} onChange={e => setOutro({ ...outro, formato: e.target.value })} aria-label="Formato">{FORMATOS.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select>
        <label className={`chip${outro.limpa ? ' on' : ''}`}><input type="checkbox" checked={outro.limpa} onChange={e => setOutro({ ...outro, limpa: e.target.checked })} />Limpa</label>
        <label className={`chip${outro.repaginada ? ' on' : ''}`}><input type="checkbox" checked={outro.repaginada} onChange={e => setOutro({ ...outro, repaginada: e.target.checked })} />Repaginada</label>
        <button className="btn peq" onClick={gerarOutro} disabled={!outro.limpa && !outro.repaginada}>Gerar</button>
      </div>
      {lote.fotos.map(f => {
        const fila = Object.entries(pendentes).filter(([k]) => k.startsWith(f.id + ':')).map(([k, v]) => ({ k, ...v }));
        return (
          <div className="foto-linha" key={f.id}>
            <div className="item">
              <div className="mini">
                {f.apagada ? <div className="vazio">Original apagada (7 dias)</div> : <img src={f.url_original} alt={f.nome_arquivo} onClick={() => setVer({ antes: f.url_original, depois: f.url_original, titulo: f.nome_arquivo, mesma: true })} />}
                <span className="tag">Original</span>
              </div>
              <div className="meta">{f.nome_arquivo} · {f.largura}×{f.altura}</div>
              {!f.apagada && <div className="acoes">
                <button className="btn peq" onClick={() => enfileirar([{ loteId: lote.id, fotoId: f.id, modo: 'limpa', formato: lote.formato }])}>+ Limpa</button>
                <button className="btn peq" onClick={() => enfileirar([{ loteId: lote.id, fotoId: f.id, modo: 'repaginada', formato: lote.formato }])}>+ Repaginada</button>
                <button className="btn peq" onClick={() => setPin({ foto: f, base: null })}>🖌 Pincel</button>
              </div>}
            </div>
            <div className="res">
              {[...f.geracoes].reverse().map(g => (
                <div className="item" key={g.id}>
                  <div className={`mini${g.status === 'erro' ? ' erro-g' : ''}`}>
                    {g.status === 'ok' && g.url_resultado ? <img src={g.url_resultado} alt={`${MODO_NOME[g.modo]} de ${f.nome_arquivo}`} onClick={() => setVer({ antes: f.url_original, depois: g.url_resultado, titulo: `${MODO_NOME[g.modo]} · ${f.nome_arquivo}`, mesma: g.formato === 'original' && !f.apagada })} />
                      : <div className="vazio">{g.status === 'erro' ? <span style={{ color: 'var(--bad)' }}>{g.erro}</span> : 'Arquivo apagado (7 dias)'}</div>}
                    <span className="tag">{MODO_NOME[g.modo]}{g.formato !== 'original' ? ` · ${g.formato}` : ''}</span>
                  </div>
                  <div className="meta">{g.modelo || '—'} · {g.segundos || 0}s · {reais(g.custo_usd || 0, cotacao)} · {(g.tokens_entrada || 0) + (g.tokens_imagem || 0) + (g.tokens_texto || 0)} tokens</div>
                  <div className="acoes">
                    {g.status === 'ok' && g.url_resultado && <button className="btn peq" onClick={() => baixar(g.url_resultado, `${f.nome_arquivo}-${g.modo}.jpg`)}>⤓ Baixar</button>}
                    {g.modo !== 'pincel' && !f.apagada && <button className="btn peq" onClick={() => enfileirar([{ loteId: lote.id, fotoId: f.id, modo: g.modo, formato: g.formato }])}>↻ Refazer</button>}
                    {g.status === 'ok' && g.url_resultado && <button className="btn peq" onClick={() => setPin({ foto: f, base: g })}>🖌 Pincel</button>}
                  </div>
                </div>
              ))}
              {fila.map(p => (
                <div className="item" key={p.k}>
                  <div className="mini"><div className="vazio"><div><div className="spin" />{p.estado === 'gerando' ? 'Tratando…' : 'Na fila'}<br />{MODO_NOME[p.modo]}{p.formato !== 'original' ? ` · ${p.formato}` : ''}</div></div></div>
                </div>
              ))}
            </div>
          </div>
        );
      })}
      {ver && <Comparar antes={ver.antes} depois={ver.depois} titulo={ver.titulo} mesmaProporcao={ver.mesma} fechar={() => setVer(null)} />}
      {pin && <Pincel src={pin.base ? pin.base.url_resultado : pin.foto.url_original} titulo={`Pincel · ${pin.foto.nome_arquivo}${pin.base ? ` (${MODO_NOME[pin.base.modo]})` : ' (original)'}`}
        aplicar={(mascara) => pincel(lote.id, pin.foto.id, pin.base?.id || null, mascara)} fechar={() => setPin(null)} />}
    </section>
  );
}
