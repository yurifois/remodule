import './globals.css';

export const metadata = {
  title: 'Remodule — tratamento de fotos de imóveis',
  description: 'Imagem limpa, repaginada e remoção de objetos com IA, em lote.'
};

export default function RootLayout({ children }) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
