import { NextRequest, NextResponse } from 'next/server';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const name = searchParams.get('name') || 'Salon Autopilot OS';
  const slug = searchParams.get('salon') || 'aura';
  const color = searchParams.get('color') || '#18181b';
  const logo = searchParams.get('pwa_icon') || searchParams.get('logo');
  const startUrl = `/?salon=${encodeURIComponent(slug)}&name=${encodeURIComponent(name)}`;

  const icons =
    logo && (logo.startsWith('https://') || logo.startsWith('data:image/'))
      ? [
          { src: logo, sizes: '192x192', type: logo.startsWith('data:image/png') ? 'image/png' : 'image/webp', purpose: 'any' },
          { src: logo, sizes: '512x512', type: logo.startsWith('data:image/png') ? 'image/png' : 'image/webp', purpose: 'any' },
        ]
      : [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
        ];

  return NextResponse.json(
    {
      name,
      short_name: name.slice(0, 14),
      description: `Official Mobile Booking & VIP Loyalty App for ${name}`,
      start_url: startUrl,
      display: 'standalone',
      background_color: '#faf8f3',
      theme_color: color,
      icons,
    },
    {
      headers: {
        'Content-Type': 'application/manifest+json',
        'Cache-Control': 'no-store',
      },
    }
  );
}
