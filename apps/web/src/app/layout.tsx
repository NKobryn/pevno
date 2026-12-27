import type { Metadata, Viewport } from 'next';
import { Golos_Text, Unbounded } from 'next/font/google';
import './globals.css';

const golos = Golos_Text({
  variable: '--font-golos',
  subsets: ['latin', 'cyrillic'],
});

const unbounded = Unbounded({
  variable: '--font-unbounded',
  subsets: ['latin', 'cyrillic'],
});

export const metadata: Metadata = {
  title: { default: 'Певно: вікторина на впевненість', template: '%s | Певно' },
  description:
    'Вікторина наживо, де ставиш на свою впевненість. Після гри видно, що ти знаєш, а що лише здавалося.',
};

export const viewport: Viewport = { themeColor: '#0b5a45' };

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="uk" className={`${golos.variable} ${unbounded.variable}`}>
      <body className="font-sans">{children}</body>
    </html>
  );
}
