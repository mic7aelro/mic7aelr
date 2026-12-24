import type { Metadata } from 'next';
import { preload } from 'react-dom';
import './fonts.css';
import './globals.css';
import { SmoothScroll } from '@/components/SmoothScroll';

// The first screen uses these files, so the browser loads them early.
const FONT_FILES = [
  '/fonts/cormorant-garamond-latin.woff2',
  '/fonts/cormorant-garamond-italic-latin.woff2',
  '/fonts/dm-sans-latin.woff2',
];

export const metadata: Metadata = {
  title: 'Michael Rodriguez | Software Engineer',
  description: 'Portfolio of Michael Rodriguez, software engineer building precise, purposeful digital experiences.',
  openGraph: {
    title: 'Michael Rodriguez | Software Engineer',
    description: 'Portfolio of Michael Rodriguez, software engineer.',
    type: 'website',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  for (const file of FONT_FILES) {
    preload(file, { as: 'font', type: 'font/woff2', crossOrigin: 'anonymous' });
  }

  return (
    <html lang="en" data-theme="dark" suppressHydrationWarning>
      <head>
        <meta id="site-theme-color" name="theme-color" content="#000000" />
        <script
          dangerouslySetInnerHTML={{
            __html: `try{const saved=localStorage.getItem('site-theme');const theme=saved==='light'||saved==='dark'?saved:'dark';document.documentElement.dataset.theme=theme;document.documentElement.style.colorScheme=theme;document.querySelector('#site-theme-color')?.setAttribute('content',theme==='light'?'#ffffff':'#000000')}catch{}`,
          }}
        />
      </head>
      <body>
        <SmoothScroll>{children}</SmoothScroll>
      </body>
    </html>
  );
}
