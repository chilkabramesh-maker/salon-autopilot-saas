import { NextRequest, NextResponse } from 'next/server';
import { LUXURY_SHADE_PALETTES } from '@/lib/palettes';

export interface ArchitectBranchSpec {
  branch_number: number;
  branch_label: string;
  city: string;
  normal_chairs_count: number;
  vip_chairs_count: number;
}

export interface SalonArchitectBlueprint {
  brand_name: string;
  city: string;
  branches: ArchitectBranchSpec[];
  enable_women_men_menu: boolean;
  member_discount_percent: number;
  gst_percent: number;
  shade_palette: string;
  primary_color: string;
  secondary_color: string;
  storefront_mode: 'editorial_2d' | 'spatial_3d';
  engine: 'gemini' | 'deterministic';
}

function runDeterministicArchitect(prompt: string): SalonArchitectBlueprint {
  const lower = prompt.toLowerCase();

  // Extract city
  const knownCities = ['hyderabad', 'bengaluru', 'bangalore', 'mumbai', 'delhi', 'pune', 'chennai', 'visakhapatnam', 'vizag', 'solapur', 'vijayawada', 'dubai', 'london'];
  const matchedCity = knownCities.find((c) => lower.includes(c));
  const city = matchedCity
    ? matchedCity === 'bangalore'
      ? 'Bengaluru'
      : matchedCity === 'vizag'
      ? 'Visakhapatnam'
      : matchedCity.charAt(0).toUpperCase() + matchedCity.slice(1)
    : 'Hyderabad';

  // Extract branch locations if listed after "in <city>:" or "branches:"
  const knownLocalities = [
    'Jubilee Hills',
    'Gachibowli',
    'Kondapur',
    'Madhapur',
    'Banjara Hills',
    'Indiranagar',
    'Koramangala',
    'Bandra',
    'Andheri',
    'Kothrud',
  ];
  const foundLocalities = knownLocalities.filter((loc) => lower.includes(loc.toLowerCase()));

  const branchCountMatch = prompt.match(/(\d+)\s*branch/i);
  const requestedCount = branchCountMatch ? Math.min(6, Math.max(1, parseInt(branchCountMatch[1], 10))) : Math.max(1, foundLocalities.length);

  // Extract default/per-branch chairs
  const b1Match = prompt.match(/branch\s*1[^;.\n]*?(\d+)\s*normal(?:\s*\+\s*(\d+)\s*vip)?/i);
  const b23Match = prompt.match(/branch\s*2[^;.\n]*?(\d+)\s*normal(?:\s*\+\s*(\d+)\s*vip)?/i);
  const genericNormalMatch = prompt.match(/(\d+)\s*normal/i);
  const genericVipMatch = prompt.match(/(\d+)\s*vip/i);

  const defaultNormal = genericNormalMatch ? parseInt(genericNormalMatch[1], 10) : 6;
  const defaultVip = genericVipMatch ? parseInt(genericVipMatch[1], 10) : 1;

  const branches: ArchitectBranchSpec[] = [];
  for (let i = 0; i < requestedCount; i++) {
    const loc = foundLocalities[i] || (i === 0 ? city : `Branch ${i + 1}`);
    let nc = defaultNormal;
    let vc = defaultVip;
    if (i === 0 && b1Match) {
      nc = parseInt(b1Match[1], 10);
      vc = b1Match[2] ? parseInt(b1Match[2], 10) : 0;
    } else if (i > 0 && b23Match) {
      nc = parseInt(b23Match[1], 10);
      vc = b23Match[2] ? parseInt(b23Match[2], 10) : 0;
    }
    branches.push({
      branch_number: i + 1,
      branch_label: `Branch ${i + 1} • ${loc}`,
      city,
      normal_chairs_count: nc,
      vip_chairs_count: vc,
    });
  }

  // Extract discount & GST
  const discMatch = prompt.match(/(\d+)\s*%\s*(?:member|vip)?\s*discount/i);
  const gstMatch = prompt.match(/(\d+)\s*%\s*gst/i);

  // Match luxury shade palette
  let pal = LUXURY_SHADE_PALETTES[0];
  if (lower.includes('emerald')) pal = LUXURY_SHADE_PALETTES.find((p) => p.id === 'emerald-botanical') || pal;
  else if (lower.includes('plum') || lower.includes('purple')) pal = LUXURY_SHADE_PALETTES.find((p) => p.id === 'royal-plum') || pal;
  else if (lower.includes('burgundy') || lower.includes('crimson') || lower.includes('rose')) pal = LUXURY_SHADE_PALETTES.find((p) => p.id === 'bordeaux-burgundy') || pal;
  else if (lower.includes('sapphire') || lower.includes('blue')) pal = LUXURY_SHADE_PALETTES.find((p) => p.id === 'midnight-sapphire') || pal;
  else if (lower.includes('terracotta') || lower.includes('clay')) pal = LUXURY_SHADE_PALETTES.find((p) => p.id === 'terracotta-clay') || pal;
  else if (lower.includes('mocha') || lower.includes('espresso')) pal = LUXURY_SHADE_PALETTES.find((p) => p.id === 'espresso-mocha') || pal;
  else if (lower.includes('slate') || lower.includes('graphite')) pal = LUXURY_SHADE_PALETTES.find((p) => p.id === 'graphite-slate') || pal;

  // Extract brand name if specified ("create <Name>", "for <Name>", or "named <Name>")
  const nameMatch = prompt.match(/(?:create|for|named|brand)\s+["']?([A-Za-z0-9 &'.-]+?)["']?(?:\s+in\s+|\s+with\s+|$|,|\.)/i);
  const brandName = nameMatch ? nameMatch[1].trim() : `${city} Luxury Salon`;

  return {
    brand_name: brandName,
    city,
    branches,
    enable_women_men_menu: lower.includes('women') || lower.includes('men') || lower.includes('unisex'),
    member_discount_percent: discMatch ? parseInt(discMatch[1], 10) : 0,
    gst_percent: gstMatch ? parseInt(gstMatch[1], 10) : 0,
    shade_palette: pal.id,
    primary_color: pal.primary,
    secondary_color: pal.secondary,
    storefront_mode: lower.includes('3d') || lower.includes('spatial') ? 'spatial_3d' : 'editorial_2d',
    engine: 'deterministic',
  };
}

export async function POST(req: NextRequest) {
  try {
    const { prompt } = (await req.json()) as { prompt?: string };
    if (!prompt || !prompt.trim()) {
      return NextResponse.json({ error: 'Prompt brief is required' }, { status: 400 });
    }

    const geminiKey = process.env.GEMINI_API_KEY;
    if (geminiKey) {
      try {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${geminiKey}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [
                {
                  parts: [
                    {
                      text: `Parse this salon setup brief into strict JSON with keys: brand_name, city, branches (array of {branch_number, branch_label, city, normal_chairs_count, vip_chairs_count}), enable_women_men_menu (boolean), member_discount_percent (number), gst_percent (number), shade_palette (one of: obsidian-gold, royal-plum, emerald-botanical, bordeaux-burgundy, midnight-sapphire, terracotta-clay, espresso-mocha, graphite-slate), storefront_mode (editorial_2d or spatial_3d). Brief: ${prompt}`,
                    },
                  ],
                },
              ],
              generationConfig: { responseMimeType: 'application/json' },
            }),
          }
        );
        if (res.ok) {
          const data = await res.json();
          const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
          if (text) {
            const parsed = JSON.parse(text);
            const pal = LUXURY_SHADE_PALETTES.find((p) => p.id === parsed.shade_palette) || LUXURY_SHADE_PALETTES[0];
            return NextResponse.json({
              ok: true,
              blueprint: {
                ...runDeterministicArchitect(prompt),
                ...parsed,
                primary_color: pal.primary,
                secondary_color: pal.secondary,
                engine: 'gemini',
              },
            });
          }
        }
      } catch {
        // Fall through cleanly to deterministic engine
      }
    }

    const blueprint = runDeterministicArchitect(prompt);
    return NextResponse.json({ ok: true, blueprint });
  } catch (err) {
    return NextResponse.json(
      { error: (err as Error)?.message || 'AI Salon Architect failed' },
      { status: 500 }
    );
  }
}
