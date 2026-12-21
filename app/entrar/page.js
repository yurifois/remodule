'use client';
import { useEffect, useState } from 'react';

export default function Entrar() {
  const [aba, setAba] = useState('entrar');
  const [primeiro, setPrimeiro] = useState(false);
  const [f, setF] = useState({ nome: '', email: '', senha: '', convite: '' });
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);
  useEffect(() => {
    fetch('/api/auth/estado').then(r => r.json()).then(j => { if (j.primeiroAcesso) { setPrimeiro(true); setAba('cadastrar'); } }).catch(() => {});
    const c = new URLSearchParams(location.search).get('convite');
    if (c) { setAba('cadastrar'); setF(x => ({ ...x, convite: c })); }
  }, []);
  const mudar = (k) => (e) => setF({ ...f, [k]: e.target.value });
  async function enviar(e) {
    e.preventDefault();
    setErro(''); setEnviando(true);
    try {
      const r = await fetch(`/api/auth/${aba}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(f) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.erro || 'Não deu certo.');
      location.href = '/estudio';
    } catch (err) { setErro(err.message); setEnviando(false); }
  }
  return (
    <main className="entrar">
      <form className="card" onSubmit={enviar}>
        <div className="marca" style={{ fontSize: '1.6rem' }}>Re<span>module</span></div>
        <div className="assinatura">uma solução Mind Sculptor</div>
        <p className="muted" style={{ margin: 0 }}>Tratamento de fotos de imóveis: imagem limpa, repaginada e remoção de objetos.</p>
        {!primeiro && (
          <div className="abas" role="tablist">
            <button type="button" role="tab" aria-selected={aba === 'entrar'} className={aba === 'entrar' ? 'on' : ''} onClick={() => setAba('entrar')}>Entrar</button>
            <button type="button" role="tab" aria-selected={aba === 'cadastrar'} className={aba === 'cadastrar' ? 'on' : ''} onClick={() => setAba('cadastrar')}>Criar conta</button>
          </div>
        )}
        {primeiro && <div className="aviso">Primeiro acesso: esta conta será a do <b>administrador</b>.</div>}
        {aba === 'cadastrar' && <label className="campo">Nome<input type="text" value={f.nome} onChange={mudar('nome')} required autoComplete="name" /></label>}
        <label className="campo">E-mail<input type="email" value={f.email} onChange={mudar('email')} required autoComplete="email" /></label>
        <label className="campo">Senha<input type="password" value={f.senha} onChange={mudar('senha')} required minLength={aba === 'cadastrar' ? 8 : 1} autoComplete={aba === 'cadastrar' ? 'new-password' : 'current-password'} /></label>
        {aba === 'cadastrar' && !primeiro && <label className="campo">Código de convite<input type="text" value={f.convite} onChange={mudar('convite')} required placeholder="Ex.: K7Q2MX" style={{ textTransform: 'uppercase' }} /></label>}
        {erro && <div className="erro" role="alert">{erro}</div>}
        <button className="btn prim" disabled={enviando}>{enviando ? 'Aguarde…' : aba === 'entrar' ? 'Entrar' : 'Criar conta'}</button>
      </form>
    </main>
  );
}
