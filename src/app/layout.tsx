import type { Metadata, Viewport } from 'next';
import './globals.css';
import { DemoRoleSwitcher } from '@/components/DemoRoleSwitcher';
import { ThemeProvider } from '@/components/ThemeProvider';

export const metadata: Metadata = {
  title: 'Bravik Labs | Salon Autopilot Operating System',
  description:
    'All-in-one white-label salon booking website, live chair floor radar, and automated WhatsApp loyalty system powered by Bravik Labs.',
  keywords: 'Bravik Labs, Salon Autopilot, salon booking software, salon CRM, WhatsApp loyalty',
  openGraph: {
    title: 'Bravik Labs | Salon Autopilot Operating System',
    description:
      'All-in-one white-label salon booking website, live chair floor radar, and automated WhatsApp loyalty system powered by Bravik Labs.',
  },
  twitter: {
    card: 'summary',
    title: 'Bravik Labs | Salon Autopilot Operating System',
    description:
      'All-in-one white-label salon booking website, live chair floor radar, and automated WhatsApp loyalty system powered by Bravik Labs.',
  },
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'SalonOS',
  },
  icons: {
    icon: '/icon-192.png',
    apple: '/apple-touch-icon.png',
  },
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
      <body className="antialiased min-h-screen flex flex-col font-sans bg-stone-50 dark:bg-slate-950 text-stone-900 dark:text-slate-100 selection:bg-amber-100 selection:text-amber-900 transition-colors">
        <ThemeProvider>
          {children}
          <DemoRoleSwitcher />
        </ThemeProvider>
      </body>
    </html>
  );
}
