// The treatment engine: "limpa" (empty room), "repaginada" (professional treatment, max fidelity),
// "pincel" (remove only what the user painted), in the chosen delivery format.
import sharp from 'sharp';
import { GoogleGenAI } from '@google/genai';
import { ordemDeUso, marcarFalho, erroDeModelo } from './modelos';
import { tokensDe, custoUSD } from './custo';

export const FORMATOS = ['original', '4:5', '1:1', '9:16', '5:4', '16:9', '3:2', '4:3', '3:4', '2:3'];
const RAZOES = { '1:1': 1, '2:3': 2 / 3, '3:2': 3 / 2, '3:4': 3 / 4, '4:3': 4 / 3, '4:5': 4 / 5, '5:4': 5 / 4, '9:16': 9 / 16, '16:9': 16 / 9, '21:9': 21 / 9 };
export function razaoMaisProxima(w, h) {
  const alvo = w / h;
  return Object.entries(RAZOES).reduce((m, [k, v]) => Math.abs(Math.log(v / alvo)) < Math.abs(Math.log(RAZOES[m] / alvo)) ? k : m, '3:2');
}

const FIM = 'Resultado fotorrealista, sem texto, sem logos, sem marcas d\'água.';
export const PROMPTS = {
  limpa: `Edite esta fotografia de imóvel para entregá-la VAZIA, só com a construção, pronta para anúncio.
VALE PARA TODA A FOTO: o ambiente principal E todos os outros cômodos que aparecem ao fundo, através de portas, passagens e vãos, e também o que aparece refletido em espelhos e vidros. Tudo deve ficar vazio da mesma forma.
REMOVA tudo o que não é construção (o que foi colocado depois, pelo morador):
- móveis soltos: sofás, poltronas, cadeiras, banquetas, mesas, camas e suas bases soltas, colchões, criados, cômodas, estantes soltas;
- tecidos e decoração: almofadas, mantas, tapetes, quadros, vasos, plantas, livros, objetos decorativos, utensílios, objetos pessoais, tripés e equipamentos;
- aparelhos: ar-condicionado (unidades split na parede — deixe a parede lisa e contínua), televisores (inclusive os fixados na parede ou em painéis — deixe o painel/parede liso), geladeira, máquina de lavar, micro-ondas, purificador de água, cafeteira, eletroportáteis;
- qualquer texto, marca ou logo sobreposto à foto.
MANTENHA EXATAMENTE o que é construído/fixo: paredes e revestimentos (painéis de madeira, pedras, pintura), piso, rodapés, teto e gesso, janelas, portas, cortinas e trilhos, espelhos fixos, marcenaria planejada fixa (armários embutidos, painéis, bancadas e prateleiras fixas — vazias), pia, torneiras, cooktop e forno embutidos, luminárias, spots, pendentes, fitas de LED, tomadas e interruptores.
Mesma câmera, mesma perspectiva, mesma iluminação, mesmas cores e materiais. Preencha as áreas liberadas com a continuação natural do piso e das paredes. Não invente nem acrescente nada. ${FIM}`,
  repaginada: `Trate esta fotografia de imóvel como um fotógrafo profissional de arquitetura, com MÁXIMA FIDELIDADE à foto original.
Melhore luz e exposição (sombras abertas, janelas sem estourar), balanço de branco neutro, cores naturais, nitidez e micro contraste, e corrija as linhas verticais para ficarem retas.
NÃO altere nada do ambiente: os mesmos móveis, objetos, materiais, piso, cores de parede, acabamentos e a posição de tudo. Não acrescente nem remova objetos.
Retire apenas qualquer texto, marca ou logo sobreposto à foto. ${FIM}`,
  pincel: `A IMAGEM 1 é uma fotografia de imóvel. A IMAGEM 2 é a mesma foto com uma marcação MAGENTA translúcida.
Devolva a IMAGEM 1 com TUDO o que está sob a marcação magenta removido (objetos, móveis, aparelhos, textos, marcas), reconstruindo no lugar a continuação natural do que está atrás: piso, parede, teto, janela, marcenaria fixa.
Fora da área marcada, a foto deve ficar IDÊNTICA à IMAGEM 1 — mesmo enquadramento, cores, luz e detalhes. Não deixe nenhum vestígio da cor magenta. ${FIM}`
};
const ENQUADRAR = (f) => `\nENQUADRAMENTO: entregue no formato ${f} (largura:altura). Não estique nem distorça nada: recomponha o enquadramento estendendo o próprio ambiente de forma coerente (mais teto e piso, ou mais das laterais) ou cortando bordas sem importância, mantendo o centro de interesse da foto.`;

const ai = () => {
  if (!process.env.GEMINI_API_KEY) throw new Error('Configure GEMINI_API_KEY nas variáveis de ambiente.');
  return new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
};

// several attempts are all paid: their token counts are added up
function somarUso(a = {}, b = {}) {
  const det = [...(a.candidatesTokensDetails || []), ...(b.candidatesTokensDetails || [])];
  return {
    promptTokenCount: (a.promptTokenCount || 0) + (b.promptTokenCount || 0),
    thoughtsTokenCount: (a.thoughtsTokenCount || 0) + (b.thoughtsTokenCount || 0),
    candidatesTokenCount: (a.candidatesTokenCount || 0) + (b.candidatesTokenCount || 0),
    candidatesTokensDetails: det
  };
}

