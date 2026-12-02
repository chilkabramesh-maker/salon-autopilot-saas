import React from 'react';
import type { Metadata } from 'next';
import { getSalonDataStrict } from '@/lib/storage';
import { normalizeSalon } from '@/lib/normalize';
import { SalonInactiveScreen } from '@/components/SalonInactiveScreen';
import AdminClient from './AdminClient';

interface AdminPageProps {
  searchParams?: {
    salon?: string;
    name?: string;
    city?: string;
    logo?: string;
    chairs?: string;
    color?: string;
    wa?: string;
    bmwa?: string;
    maps?: string;
  };
}

export async function generateMetadata({ searchParams }: AdminPageProps): Promise<Metadata> {
  const hasExplicitSalon = Boolean(searchParams?.name || searchParams?.salon);
  if (!hasExplicitSalon) {
    const title = 'Bravik Labs | Salon Autopilot Operating System';
    const description =
      'All-in-one white-label salon booking website, live chair floor radar, and automated WhatsApp loyalty system powered by Bravik Labs.';
    return {
      title,
      description,
      openGraph: { title, description },
      twitter: { card: 'summary', title, description },
    };
  }

  const salonSlug = searchParams?.salon?.toLowerCase() || 'aura';
  const fallbackParams = searchParams?.name
    ? { name: searchParams.name, city: searchParams.city, logo: searchParams.logo }
    : undefined;
  const strictRes = await getSalonDataStrict(salonSlug, fallbackParams);
  if (strictRes.inactive || !strictRes.salon) {
    return {
      title: 'Salon Portal Inactive | Bravik Labs',
      description: 'This salon portal is inactive or has been removed.',
    };
  }
  const resolved = normalizeSalon(strictRes.salon);
  const displayName = searchParams?.name || resolved.name;

  const title = `${displayName} — Owner Command Portal | Bravik Labs`;
  const description = `Official Salon Autopilot Owner Dashboard & Branch Control Portal for ${displayName}. Powered by Bravik Labs.`;

  return {
    title,
    description,
    openGraph: { title, description },
    twitter: { card: 'summary', title, description },
  };
}

export default async function AdminPage({ searchParams }: AdminPageProps) {
  const salonSlug = searchParams?.salon?.toLowerCase() || 'aura';
  const fallbackParams = searchParams?.name
    ? { name: searchParams.name, city: searchParams.city, logo: searchParams.logo }
    : undefined;
  const strictRes = await getSalonDataStrict(salonSlug, fallbackParams);
  if (strictRes.inactive || !strictRes.salon) {
    return <SalonInactiveScreen slug={salonSlug} />;
  }

  return <AdminClient />;
}
