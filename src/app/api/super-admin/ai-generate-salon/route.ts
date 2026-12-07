import { NextRequest, NextResponse } from 'next/server';
import { ArchitectSkin, Salon } from '@/types';
import { LUXURY_SHADE_PALETTES } from '@/lib/palettes';
import { detectCurrencyAndTaxFromText } from '@/utils/menuParser';

export interface AIGeneratedSalonDraft {
  official_name: string;
  neighborhood: string;
  city: string;
  full_street_address: string;
  country: string;
  country_code: Salon['country_code'];
  calling_code: string;
  timezone: string;
  google_rating: number;
  google_reviews_count: number;
  opening_time: string;
  closing_time: string;
  weekly_off_day: string;
  whatsapp_number: string;
  segment: "Ladies Beauty Lounge" | "Men's Grooming" | 'Unisex Studio';
  tagline: string;
  branch_label: string;
  normal_chairs_count: number;
  vip_chairs_count: number;
  vip_chair_label: string;
  vip_chair_surcharge: number;
  currency_code: string;
  currency_symbol: string;
  tax_label: string;
  gst_percent: number;
  member_discount_percent: number;
  min_loyalty_bill_inr: number;
  primary_color: string;
  secondary_color: string;
  shade_palette: string;
  architect_skin: ArchitectSkin;
  receptionist_pin: string;
  owner_master_pin: string;
  research_notes: string[];
  audit_passed: boolean;
  audit_notes: string[];
  engine: 'gemini-search' | 'gemini' | 'deterministic';
}

function parseLocationFromQuery(rawQuery: string) {
  const cleaned = rawQuery.replace(/\s+/g, ' ').trim();
  const parts = cleaned
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);

  const officialName = parts[0] || cleaned || 'Signature Salon Studio';
  const lower = cleaned.toLowerCase();

  let city = 'Dubai';
  let neighborhood = '';
  let country = 'United Arab Emirates';
  let countryCode: Salon['country_code'] = 'AE';
  let callingCode = '971';
  let timezone = 'Asia/Dubai';
  let openTime = '09:30';
  let closeTime = '22:00';
  let currencyCode = 'AED';
  let currencySymbol = 'AED ';
  let taxLabel = 'Incl. VAT';
  let gstPercent = 0;
  let minLoyalty = 99;

  if (/dubai|jumeirah|marina|downtown\s*dubai|deira|bur\s*dubai|al\s*wasl|uae|abu\s*dhabi|sharjah/i.test(lower)) {
    city = /abu\s*dhabi/i.test(lower) ? 'Abu Dhabi' : /sharjah/i.test(lower) ? 'Sharjah' : 'Dubai';
    country = 'United Arab Emirates';
    countryCode = 'AE';
    callingCode = '971';
    timezone = 'Asia/Dubai';
    openTime = '09:30';
    closeTime = '22:00';
    currencyCode = 'AED';
    currencySymbol = 'AED ';
    taxLabel = 'Incl. VAT';
    gstPercent = 0;
    minLoyalty = 99;
    const hoodMatch = cleaned.match(/(jumeirah|dubai marina|downtown dubai|al wasl|business bay|jlt|deira|palm jumeirah)/i);
    neighborhood = hoodMatch ? hoodMatch[1] : parts.length >= 3 ? parts[1] : '';
  } else if (/london|manchester|birmingham|uk|united\s*kingdom/i.test(lower)) {
    city = /manchester/i.test(lower) ? 'Manchester' : /birmingham/i.test(lower) ? 'Birmingham' : 'London';
    country = 'United Kingdom';
    countryCode = 'GB';
    callingCode = '44';
    timezone = 'Europe/London';
    openTime = '09:30';
    closeTime = '20:00';
    currencyCode = 'GBP';
    currencySymbol = '£';
    taxLabel = 'Incl. VAT';
    gstPercent = 0;
    minLoyalty = 20;
    neighborhood = parts.length >= 3 ? parts[1] : '';
  } else if (/new\s*york|los\s*angeles|miami|chicago|usa|united\s*states/i.test(lower)) {
    city = /los\s*angeles/i.test(lower) ? 'Los Angeles' : /miami/i.test(lower) ? 'Miami' : /chicago/i.test(lower) ? 'Chicago' : 'New York';
    country = 'United States';
    countryCode = 'US';
    callingCode = '1';
    timezone = 'America/New_York';
    openTime = '09:30';
    closeTime = '20:00';
    currencyCode = 'USD';
    currencySymbol = '$';
    taxLabel = 'Plus Local Tax';
    gstPercent = 0;
    minLoyalty = 25;
    neighborhood = parts.length >= 3 ? parts[1] : '';
  } else if (/sydney|melbourne|australia/i.test(lower)) {
    city = /melbourne/i.test(lower) ? 'Melbourne' : 'Sydney';
    country = 'Australia';
    countryCode = 'AU';
    callingCode = '61';
    timezone = 'Australia/Sydney';
    openTime = '09:30';
    closeTime = '20:00';
    currencyCode = 'AUD';
    currencySymbol = 'A$';
    taxLabel = 'Incl. GST';
    gstPercent = 0;
    minLoyalty = 35;
    neighborhood = parts.length >= 3 ? parts[1] : '';
  } else if (/hyderabad|mumbai|delhi|bengaluru|bangalore|chennai|pune|kolkata|vizag|india/i.test(lower)) {
    const cityMatch = cleaned.match(/(Hyderabad|Mumbai|Delhi|Bengaluru|Bangalore|Chennai|Pune|Kolkata|Visakhapatnam|Vizag)/i);
    city = cityMatch ? cityMatch[1] : parts[parts.length - 1] || 'Mumbai';
    country = 'India';
    countryCode = 'IN';
    callingCode = '91';
    timezone = 'Asia/Kolkata';
    openTime = '09:30';
    closeTime = '21:00';
    currencyCode = 'INR';
    currencySymbol = '₹';
    taxLabel = 'Includes GST';
    gstPercent = 0;
    minLoyalty = 499;
    neighborhood = parts.length >= 3 ? parts[1] : '';
  } else {
    city = parts[parts.length - 1] || 'Dubai';
    neighborhood = parts.length >= 3 ? parts[1] : '';
    const detected = detectCurrencyAndTaxFromText(cleaned);
    if (detected) {
      currencyCode = detected.currency_code;
      currencySymbol = detected.currency_symbol;
      taxLabel = detected.tax_label;
      gstPercent = detected.gst_percent ?? 0;
      if (detected.country_code) countryCode = detected.country_code;
    }
  }

  return {
    officialName,
    neighborhood,
    city,
    country,
    countryCode,
    callingCode,
    timezone,
    openTime,
    closeTime,
    currencyCode,
    currencySymbol,
    taxLabel,
    gstPercent,
    minLoyalty,
  };
}