async function chamar(modelo, parts, aspectRatio, somenteImagem = false) {
  const run = (comTamanho) => ai().models.generateContent({
    model: modelo,
    contents: [{ role: 'user', parts }],
    config: { responseModalities: somenteImagem ? ['IMAGE'] : ['TEXT', 'IMAGE'], imageConfig: comTamanho ? { aspectRatio, imageSize: '2K' } : { aspectRatio } }
  });
  let r;
  try { r = await run(true); }
  catch (e) { if (/imageSize|image_size/i.test(e.message || '')) r = await run(false); else throw e; }
  const cand = r?.candidates?.[0];
  const img = (cand?.content?.parts || []).find(p => p.inlineData);
  const uso = r?.usageMetadata || {};
  if (!img) {
    const motivo = cand?.finishReason || r?.promptFeedback?.blockReason || 'sem motivo informado';
    const bloqueio = /SAFETY|PROHIBITED|BLOCK/i.test(motivo);
    const fala = (cand?.content?.parts || []).map(p => p.text).filter(Boolean).join(' ').slice(0, 160);
    const err = new Error(bloqueio ? `O Google recusou esta foto (${motivo}). Tente o pincel só na área a remover, ou outra foto.` : `O modelo respondeu sem imagem (${motivo})${fala ? `: "${fala}"` : ''}.`);
    err.uso = uso; err.semImagem = true; err.bloqueio = bloqueio;
    throw err;
  }
  return { buffer: Buffer.from(img.inlineData.data, 'base64'), uso };
}

// tries the models in order; a model that is gone/broken is marked and the next one is used
async function gerarComModelos(parts, aspectRatio) {
  const ordem = await ordemDeUso();
  if (!ordem.length) throw new Error('Nenhum modelo de imagem disponível nesta chave do Google.');
  let ultimo, usoTotal = {};
  for (const modelo of ordem.slice(0, 3)) {
    for (let tentativa = 0; tentativa < 3; tentativa++) {
      try {
        // after an answer without image, ask again for the image only
        const out = await chamar(modelo, tentativa && ultimo?.semImagem ? [...parts, { text: 'Responda SOMENTE com a imagem editada, sem texto.' }] : parts, aspectRatio, !!(tentativa && ultimo?.semImagem));
        return { ...out, uso: somarUso(usoTotal, out.uso), modelo };
      }
      catch (e) {
        ultimo = e; e.modelo = modelo;
        usoTotal = somarUso(usoTotal, e.uso); e.uso = usoTotal;
        if (e.semImagem && !e.bloqueio && tentativa < 2) continue;                    // answered with text only: try again (paid attempts are added up)
        if (e.semImagem) throw e;                                                     // refused by Google: a problem of this photo, not of the model
        if (erroDeModelo(e.message)) { await marcarFalho(modelo, e.message); break; } // next model
        if (/429|500|502|503|504|overloaded|unavailable|deadline|timeout|fetch failed/i.test(e.message || '') && tentativa === 0) { await new Promise(r => setTimeout(r, 2500)); continue; }
        throw e;
      }
    }
  }
  throw ultimo;
}

// main entry: returns { jpeg, modelo, tokens, custo, segundos }
export async function tratar({ base, modo, formato = 'original', mascara = null }) {
  const t0 = Date.now();
  const meta = await sharp(base).metadata();
  const w = meta.width, h = meta.height;
  const fmt = formato === 'original' ? razaoMaisProxima(w, h) : formato;
  const entrada = await sharp(base).rotate().jpeg({ quality: 92 }).toBuffer();
  let parts;
  if (modo === 'pincel') {
    if (!mascara) throw new Error('Pinte a área a remover.');
    const m = await sharp(mascara).resize(w, h, { fit: 'fill' }).greyscale().toBuffer();
    const magenta = await sharp({ create: { width: w, height: h, channels: 3, background: '#FF00FF' } }).joinChannel(await sharp(m).linear(0.6, 0).toBuffer()).png().toBuffer();
    const guia = await sharp(entrada).composite([{ input: magenta }]).jpeg({ quality: 90 }).toBuffer();
    parts = [{ text: PROMPTS.pincel }, { inlineData: { mimeType: 'image/jpeg', data: entrada.toString('base64') } }, { inlineData: { mimeType: 'image/jpeg', data: guia.toString('base64') } }];
  } else {
    parts = [{ text: PROMPTS[modo] + (formato !== 'original' ? ENQUADRAR(formato) : '') }, { inlineData: { mimeType: 'image/jpeg', data: entrada.toString('base64') } }];
  }
  let { buffer, uso, modelo } = await gerarComModelos(parts, modo === 'pincel' ? razaoMaisProxima(w, h) : fmt);
  let saida;
  if (modo === 'pincel') {
    // outside the painted area the photo stays exactly the original: the result only fills the mask (soft edge)
    const res = await sharp(buffer).resize(w, h, { fit: 'fill' }).toBuffer();
    const alpha = await sharp(mascara).resize(w, h, { fit: 'fill' }).greyscale().blur(6).toBuffer();
    const recorte = await sharp(res).removeAlpha().joinChannel(alpha).png().toBuffer();
    saida = await sharp(entrada).composite([{ input: recorte }]).jpeg({ quality: 92 }).toBuffer();
  } else saida = await sharp(buffer).jpeg({ quality: 92 }).toBuffer();
  const tokens = tokensDe(uso);
  return { jpeg: saida, modelo, tokens, custo: await custoUSD(modelo, tokens), segundos: Math.round((Date.now() - t0) / 1000) };
}
