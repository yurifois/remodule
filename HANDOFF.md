# Remodule — documento de passagem (21/12/2026)

> Para continuar numa sessão nova: "continua o Remodule pelo E:\Projetos\Remodule\HANDOFF.md".
> Fale com o Yuri em português do Brasil, direto e simples (ele não é programador).

## O que é
App web da Mind Sculptor (agência do Yuri) para **tratar fotos de imóveis com IA (Google Nano Banana)**:
- **Imagem limpa**: tira móveis, objetos, aparelhos (ar-condicionado, TV, geladeira, máquina…) e marca d'água; deixa só a construção (paredes, piso, janelas, cortinas, marcenaria fixa, luminárias). Vale também para cômodos ao fundo e reflexos.
- **Repaginada**: luz, cor, nitidez e verticais, com máxima fidelidade (nada do ambiente muda, sem trocar acabamento).
- **Pincel**: o usuário pinta o que deve sair; só a área pintada muda.
- **Formato de entrega**: original, 4:5, 1:1, 9:16, 5:4, 16:9… (a IA reenquadra estendendo o ambiente).
- **Imóveis = pastas** (até 20 fotos), apagadas sozinhas em **7 dias** (cron diário).
- **Login por convite**; o 1º cadastro vira **administrador** (o Yuri). Um amigo dele vai testar.
- **Painel do administrador**: pessoas, imagens, **custo real por imagem** (tokens do `usageMetadata` × tabela editável; dólar ao vivo pela AwesomeAPI), falhas com motivo, modelos e avisos, convites, limite por dia (padrão 100).
- **Modelos sempre atualizados**: lê `models.list` da própria chave a cada 6 h; o mais novo vira padrão; modelo que falha/some é pulado por 24 h com aviso no painel.

As fotos de teste e as do uso real são do Yuri ou de clientes dele: **pode remover marca d'água**.

## Onde está
- Código: `E:\Projetos\Remodule` (WSL: `/mnt/e/Projetos/Remodule`). Regra do Yuri: projetos no **E:**, nunca no C:.
- GitHub: **github.com/yurifois/remodule**, branch `main`, último commit `3d88e77`.
  - **Push pelo Git do Windows** (Git Bash), que tem o Credential Manager. O WSL não tem credencial do GitHub.
- Vercel: time `team_9O8GtSV1OMhK67NA0bg832VS` (slug `yurifois-gmailcoms-projects`), projeto **remodule** `prj_2AcvxA6uB7rxto6Zh8y8enAaQzNm`, ligado ao GitHub (push em `main` publica). Conector **Vercel** do Claude está ligado na conta.
  - Blob **remodule-fotos** (`store_WluzT5yOYIDA4ejj`, região gru1, público) **já conectado** → `BLOB_READ_WRITE_TOKEN` existe.
- Testes de modelo: `E:\Projetos\Remodule\testes` (originais, resultados, resultados-v2, folhas comparativas).

## O que FALTA (nesta ordem)
1. ~~Banco Neon~~ **feito** (21/12): `DATABASE_URL` existe no projeto (store `store_25Iue0Ube0n80rXP`).
2. **Yuri** (decidiu 21/12 usar a **mesma chave do Enhancer**, não criar nova; ela está em `E:\Projetos\Remodule\.env.local`): **feito** (21/12): `GEMINI_API_KEY` salva só em **Production** (Preview não tem; só importa se um dia usarmos deploys de preview). Redeploy com a chave: `dpl_7ribLJ4WY13K6PJvsuaNWwkLu1Ct`, READY, em remodule.vercel.app. **O Claude não digita chaves em serviços**.
3. ~~Primeiro deploy~~ **feito** (21/12): `dpl_8zTsH1gdJPk7ZGb9xpJvCkFSsgb2`, READY, no ar em **https://remodule.vercel.app** (tela de entrada mostra "Primeiro acesso → administrador", então o banco responde). Depois que a `GEMINI_API_KEY` entrar, **refazer o deploy** (variável nova só vale em deploy novo): `create_deployment` com `deploymentId` do último, ou um push em `main`. Na API, o 1º deploy pediu `projectSettings: {framework: "nextjs"}`.
4. **Yuri**: abrir o site e criar a conta dele primeiro (vira admin); gerar convite no painel e mandar ao amigo.
5. Conferir juntos online: login, enviar foto, tratar, pincel, zip, painel com custo.

