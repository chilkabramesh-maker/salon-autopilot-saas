import { Service, ProductInventory } from '@/types';
import { getCategoryVisualUrl } from '@/lib/categoryVisuals';

export interface ParsedMenuResult {
  services: Omit<Service, 'id' | 'salon_id'>[];
  inventory: Omit<ProductInventory, 'id' | 'salon_id'>[];
  detectedMemberDiscount?: number;
  detectedGstPercent?: number;
}

function normalizeSection(raw?: string): 'WOMEN' | 'MEN' | 'UNISEX' {
  const s = (raw || '').trim().toUpperCase();
  if (s.includes('WOMEN') || s.includes('FEMALE') || s.includes('LADIES')) return 'WOMEN';
  if (s.includes('MEN') || s.includes('MALE') || s.includes('GENTS')) return 'MEN';
  return 'UNISEX';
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
  const services: Omit<Service, 'id' | 'salon_id'>[] = [];
  let detectedMemberDiscount: number | undefined;
  let detectedGstPercent: number | undefined;

  rows.forEach((r, idx) => {
    const name = getCol(r, ['Service Name', 'Service', 'Treatment', 'Item Name', 'name']);
    if (!name) return;

    const sectionRaw = getCol(r, ['Section', 'Gender', 'Segment']);
    const section = normalizeSection(sectionRaw);
    const category = getCol(r, ['Category', 'Group', 'category']) || 'Haircuts & Styling';
    const priceRaw = getCol(r, ['Price (INR)', 'Price', 'Rate', 'Amount', 'price']);
    const pricingTypeRaw = getCol(r, ['Pricing Type', 'Price Type', 'pricing_type']).toLowerCase();
    const durationRaw = getCol(r, ['Duration_Mins', 'Duration', 'Mins', 'Time', 'duration_minutes']);
    const notes = getCol(r, ['Notes', 'Note', 'Description', 'Remarks']);
    const popularRaw = getCol(r, ['Popular', 'is_popular']).toLowerCase();
    const linkedItem = getCol(r, ['Linked_Stock_Item', 'Stock Item']);

    // Extract discount & GST rules from Notes if present
    if (notes) {
      const discMatch = notes.match(/(\d+)\s*%\s*(?:member|vip)?\s*discount/i);
      if (discMatch && !detectedMemberDiscount) {
        detectedMemberDiscount = parseInt(discMatch[1], 10);
      }
      const gstMatch = notes.match(/(\d+)\s*%\s*gst/i);
      if (gstMatch && !detectedGstPercent) {
        detectedGstPercent = parseInt(gstMatch[1], 10);
      }
    }

    // Parse exact numeric price vs Variable pricing
    const cleanNumericStr = priceRaw.replace(/[^\d.]/g, '');
    const numericPrice = cleanNumericStr ? Math.round(parseFloat(cleanNumericStr)) : NaN;
    const isExplicitVariable =
      pricingTypeRaw.includes('variable') ||
      pricingTypeRaw.includes('consult') ||
      /depends|quote|custom|onward|consult/i.test(priceRaw) ||
      Number.isNaN(numericPrice);

    const duration = Math.max(10, parseInt(durationRaw.replace(/\D/g, ''), 10) || 45);
    const pricingType: 'fixed' | 'variable' = isExplicitVariable ? 'variable' : 'fixed';
    const price = pricingType === 'fixed' ? Math.max(0, numericPrice) : 0;
    const priceLabel =
      pricingType === 'variable'
        ? priceRaw || 'Depends on length'
        : undefined;

    services.push({
      category,
      section,
      name,
      description: notes || `${category} (${section === 'UNISEX' ? 'Unisex' : section})`,
      duration_minutes: duration,
      price,
      pricing_type: pricingType,
      price_label: priceLabel,
      notes: notes || undefined,
      image_url: getCategoryVisualUrl(category, section, idx),
      required_product_tags: linkedItem ? [linkedItem.toLowerCase()] : [],
      is_popular: popularRaw === 'yes' || popularRaw === 'true' || popularRaw === '1',
    });
  });

  return {
    services,
    inventory: [],
    detectedMemberDiscount,
    detectedGstPercent,
  };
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
    .filter(Boolean);
  if (lines.length === 0) return { services: [], inventory: [] };

  const delimiter = lines[0].includes('\t') ? '\t' : ',';
  const firstCols = parseCsvLine(lines[0], delimiter);
  const hasHeader = firstCols.some((c) =>
    /^(section|gender|category|service|service name|price|rate|pricing type)/i.test(c)
  );

  const startsWithSection = /^(women|men|unisex|ladies|gents)$/i.test(firstCols[0] || '');
  const headers = hasHeader
    ? firstCols
    : startsWithSection
    ? ['Section', 'Category', 'Service Name', 'Price', 'Duration_Mins', 'Notes']
    : ['Service Name', 'Category', 'Price', 'Duration_Mins', 'Popular'];
  const dataLines = hasHeader ? lines.slice(1) : lines;

  const rowObjects: Record<string, unknown>[] = dataLines.map((line) => {
    const vals = parseCsvLine(line, delimiter);
    const obj: Record<string, unknown> = {};
    headers.forEach((h, i) => {
      obj[h] = vals[i] ?? '';
    });
    return obj;
  });

  return parseUniversalServiceRows(rowObjects);
}