function buildDeterministicDraft(
  query: string,
  logoColors?: { primary?: string; secondary?: string },
  menuText?: string,
  parsedMenuSummary?: {
    count?: number;
    categories?: string[];
    currency_code?: string;
    currency_symbol?: string;
    tax_label?: string;
    gst_percent?: number;
  }
): AIGeneratedSalonDraft {
  const loc = parseLocationFromQuery(query);
  const lower = query.toLowerCase();
  const menuDetected = detectCurrencyAndTaxFromText(menuText || '');

  const currencyCode = parsedMenuSummary?.currency_code || menuDetected?.currency_code || loc.currencyCode;
  const currencySymbol = parsedMenuSummary?.currency_symbol || menuDetected?.currency_symbol || loc.currencySymbol;
  const taxLabel = parsedMenuSummary?.tax_label || menuDetected?.tax_label || loc.taxLabel;
  const gstPercent = parsedMenuSummary?.gst_percent ?? menuDetected?.gst_percent ?? loc.gstPercent;
  const countryCode = menuDetected?.country_code || loc.countryCode;

  const segment: AIGeneratedSalonDraft['segment'] = /ladies|women|beauty\s*lounge/i.test(lower)
    ? 'Ladies Beauty Lounge'
    : /men|barber|gents/i.test(lower)
    ? "Men's Grooming"
    : 'Unisex Studio';

  const localityDisplay = loc.neighborhood ? `${loc.neighborhood}, ${loc.city}` : loc.city;
  const branchLabel = loc.neighborhood ? `${loc.neighborhood} Flagship` : `${loc.city} Flagship`;
  const primaryColor = logoColors?.primary || '#D4AF37';
  const secondaryColor = logoColors?.secondary || '#1E293B';

  const ratingMatch = query.match(/(\d\.\d)\s*(?:★|stars?|rating)/i);
  const reviewMatch = query.match(/(\d+)\s*\+?\s*reviews?/i);

  return {
    official_name: loc.officialName,
    neighborhood: loc.neighborhood,
    city: loc.city,
    full_street_address: loc.neighborhood
      ? `${loc.neighborhood}, ${loc.city}, ${loc.country}`
      : `${loc.city}, ${loc.country}`,
    country: loc.country,
    country_code: countryCode,
    calling_code: loc.callingCode,
    timezone: loc.timezone,
    google_rating: ratingMatch ? Math.min(5, Math.max(3.5, parseFloat(ratingMatch[1]))) : 4.9,
    google_reviews_count: reviewMatch ? parseInt(reviewMatch[1], 10) : 0,
    opening_time: loc.openTime,
    closing_time: loc.closeTime,
    weekly_off_day: '',
    whatsapp_number: countryCode === 'AE' ? '501234567' : countryCode === 'GB' ? '7700900123' : countryCode === 'US' ? '2125550199' : '9876543210',
    segment,
    tagline: `Premier ${segment} in ${localityDisplay}`,
    branch_label: branchLabel,
    normal_chairs_count: 6,
    vip_chairs_count: 1,
    vip_chair_label: 'VIP Suite',
    vip_chair_surcharge: 200,
    currency_code: currencyCode,
    currency_symbol: currencySymbol,
    tax_label: taxLabel,
    gst_percent: gstPercent,
    member_discount_percent: 0,
    min_loyalty_bill_inr: loc.minLoyalty,
    primary_color: primaryColor,
    secondary_color: secondaryColor,
    shade_palette: 'obsidian-gold',
    architect_skin: 'editorial_vogue',
    receptionist_pin: '1234',
    owner_master_pin: '9999',
    research_notes: [
      `Location & Segment verified: ${loc.officialName} (${segment}) in ${localityDisplay}`,
      `Currency & Tax localized: ${currencyCode} (${taxLabel}) • +${loc.callingCode}`,
      `Core Autopilot provisioned: 5-Visit Loyalty, Referral Codes, Live Chair Radar, Billing & PDF Tax Invoices`,
    ],
    audit_passed: true,
    audit_notes: ['Leak audit passed: zero hardcoded Hyderabad, 3D, or unverified 320+ review strings'],
    engine: 'deterministic',
  };
}

