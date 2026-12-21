# Remodule

Tratamento de fotos de imóveis com IA (Google Nano Banana):

- **Imagem limpa** — tira móveis, objetos, aparelhos (ar-condicionado, TV, eletrodomésticos) e marcas d'água; fica só a construção.
- **Repaginada** — luz, cor, nitidez e linhas retas, com máxima fidelidade (nada do ambiente muda).
- **Pincel** — pinte o que deve sair; só a área pintada é alterada.
- **Formato de entrega** — original, 4:5, 1:1, 9:16, 5:4, 16:9…
- **Imóveis = pastas** com até 20 fotos; apagadas sozinhas em 7 dias.
- **Login por convite**; o administrador vê tudo: pessoas, imagens, custo real (tokens informados pelo Google × preço), falhas e modelos.
- **Modelos sempre atualizados**: a lista vem da própria chave do Google (a cada 6 h); o mais novo vira o padrão e, se um modelo falha ou some, o próximo assume e o administrador é avisado.

## Rodar no computador

```bash
npm install
# .env.local com GEMINI_API_KEY e AUTH_SECRET (32+ caracteres)
npm run build && npm start   # http://localhost:3400
```

Sem `DATABASE_URL` o app usa um banco embutido em `.data/db`; sem `BLOB_READ_WRITE_TOKEN` os arquivos ficam em `.data/arquivos`.
O **primeiro cadastro vira o administrador**; os seguintes precisam de um código de convite gerado no painel.

## Publicar na Vercel

1. Importe o repositório na Vercel (framework: Next.js).
2. Em **Storage**, crie um **Postgres (Neon)** e um **Blob** e conecte ao projeto (isso cria `DATABASE_URL` e `BLOB_READ_WRITE_TOKEN`).
3. Em **Settings → Environment Variables**, adicione:
   - `GEMINI_API_KEY` — a chave do Google AI Studio;
   - (opcional) `AUTH_SECRET` — se não existir, o app cria uma sozinho e guarda no banco;
   - (opcional) `CRON_SECRET` — protege a chamada da limpeza diária.
4. Faça o deploy, abra o site e crie a primeira conta (a do administrador).

A limpeza de 7 dias roda todo dia às 06:00 UTC (`vercel.json`).
