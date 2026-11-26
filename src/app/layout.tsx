import type { Metadata, Viewport } from 'next';
import './globals.css';
import { DemoRoleSwitcher } from '@/components/DemoRoleSwitcher';

export const metadata: Metadata = {
  title: 'Aura Unisex Salon & Spa | Luxury Hair, Skin & Wellness Experience',
  description: 'Book haircuts, bridal styling, O3+ facials, Moroccan hair spa, and massage therapies at Aura Unisex Salon & Spa in Solapur, Maharashtra.',
  keywords: 'salon in solapur, hair spa, haircuts, bridal makeup solapur, salon booking',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  themeColor: '#a8293e',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="scroll-smooth">
      <head>
        <link rel="preconnect" href="https://images.unsplash.com" />
      </head>
      <body className="antialiased min-h-screen flex flex-col font-sans bg-stone-50 text-stone-900 selection:bg-amber-100 selection:text-amber-900">
        {children}
        <DemoRoleSwitcher />
      </body>
    </html>
  );
}
