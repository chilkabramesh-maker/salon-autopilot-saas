import React from 'react';
import type { Metadata } from 'next';
import { SalonApp } from '@/components/SalonApp';
import { SalonInactiveScreen } from '@/components/SalonInactiveScreen';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { mockStore } from '@/lib/mockStore';
import { getSalonDataStrict } from '@/lib/storage';
import { normalizeSalon, sanitizePublicSalon } from '@/lib/normalize';

interface PageProps {
  searchParams?: {
    salon?: string;
    chair?: string;
    bookingId?: string;
    mode?: string;
    name?: string;
    city?: string;
    chairs?: string;
    color?: string;
    wa?: string;
    bmwa?: string;
    maps?: string;
    logo?: string;
  };
}

export async function generateMetadata({ searchParams }: PageProps): Promise<Metadata> {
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
    ? {
        name: searchParams.name,
        city: searchParams.city,
        logo: searchParams.logo,
      }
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
  const displayCity = searchParams?.city || resolved.city;

  const title = `${displayName} | Online Booking & VIP Rewards`;
  const description = `Book salon & spa appointments online in 10 seconds at ${displayName}${
    displayCity ? ` in ${displayCity}` : ''
  }. Powered by Bravik Labs.`;

  return {
    title,
    description,
    openGraph: { title, description },
    twitter: { card: 'summary', title, description },
  };
}

export default async function Home({ searchParams }: PageProps) {
  const salonSlug = searchParams?.salon?.toLowerCase() || 'aura';
  const chairNumber = searchParams?.chair ? parseInt(searchParams.chair as string, 10) : undefined;
  const mode = (searchParams as Record<string, string | undefined>)?.mode?.toLowerCase();

  const fallbackParams = searchParams?.name
    ? {
        name: searchParams.name,
        city: searchParams.city,
        chairs: searchParams.chairs ? parseInt(searchParams.chairs, 10) : undefined,
        color: searchParams.color,
        wa: searchParams.wa,
        bmwa: searchParams.bmwa,
        maps: searchParams.maps,
        logo: searchParams.logo,
      }
    : undefined;

  const { salon: strictSalon, inactive } = await getSalonDataStrict(salonSlug, fallbackParams);
  if (inactive || !strictSalon) {
    return <SalonInactiveScreen slug={salonSlug} />;
  }

  const salon = sanitizePublicSalon(normalizeSalon(strictSalon));
  const staff = mockStore.getStaff(salon.id);
  const services = mockStore.getServices(salon.id);
  const reels = mockStore.getReels(salon.id);
  const bookings = mockStore.getBookings(salon.id);

  // Dynamic JSON-LD HairSalon Schema
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'HairSalon',
    name: salon.name,
    image: [salon.hero_banner_url, salon.logo_url],
    telephone: salon.phone,
    priceRange: '₹₹',
    address: {
      '@type': 'PostalAddress',
      streetAddress: salon.address,
      addressLocality: salon.city,
      addressRegion: 'Maharashtra',
      addressCountry: 'IN',
    },
    geo: {
      '@type': 'GeoCoordinates',
      latitude: '17.6599',
      longitude: '75.9064',
    },
    openingHoursSpecification: [
      {
        '@type': 'OpeningHoursSpecification',
        dayOfWeek: [
          'Monday',
          'Tuesday',
          'Wednesday',
          'Thursday',
          'Friday',
          'Saturday',
          'Sunday',
        ],
        opens: salon.opening_time,
        closes: salon.closing_time,
      },
    ],
    aggregateRating: {
      '@type': 'AggregateRating',
      ratingValue: salon.google_rating.toString(),
      reviewCount: salon.google_reviews_count.toString(),
    },
  };

  return (
    <>
      {/* Dynamic JSON-LD HairSalon SEO Schema in head */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <ErrorBoundary title="Salon Booking Recovery">
        <SalonApp
          initialSalon={salon}
          initialStaff={staff}
          initialServices={services}
          initialReels={reels}
          initialBookings={bookings}
          initialChairNumber={chairNumber}
          initialBookingId={searchParams?.bookingId}
          initialMode={mode}
        />
      </ErrorBoundary>
    </>
  );
}
