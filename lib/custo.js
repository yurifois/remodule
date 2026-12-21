// Real cost of each generation: the token counts Google returns with the image × the price table (editable by the admin).
import { lerConfig, gravarConfig } from './db';

// US$ per 1 million tokens (Gemini API standard prices of the Nano Banana family, dec/2026)
export const PRECOS_PADRAO = { entrada: 1.5, saidaImagem: 30, saidaTexto: 7.5 };

export async function tabela(modelo) {
  const t = await lerConfig('precos', {});
  return { ...PRECOS_PADRAO, ...(t.padrao || {}), ...((t.porModelo || {})[modelo] || {}) };
}

export function tokensDe(uso = {}) {
  const det = uso.candidatesTokensDetails || [];
  const img = det.filter(d => /IMAGE/i.test(d.modality)).reduce((a, d) => a + (d.tokenCount || 0), 0);
  const txt = det.filter(d => !/IMAGE/i.test(d.modality)).reduce((a, d) => a + (d.tokenCount || 0), 0) + (uso.thoughtsTokenCount || 0);
  return { entrada: uso.promptTokenCount || 0, imagem: img || (det.length ? 0 : uso.candidatesTokenCount || 0), texto: txt };
}

export async function custoUSD(modelo, tk) {
  const p = await tabela(modelo);
  return (tk.entrada * p.entrada + tk.imagem * p.saidaImagem + tk.texto * p.saidaTexto) / 1e6;
}

// dollar → real: the day's rate (AwesomeAPI, Banco Central data), refreshed every 12 h
export async function cotacao() {
  const c = await lerConfig('cotacao', null);
  if (c && Date.now() - c.em < 12 * 3600 * 1000) return c;
  try {
    const r = await fetch('https://economia.awesomeapi.com.br/json/last/USD-BRL', { cache: 'no-store' });
    const j = await r.json();
    const valor = Number(j?.USDBRL?.bid);
    if (valor > 0) { const novo = { valor, em: Date.now(), fonte: 'AwesomeAPI (USD-BRL)' }; await gravarConfig('cotacao', novo); return novo; }
  } catch {}
  return c || { valor: 5.77, em: 0, fonte: 'valor de reserva (sem conexão com a cotação)' };
}
