import { Service, ProductInventory, Salon } from '@/types';
import { getCategoryVisualUrl } from '@/lib/categoryVisuals';

export interface DetectedCurrencyTax {
  currency_code: string;
  currency_symbol: string;
  country_code?: Salon['country_code'];
  tax_label: string;
  gst_percent?: number;
}

export interface ParsedMenuResult {
  services: Omit<Service, 'id' | 'salon_id'>[];
  inventory: Omit<ProductInventory, 'id' | 'salon_id'>[];
  detectedMemberDiscount?: number;
  detectedGstPercent?: number;
  detectedCurrency?: DetectedCurrencyTax;
}

function normalizeSection(raw?: string): 'WOMEN' | 'MEN' | 'UNISEX' {
  const s = (raw || '').trim().toUpperCase();
  if (s.includes('WOMEN') || s.includes('FEMALE') || s.includes('LADIES')) return 'WOMEN';
  if (s.includes('MEN') || s.includes('MALE') || s.includes('GENTS')) return 'MEN';
  return 'UNISEX';
}

export function detectCurrencyAndTaxFromText(text: string): DetectedCurrencyTax | undefined {
  const s = (text || '').trim();
  if (!s) return undefined;
  const lower = s.toLowerCase();
  const isInclusive = /inclusive\s+of\s+(vat|gst|tax)|incl\.?\s*(vat|gst|tax)/i.test(s);
  const pctMatch = s.match(/(\d+(?:\.\d+)?)\s*%\s*(?:vat|gst|tax)/i);
  const explicitPct = pctMatch ? Math.round(parseFloat(pctMatch[1])) : undefined;

  if (/\baed\b|dirham|\+971|dubai|abu\s*dhabi|sharjah|uae/i.test(lower)) {
    return {
      currency_code: 'AED',
      currency_symbol: 'AED ',
      country_code: 'AE',
      tax_label: isInclusive ? 'Incl. VAT' : '+5% VAT',
      gst_percent: isInclusive ? 0 : (explicitPct ?? 5),
    };
  }
  if (/\bsar\b|riyal|riyadh|jeddah|saudi|\+966/i.test(lower)) {
    return {
      currency_code: 'SAR',
      currency_symbol: 'SAR ',
      tax_label: isInclusive ? 'Incl. VAT' : '+15% VAT',
      gst_percent: isInclusive ? 0 : (explicitPct ?? 15),
    };
  }
  if (/\bqar\b|doha|qatar|\+974/i.test(lower)) {
    return {
      currency_code: 'QAR',
      currency_symbol: 'QAR ',
      tax_label: 'Direct Salon Pricing',
      gst_percent: 0,
    };
  }
  if (/\bgbp\b|£|\+44|london|manchester|birmingham|\buk\b/i.test(lower)) {
    return {
      currency_code: 'GBP',
      currency_symbol: '£',
      country_code: 'GB',
      tax_label: isInclusive ? 'Incl. VAT' : '+20% VAT',
      gst_percent: isInclusive ? 0 : (explicitPct ?? 20),
    };
  }
  if (/\beur\b|€|paris|berlin|madrid|rome|milan|amsterdam/i.test(lower)) {
    return {
      currency_code: 'EUR',
      currency_symbol: '€',
      tax_label: isInclusive ? 'Incl. VAT' : '+20% VAT',
      gst_percent: isInclusive ? 0 : (explicitPct ?? 20),
    };
  }
  if (/\busd\b|\$|\+1\b|new\s*york|los\s*angeles|miami|chicago|\busa\b/i.test(lower)) {
    return {
      currency_code: 'USD',
      currency_symbol: '$',
      country_code: 'US',
      tax_label: isInclusive ? 'Incl. Tax' : 'Plus Local Tax',
      gst_percent: isInclusive ? 0 : (explicitPct ?? 0),
    };
  }
  if (/\binr\b|₹|\+91|mumbai|delhi|bangalore|bengaluru|hyderabad|chennai|pune|kolkata|india|\bgst\b/i.test(lower)) {
    return {
      currency_code: 'INR',
      currency_symbol: '₹',
      country_code: 'IN',
      tax_label: isInclusive ? 'Incl. GST' : explicitPct ? `+${explicitPct}% GST` : 'Includes GST',
      gst_percent: isInclusive ? 0 : (explicitPct ?? 18),
    };
  }
  return undefined;
}

interface ColumnMap {
  category?: number;
  subCategory?: number;
  serviceName?: number;
  duration?: number;
  price?: number;
  notes?: number;
  section?: number;
  pricingType?: number;
  popular?: number;
  linkedStock?: number;
}

