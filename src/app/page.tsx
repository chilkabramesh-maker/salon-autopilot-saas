import React from 'react';
import { SalonApp } from '@/components/SalonApp';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { mockStore } from '@/lib/mockStore';
import { normalizeSalon } from '@/lib/normalize';

interface PageProps {
  searchParams?: {
    salon?: string;
    chair?: string;
    mode?: string;
    name?: string;
    city?: string;
    chairs?: string;
    color?: string;
    wa?: string;
  };
}

export default function Home({ searchParams }: PageProps) {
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
      }
    : undefined;

  const salon = normalizeSalon(mockStore.getSalonBySlug(salonSlug, fallbackParams));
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
          initialMode={mode}
        />
      </ErrorBoundary>
    </>
  );
}
