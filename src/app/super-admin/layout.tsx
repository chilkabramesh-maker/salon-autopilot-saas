import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Bravik Labs — Super-Admin Master HQ | Salon Autopilot OS',
  description:
    'Bravik Labs Multi-Tenant Master Control Panel, Client Pitch Engine & Subscription Manager.',
  openGraph: {
    title: 'Bravik Labs — Super-Admin Master HQ | Salon Autopilot OS',
    description:
      'Bravik Labs Multi-Tenant Master Control Panel, Client Pitch Engine & Subscription Manager.',
  },
};

export default function SuperAdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