function matchHeaderRow(cells: unknown[]): { score: number; cols: ColumnMap } {
  const cols: ColumnMap = {};
  let score = 0;

  cells.forEach((raw, idx) => {
    const h = String(raw ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
    if (!h) return;

    if (cols.serviceName === undefined && /^(service\s*name|service|treatment|item\s*name|item|name)$/.test(h)) {
      cols.serviceName = idx;
      score += 4;
      return;
    }
    if (cols.subCategory === undefined && /^(sub[\s_-]*category|subcategory|sub\s*group|type)$/.test(h)) {
      cols.subCategory = idx;
      score += 2;
      return;
    }
    if (cols.category === undefined && /^(category|department|group|section)$/.test(h)) {
      cols.category = idx;
      score += 2;
      return;
    }
    if (cols.duration === undefined && (/^(duration|duration_mins|time|mins?)$/.test(h) || /^duration\b/.test(h))) {
      cols.duration = idx;
      score += 2;
      return;
    }
    if (cols.price === undefined && (/^(price|rate|cost|amount)$/.test(h) || /^price\b/.test(h))) {
      cols.price = idx;
      score += 3;
      return;
    }
    if (cols.notes === undefined && /^(details\s*\/\s*notes|details|notes?|description|benefits|remarks)$/.test(h)) {
      cols.notes = idx;
      score += 2;
      return;
    }
    if (cols.section === undefined && /^(gender|segment|section)$/.test(h)) {
      cols.section = idx;
      score += 1;
      return;
    }
    if (cols.pricingType === undefined && /^(pricing\s*type|price\s*type|pricing_type)$/.test(h)) {
      cols.pricingType = idx;
      score += 1;
      return;
    }
    if (cols.popular === undefined && /^(popular|is_popular)$/.test(h)) {
      cols.popular = idx;
      score += 1;
      return;
    }
    if (cols.linkedStock === undefined && /^(linked_stock_item|stock\s*item)$/.test(h)) {
      cols.linkedStock = idx;
      score += 1;
    }
  });

  // Must have Service Name plus at least one of Price, Category, or Duration
  const isValidHeader =
    cols.serviceName !== undefined &&
    (cols.price !== undefined || cols.category !== undefined || cols.duration !== undefined);

  return { score: isValidHeader ? score : 0, cols };
}

function parsePriceCell(
  priceRaw: string,
  pricingTypeRaw: string
): {
  price: number | null;
  pricing_type: 'fixed' | 'variable';
  price_label?: string;
  is_consultation: boolean;
} {
  const trimmed = priceRaw.trim();
  const isConsultationText =
    /upon\s*consultation|on\s*request|consult|quote|depends|custom|tbd|varies/i.test(trimmed) ||
    pricingTypeRaw.includes('consult') ||
    pricingTypeRaw.includes('variable');

  const noCommas = trimmed.replace(/,/g, '');
  const numericMatch = noCommas.match(/(\d+(?:\.\d+)?)/);
  const numericPrice = numericMatch ? Math.round(parseFloat(numericMatch[1])) : NaN;

  if (!isConsultationText && !Number.isNaN(numericPrice)) {
    return {
      price: Math.max(0, numericPrice),
      pricing_type: 'fixed',
      is_consultation: false,
    };
  }

  return {
    price: null,
    pricing_type: 'variable',
    price_label: trimmed && trimmed !== '-' ? trimmed : 'Upon Consultation',
    is_consultation: true,
  };
}

function parseDurationCell(durationRaw: string): number {
  const trimmed = durationRaw.trim();
  if (!trimmed || trimmed === '-' || trimmed === '—') return 45;
  const hrMatch = trimmed.match(/(\d+(?:\.\d+)?)\s*(?:hr|hour)/i);
  if (hrMatch) {
    return Math.max(10, Math.round(parseFloat(hrMatch[1]) * 60));
  }
  const digits = trimmed.replace(/\D/g, '');
  const parsed = digits ? parseInt(digits, 10) : NaN;
  return !Number.isNaN(parsed) && parsed > 0 ? Math.max(10, parsed) : 45;
}

export function parseSpreadsheetMatrix(matrix: unknown[][]): ParsedMenuResult {
  if (!matrix || matrix.length === 0) {
    return { services: [], inventory: [] };
  }

  // 1. Dynamic Header Row Detection across top 15 rows
  let headerRowIdx = -1;
  let bestScore = 0;
  let colMap: ColumnMap = {};

  const scanLimit = Math.min(15, matrix.length);
  for (let r = 0; r < scanLimit; r++) {
    const row = matrix[r] || [];
    const { score, cols } = matchHeaderRow(row);
    if (score > bestScore) {
      bestScore = score;
      headerRowIdx = r;
      colMap = cols;
    }
  }

  // Fallback for headerless 3–6 column sheets
  if (headerRowIdx === -1) {
    const firstNonEmpty = matrix.findIndex((row) => row.some((c) => String(c ?? '').trim() !== ''));
    if (firstNonEmpty === -1) return { services: [], inventory: [] };
    const firstCols = matrix[firstNonEmpty].map((c) => String(c ?? '').trim());
    const startsWithSection = /^(women|men|unisex|ladies|gents)$/i.test(firstCols[0] || '');
    if (startsWithSection) {
      colMap = { section: 0, category: 1, serviceName: 2, price: 3, duration: 4, notes: 5 };
    } else {
      colMap = { serviceName: 0, category: 1, price: 2, duration: 3, popular: 4 };
    }
    headerRowIdx = firstNonEmpty - 1; // Treat firstNonEmpty as data
  }

  // 2. Capture Currency & Tax metadata from banner rows (0..headerRowIdx)
  const metadataChunks: string[] = [];
  for (let r = 0; r <= Math.max(0, headerRowIdx); r++) {
    const line = (matrix[r] || []).map((c) => String(c ?? '').trim()).filter(Boolean).join(' ');
    if (line) metadataChunks.push(line);
  }
  const metadataText = metadataChunks.join(' | ');
  const detectedCurrency = detectCurrencyAndTaxFromText(metadataText);
  let detectedMemberDiscount: number | undefined;
  let detectedGstPercent: number | undefined = detectedCurrency?.gst_percent;

  // 3. Parse Data Rows strictly after headerRowIdx
  const services: Omit<Service, 'id' | 'salon_id'>[] = [];
  let lastCategory = '';

  for (let r = headerRowIdx + 1; r < matrix.length; r++) {
    const row = matrix[r] || [];
    const getCell = (idx?: number) => (idx !== undefined ? String(row[idx] ?? '').trim() : '');

    const rawAll = row.map((c) => String(c ?? '').trim()).filter(Boolean);
    if (rawAll.length === 0) continue; // Blank spacer row

    const name = getCell(colMap.serviceName);
    const categoryRaw = getCell(colMap.category);
    const subCategory = getCell(colMap.subCategory);
    const priceRaw = getCell(colMap.price);
    const durationRaw = getCell(colMap.duration);
    const notes = getCell(colMap.notes);
    const sectionRaw = getCell(colMap.section);
    const pricingTypeRaw = getCell(colMap.pricingType).toLowerCase();
    const popularRaw = getCell(colMap.popular).toLowerCase();
    const linkedItem = getCell(colMap.linkedStock);

    // Filter out footer summary / metadata / repeated header rows
    if (!name) continue;
    if (/^(total|grand\s*total|sub\s*total|subtotal|summary|end\s*of\s*menu)\b/i.test(name)) continue;
    if (/^(total|grand\s*total|sub\s*total|subtotal)\b/i.test(categoryRaw)) continue;
    if (/^(service\s*name|service|treatment)$/i.test(name)) continue;
    if (/(all\s+prices\s+are|inclusive\s+of\s+vat|inclusive\s+of\s+gst)/i.test(name)) continue;

    // Section divider row without price/duration/notes where name == category
    if (categoryRaw && name.toLowerCase() === categoryRaw.toLowerCase() && !priceRaw && !durationRaw && !notes) {
      lastCategory = categoryRaw;
      continue;
    }

    const category = categoryRaw || lastCategory || 'Signature Treatments';
    if (categoryRaw) lastCategory = categoryRaw;

    if (notes) {
      const discMatch = notes.match(/(\d+)\s*%\s*(?:member|vip)?\s*discount/i);
      if (discMatch && !detectedMemberDiscount) {
        detectedMemberDiscount = parseInt(discMatch[1], 10);
      }
      const gstMatch = notes.match(/(\d+)\s*%\s*(?:gst|vat)/i);
      if (gstMatch && detectedGstPercent === undefined) {
        detectedGstPercent = parseInt(gstMatch[1], 10);
      }
    }

    const section = normalizeSection(sectionRaw || categoryRaw);
    const duration = parseDurationCell(durationRaw);
    const parsedPrice = parsePriceCell(priceRaw, pricingTypeRaw);

    services.push({
      category,
      sub_category: subCategory || undefined,
      section,
      name,
      description: notes || (subCategory ? `${category} — ${subCategory}` : `${category} treatment`),
      duration_minutes: duration,
      price: parsedPrice.price,
      pricing_type: parsedPrice.pricing_type,
      price_label: parsedPrice.price_label,
      is_consultation: parsedPrice.is_consultation,
      notes: notes || undefined,
      image_url: getCategoryVisualUrl(category, section, services.length),
      required_product_tags: linkedItem ? [linkedItem.toLowerCase()] : [],
      is_popular: popularRaw === 'yes' || popularRaw === 'true' || popularRaw === '1',
    });
  }

  return {
    services,
    inventory: [],
    detectedMemberDiscount,
    detectedGstPercent,
    detectedCurrency,
  };
}

function getCol(row: Record<string, unknown>, candidates: string[]): string {
  const keys = Object.keys(row);
  for (const cand of candidates) {
    const exact = keys.find((k) => k.trim().toLowerCase() === cand.toLowerCase());
    if (exact && row[exact] !== undefined && row[exact] !== null && String(row[exact]).trim() !== '') {
      return String(row[exact]).trim();
    }
  }
  for (const cand of candidates) {
    const partial = keys.find((k) => k.trim().toLowerCase().includes(cand.toLowerCase()));
    if (partial && row[partial] !== undefined && row[partial] !== null && String(row[partial]).trim() !== '') {
      return String(row[partial]).trim();
    }
  }
  return '';
}

export function parseUniversalServiceRows(
  rows: Record<string, unknown>[]
): ParsedMenuResult {
  if (!rows || rows.length === 0) return { services: [], inventory: [] };
  const headers = Object.keys(rows[0] || {});
  const matrix: unknown[][] = [
    headers,
    ...rows.map((r) => headers.map((h) => r[h] ?? '')),
  ];
  // Also preserve explicit getCol compatibility if keys differ per row
  const res = parseSpreadsheetMatrix(matrix);
  if (res.services.length > 0) return res;

  // Fallback for heterogenous row objects
  const services: Omit<Service, 'id' | 'salon_id'>[] = [];
  rows.forEach((r, idx) => {
    const name = getCol(r, ['Service Name', 'Service', 'Treatment', 'Item Name', 'name']);
    if (!name || /^(total|grand\s*total|subtotal)\b/i.test(name)) return;
    const category = getCol(r, ['Category', 'Group', 'category']) || 'Signature Treatments';
    const subCategory = getCol(r, ['Sub-Category', 'Subcategory', 'Type']);
    const section = normalizeSection(getCol(r, ['Section', 'Gender', 'Segment']));
    const priceRaw = getCol(r, ['Price (AED)', 'Price (INR)', 'Price', 'Rate', 'Amount', 'price']);
    const pricingTypeRaw = getCol(r, ['Pricing Type', 'Price Type', 'pricing_type']).toLowerCase();
    const durationRaw = getCol(r, ['Duration (Mins)', 'Duration_Mins', 'Duration', 'Mins', 'Time', 'duration_minutes']);
    const notes = getCol(r, ['Details / Notes', 'Notes', 'Note', 'Description', 'Details', 'Remarks']);
    const popularRaw = getCol(r, ['Popular', 'is_popular']).toLowerCase();
    const linkedItem = getCol(r, ['Linked_Stock_Item', 'Stock Item']);
    const parsedPrice = parsePriceCell(priceRaw, pricingTypeRaw);

    services.push({
      category,
      sub_category: subCategory || undefined,
      section,
      name,
      description: notes || `${category} treatment`,
      duration_minutes: parseDurationCell(durationRaw),
      price: parsedPrice.price,
      pricing_type: parsedPrice.pricing_type,
      price_label: parsedPrice.price_label,
      is_consultation: parsedPrice.is_consultation,
      notes: notes || undefined,
      image_url: getCategoryVisualUrl(category, section, idx),
      required_product_tags: linkedItem ? [linkedItem.toLowerCase()] : [],
      is_popular: popularRaw === 'yes' || popularRaw === 'true' || popularRaw === '1',
    });
  });
  return { services, inventory: [] };
}

export function parseCsvLine(line: string, delimiter: string): string[] {
  const out: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      out.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

export function parseDelimitedMenuText(rawText: string): ParsedMenuResult {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  if (lines.length === 0) return { services: [], inventory: [] };

  const sampleLine = lines.find((l) => l.includes('\t') || l.includes(',')) || lines[0];
  const delimiter = sampleLine.includes('\t') ? '\t' : ',';
  const matrix = lines.map((line) => parseCsvLine(line, delimiter));
  return parseSpreadsheetMatrix(matrix);
}
