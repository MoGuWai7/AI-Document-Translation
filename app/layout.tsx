/**
 * Root layout — global font loading, metadata, and HTML shell.
 * Sets lang="ko" for Korean-primary content and robots noindex/nofollow
 * since this is an internal tool not intended for search engine indexing.
 */

import type { Metadata } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import './globals.css';

const geistSans = Geist({ variable: '--font-geist-sans', subsets: ['latin'] });
const geistMono = Geist_Mono({ variable: '--font-geist-mono', subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'AI Document Translation',
  description: 'PDF 영어 문서를 한국어로 번역하는 웹툴',
  openGraph: {
    title: 'AI Document Translation',
    description: 'PDF 영어 문서를 한국어로 번역하는 웹툴',
    type: 'website',
  },
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ko" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