`AUTH_SECRET` e `CRON_SECRET` são **opcionais** (sem AUTH_SECRET o app gera uma e guarda no banco, tabela `config`, chave `auth_secret`).

## Como o código está organizado
Next.js 16.5 (App Router), JavaScript puro, sem Tailwind.
- `lib/db.js` — Neon se houver `DATABASE_URL`; senão PGlite embutido em `.data/db`. Tabelas: usuarios, convites, lotes (= imóveis), fotos, geracoes, avisos, config.
- `lib/storage.js` — Vercel Blob se houver `BLOB_READ_WRITE_TOKEN`; senão `.data/arquivos` servido por `/api/arquivo/...`.
- `lib/auth.js` — e-mail + senha (bcrypt), cookie JWT de 7 dias.
- `lib/modelos.js` — lista, ranking (nano-banana-N > gemini-N; preview/lite/pro um pouco abaixo), troca automática e avisos.
- `lib/custo.js` — custo real e cotação do dólar.
- `lib/tratar.js` — prompts (limpa/repaginada/pincel), formato, composição do pincel só na máscara, novas tentativas quando o modelo responde sem imagem (custos somados).
- Rotas em `app/api/*`; telas `app/entrar`, `app/estudio` (componente `components/Estudio.js` + `Lote.js` + `Modais.js`), `app/admin` (`components/Painel.js`).
- Visual: **identidade do site mindsculptor.com.br** — grafite, texto #F3F2EF, laranja #FF7A1C, botões em pílula cromada, Geist / Geist Mono / Instrument Serif (via `next/font`). Sem emojis na interface.

## Rodar localmente
- `.env.local` já existe (chave copiada do app antigo + AUTH_SECRET). Não vai para o Git.
- `npx next build` e depois o preview **"remodule"** do launch.json (porta 3400, roda `next start`: refazer o build a cada mudança).
- Conta de teste **só local**: `.data/credenciais-teste.json` (é admin no banco local). Há um imóvel de teste "Teste — Apto Roberto Gomes".

## O que já foi medido
- Nano Banana 3 (`gemini-nano-banana-3`): 10/10 nos testes, 20–35 s por foto. O 2.1 recusou 2 de 10 (IMAGE_SAFETY).
- Custo real no app: repaginada **R$ 0,34**; limpa 4:5 **R$ 0,41** (incluiu uma nova tentativa). Preço de tabela ~US$ 0,05 por imagem 2K + "pensamento" do modelo.
- Às vezes o modelo responde só com texto (finishReason STOP): já tratado com nova tentativa pedindo só a imagem.

## Contabilidade (feito 21/12, ainda NÃO publicado até o Yuri aprovar)
- Painel → aba **Uso e contabilidade** (`components/Uso.js`, rota `app/api/admin/uso`): cada imagem com dia, hora (Brasília), pessoa, convite, imóvel, foto, tipo, situação e custo; subtotal por dia; filtros por pessoa e período; **Baixar planilha** (CSV com `;` e vírgula decimal, abre no Excel).
- Convites mostram imagens, gasto e último uso de quem usou o convite; "Por pessoa" mostra o convite e o botão "Ver dias e horários".
- `geracoes` ganhou `lote_nome`, `arquivo` e `cotacao` (dólar do dia), para a contabilidade sobreviver à limpeza de 7 dias. Registros antigos usam o dólar de hoje.
- "Hoje", "mês" e dias agora contam no horário de Brasília (`FUSO`, `INICIO_HOJE`, `INICIO_MES` em `lib/db.js`); antes era UTC.
- Testar local: o Node do Windows não roda este `node_modules` (instalado no WSL). Usar `wsl.exe -d Ubuntu -- bash /mnt/e/Projetos/Remodule/.data/build.sh` e `.data/start.sh` (porta 3401; a 3400 estava ocupada por um servidor antigo). No banco local há um convite de teste W6HKZ6 usado por "Amigo Teste".

## Pontos em aberto / ideias
- Limpa 4:5 deixou uma TV embutida num painel; o prompt foi reforçado, mas ainda não foi testado de novo.
- Yuri ofereceu mandar a **logo da Mind Sculptor** (PNG/SVG) para pôr no topo e no login.
- Depois que o piloto estiver aprovado: levar o motor (prompts, catálogo de modelos, custo real) para o app antigo (Enhancer Fotos / Designer Yuri, em WSL `/home/yuri/procts/enhancer fotos`), que ainda usa `gemini-nano-banana-2.1`.
