import './globals.css';
import { Geist, Geist_Mono, Instrument_Serif } from 'next/font/google';

const sans = Geist({ subsets: ['latin'], variable: '--f-sans' });
const mono = Geist_Mono({ subsets: ['latin'], variable: '--f-mono' });
const serif = Instrument_Serif({ subsets: ['latin'], weight: '400', style: ['normal', 'italic'], variable: '--f-serif' });

export const metadata = {
  title: 'Remodule — tratamento de fotos de imóveis',
  description: 'Imagem limpa, repaginada e remoção de objetos com IA, em lote. Uma solução Mind Sculptor.'
};

export default function RootLayout({ children }) {
  return (
    <html lang="pt-BR" className={`${sans.variable} ${mono.variable} ${serif.variable}`}>
      <body>{children}</body>
    </html>
  );
}