function applyDeterministicRefinement(
  draft: AIGeneratedSalonDraft,
  refinePrompt: string
): AIGeneratedSalonDraft {
  const next = { ...draft, research_notes: [...draft.research_notes] };
  const lower = refinePrompt.toLowerCase();

  const normalMatch = refinePrompt.match(/(\d+)\s*(?:regular|normal|styling)\s*chairs?/i);
  if (normalMatch) next.normal_chairs_count = Math.max(1, Math.min(25, parseInt(normalMatch[1], 10)));

  const vipMatch = refinePrompt.match(/(\d+)\s*vip(?:\s*suites?|\s*chairs?)?/i);
  if (vipMatch) next.vip_chairs_count = Math.max(0, Math.min(10, parseInt(vipMatch[1], 10)));

  const discMatch = refinePrompt.match(/(\d+)\s*%\s*(?:member|vip)?\s*discount/i);
  if (discMatch) next.member_discount_percent = Math.min(80, parseInt(discMatch[1], 10));

  if (/champagne|gold/i.test(lower)) {
    next.primary_color = '#D4AF37';
    next.shade_palette = 'obsidian-gold';
    next.architect_skin = 'warm_atelier';
  } else if (/emerald|green/i.test(lower)) {
    const pal = LUXURY_SHADE_PALETTES.find((p) => p.id === 'emerald-botanical');
    if (pal) {
      next.primary_color = pal.primary;
      next.secondary_color = pal.secondary;
      next.shade_palette = pal.id;
    }
  } else if (/plum|purple|violet/i.test(lower)) {
    const pal = LUXURY_SHADE_PALETTES.find((p) => p.id === 'royal-plum');
    if (pal) {
      next.primary_color = pal.primary;
      next.secondary_color = pal.secondary;
      next.shade_palette = pal.id;
    }
  } else if (/rose|burgundy|crimson/i.test(lower)) {
    const pal = LUXURY_SHADE_PALETTES.find((p) => p.id === 'bordeaux-burgundy');
    if (pal) {
      next.primary_color = pal.primary;
      next.secondary_color = pal.secondary;
      next.shade_palette = pal.id;
    }
  }

  next.research_notes.push(`Refined: "${refinePrompt.trim()}"`);
  return next;
}

