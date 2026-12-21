'use client';
import { useEffect, useRef, useState } from 'react';

export const MODO_NOME = { limpa: 'Limpa', repaginada: 'Repaginada', pincel: 'Pincel' };
export const FORMATOS = [['original', 'Original (mesma proporção)'], ['4:5', '4:5 · feed / carrossel'], ['1:1', '1:1 · quadrado'], ['9:16', '9:16 · stories / reels'], ['5:4', '5:4'], ['16:9', '16:9 · paisagem'], ['3:2', '3:2'], ['4:3', '4:3'], ['3:4', '3:4'], ['2:3', '2:3']];

export async function baixar(url, nome) {
  const r = await fetch(url);
  const b = await r.blob();
  const a = document.createElement('a');
  a.href = URL.createObjectURL(b); a.download = nome;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

function Modal({ children, fechar }) {
  useEffect(() => {
    const k = (e) => { if (e.key === 'Escape') fechar(); };
    window.addEventListener('keydown', k);
    document.documentElement.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', k); document.documentElement.style.overflow = ''; };
  }, [fechar]);
  return <div className="modal" onMouseDown={(e) => { if (e.target === e.currentTarget) fechar(); }} role="dialog" aria-modal="true">{children}</div>;
}

// before / after: drag the line (same framing); a result in another format is shown with an "original" toggle
export function Comparar({ antes, depois, titulo, mesmaProporcao, fechar }) {
  const [x, setX] = useState(50);
  const [verAntes, setVerAntes] = useState(false);
  const caixa = useRef(null);
  const mover = (cx) => { const r = caixa.current.getBoundingClientRect(); setX(Math.max(0, Math.min(100, ((cx - r.left) / r.width) * 100))); };
  return (
    <Modal fechar={fechar}>
      <div className="caixa">
        <div className="linha"><strong>{titulo}</strong><span className="espaco" />
          {!mesmaProporcao && <button className="btn peq" onClick={() => setVerAntes(v => !v)}>{verAntes ? 'Ver o resultado' : 'Ver a original'}</button>}
          <button className="btn peq" onClick={fechar}>Fechar ✕</button></div>
        {mesmaProporcao ? (
          <div className="comparar" ref={caixa} onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); mover(e.clientX); }} onPointerMove={(e) => { if (e.buttons) mover(e.clientX); }}>
            <img src={antes} alt="Antes" draggable={false} />
            <div className="depois" style={{ clipPath: `inset(0 0 0 ${x}%)` }}><img src={depois} alt="Depois" draggable={false} style={{ width: '100%', height: '100%' }} /></div>
            <div className="divisor" style={{ left: `calc(${x}% - 1px)` }} />
          </div>
        ) : <img src={verAntes ? antes : depois} alt="" style={{ maxWidth: '100%', maxHeight: '78vh', alignSelf: 'center' }} />}
        {mesmaProporcao && <p className="muted pequeno" style={{ margin: 0 }}>Arraste a linha: à esquerda a original, à direita o resultado.</p>}
      </div>
    </Modal>
  );
}

// brush: paint what should go away; only the painted area is changed
export function Pincel({ src, titulo, aplicar, fechar }) {
  const img = useRef(null), tela = useRef(null);
  const [tam, setTam] = useState(4);
  const [tracos, setTracos] = useState([]);
  const atual = useRef(null);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState('');
  const desenhar = (ts) => {
    const c = tela.current; if (!c) return;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, c.width, c.height);
    for (const t of ts) {
      ctx.strokeStyle = 'rgba(255,0,255,0.55)'; ctx.lineWidth = t.r; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath(); t.p.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); if (t.p.length === 1) ctx.lineTo(t.p[0][0] + 0.1, t.p[0][1]); ctx.stroke();
    }
  };
  useEffect(() => { desenhar(tracos); }, [tracos]);
  const carregou = () => { const c = tela.current, i = img.current; c.width = i.naturalWidth; c.height = i.naturalHeight; desenhar(tracos); };
  const ponto = (e) => { const r = tela.current.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * tela.current.width, ((e.clientY - r.top) / r.height) * tela.current.height]; };
  const raio = () => (tela.current?.width || 1000) * (tam / 100);
  function down(e) { e.currentTarget.setPointerCapture(e.pointerId); atual.current = { r: raio(), p: [ponto(e)] }; setTracos(t => [...t, atual.current]); }
  function move(e) { if (!atual.current || !e.buttons) return; atual.current.p.push(ponto(e)); desenhar([...tracos.slice(0, -1), atual.current]); }
  function up() { if (atual.current) { setTracos(t => [...t.slice(0, -1), { ...atual.current }]); atual.current = null; } }
  async function enviar() {
    if (!tracos.length) { setErro('Pinte por cima do que deve sair.'); return; }
    const c = tela.current, m = document.createElement('canvas');
    m.width = c.width; m.height = c.height;
    const ctx = m.getContext('2d');
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, m.width, m.height);
    for (const t of tracos) { ctx.strokeStyle = '#fff'; ctx.lineWidth = t.r * 1.15; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.beginPath(); t.p.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); if (t.p.length === 1) ctx.lineTo(t.p[0][0] + 0.1, t.p[0][1]); ctx.stroke(); }
    setEnviando(true); setErro('');
    try { await aplicar(m.toDataURL('image/png')); fechar(); }
    catch (err) { setErro(err.message); setEnviando(false); }
  }
  return (
    <Modal fechar={() => !enviando && fechar()}>
      <div className="caixa">
        <div className="linha"><strong>{titulo}</strong><span className="espaco" /><button className="btn peq" onClick={fechar} disabled={enviando}>Fechar ✕</button></div>
        <p className="muted pequeno" style={{ margin: 0 }}>Pinte por cima do que deve sair (móvel, objeto, marca d'água). Só a área pintada muda; o resto da foto fica idêntico.</p>
        <div className="pincel-area">
          <img ref={img} src={src} alt="" onLoad={carregou} draggable={false} />
          <canvas ref={tela} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} aria-label="Área para pintar" />
        </div>
        <div className="linha">
          <label className="linha pequeno">Tamanho do pincel <input type="range" min="1" max="12" step="0.5" value={tam} onChange={(e) => setTam(+e.target.value)} /></label>
          <button className="btn peq" onClick={() => setTracos(t => t.slice(0, -1))} disabled={!tracos.length || enviando}>↶ Desfazer traço</button>
          <button className="btn peq" onClick={() => setTracos([])} disabled={!tracos.length || enviando}>Limpar</button>
          <span className="espaco" />
          <button className="btn prim" onClick={enviar} disabled={enviando}>{enviando ? 'Removendo… (~30 s)' : 'Remover o que pintei'}</button>
        </div>
        {erro && <div className="erro">{erro}</div>}
      </div>
    </Modal>
  );
}