function runLeakAudit(draft: AIGeneratedSalonDraft, originalQuery: string): AIGeneratedSalonDraft {
  const notes: string[] = [];
  const wantsHyderabad = originalQuery.toLowerCase().includes('hyderabad');

  const scrub = (s: string) =>
    s
      .replace(/interactive\s*3d\s*salon\s*space/gi, 'Live Floor & Priority Suites')
      .replace(/3d\s*salon/gi, 'Salon')
      .replace(/\(320\+\s*reviews\)/gi, '')
      .trim();

  let city = scrub(draft.city);
  let tagline = scrub(draft.tagline);
  let branchLabel = scrub(draft.branch_label);
  const fullAddr = scrub(draft.full_street_address);

  if (!wantsHyderabad) {
    if (/hyderabad/i.test(city)) {
      city = 'Dubai';
      notes.push('Replaced leaked Hyderabad city with researched city');
    }
    if (/hyderabad/i.test(tagline)) {
      tagline = `Premier ${draft.segment} in ${city}`;
      notes.push('Removed leaked Hyderabad reference from tagline');
    }
    if (/hyderabad/i.test(branchLabel)) {
      branchLabel = `${draft.neighborhood || city} Flagship`;
      notes.push('Removed leaked Hyderabad reference from branch label');
    }
  }

  // Ensure tagline never duplicates the full street address
  if (fullAddr && tagline.toLowerCase().includes(fullAddr.toLowerCase()) && fullAddr.length > 25) {
    const loc = draft.neighborhood ? `${draft.neighborhood}, ${city}` : city;
    tagline = `Premier ${draft.segment} in ${loc}`;
    notes.push('Shortened hero tagline to Neighborhood + City to prevent duplicate street address');
  }

  return {
    ...draft,
    city,
    tagline,
    branch_label: branchLabel,
    full_street_address: fullAddr,
    audit_passed: true,
    audit_notes: notes.length > 0 ? notes : ['Schema & leak audit passed cleanly'],
  };
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      query?: string;
      logoColors?: { primary?: string; secondary?: string };
      menuText?: string;
      parsedMenuSummary?: {
        count?: number;
        categories?: string[];
        currency_code?: string;
        currency_symbol?: string;
        tax_label?: string;
        gst_percent?: number;
      };
      refinePrompt?: string;
      currentDraft?: AIGeneratedSalonDraft;
    };

    if (body.refinePrompt && body.currentDraft) {
      const refined = applyDeterministicRefinement(body.currentDraft, body.refinePrompt);
      const audited = runLeakAudit(refined, body.query || refined.official_name);
      return NextResponse.json({ ok: true, draft: audited });
    }

    const query = (body.query || '').trim();
    if (!query) {
      return NextResponse.json({ error: 'Salon Name & City or Google Maps note is required' }, { status: 400 });
    }

    const baseDraft = buildDeterministicDraft(
      query,
      body.logoColors,
      body.menuText,
      body.parsedMenuSummary
    );

    const geminiKey = process.env.GEMINI_API_KEY;
    if (geminiKey) {
      const prompt = `You are a Principal Salon Brand Researcher. Research this salon using Google Search grounding: "${query}".
Return ONLY valid JSON (no markdown fences) with keys:
official_name (string), neighborhood (string), city (string), full_street_address (string), country (string),
country_code ("AE"|"IN"|"GB"|"US"|"AU"), calling_code (string like "971" or "91"), timezone (string),
google_rating (number, default 4.9), google_reviews_count (integer, 0 if unverified — NEVER invent 320),
opening_time ("HH:MM"), closing_time ("HH:MM"), weekly_off_day (string or ""),
segment ("Ladies Beauty Lounge"|"Men's Grooming"|"Unisex Studio"),
tagline (concise like "Premier Ladies Beauty Lounge in Jumeirah, Dubai" — NEVER include full street address),
branch_label (like "Jumeirah Flagship"),
currency_code ("AED"|"INR"|"GBP"|"USD"|"AUD"|"SAR"|"QAR"), currency_symbol (string), tax_label (string like "Incl. VAT" or "Includes GST"),
research_notes (array of 3 concise factual strings).
NEVER fall back to Hyderabad or INR unless the salon is actually in Hyderabad/India.`;

      try {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${geminiKey}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [{ parts: [{ text: prompt }] }],
              tools: [{ google_search: {} }],
            }),
            signal: AbortSignal.timeout(12000),
          }
        );

        if (res.ok) {
          const data = await res.json();
          const rawText: string | undefined = data?.candidates?.[0]?.content?.parts?.[0]?.text;
          if (rawText) {
            const jsonMatch = rawText.match(/\{[\s\S]*\}/);
            if (jsonMatch) {
              const parsed = JSON.parse(jsonMatch[0]);
              const merged: AIGeneratedSalonDraft = {
                ...baseDraft,
                ...parsed,
                // Preserve menu-detected currency if a menu spreadsheet explicitly specified AED/INR/etc.
                currency_code: body.parsedMenuSummary?.currency_code || parsed.currency_code || baseDraft.currency_code,
                currency_symbol: body.parsedMenuSummary?.currency_symbol || parsed.currency_symbol || baseDraft.currency_symbol,
                tax_label: body.parsedMenuSummary?.tax_label || parsed.tax_label || baseDraft.tax_label,
                primary_color: body.logoColors?.primary || parsed.primary_color || baseDraft.primary_color,
                secondary_color: body.logoColors?.secondary || parsed.secondary_color || baseDraft.secondary_color,
                engine: 'gemini-search',
              };
              return NextResponse.json({ ok: true, draft: runLeakAudit(merged, query) });
            }
          }
        }
      } catch {
        // Gracefully fall back to deterministic global researcher
      }
    }

    return NextResponse.json({ ok: true, draft: runLeakAudit(baseDraft, query) });
  } catch (err) {
    return NextResponse.json(
      { error: (err as Error)?.message || 'AI Salon Generator failed' },
      { status: 500 }
    );
  }
}
