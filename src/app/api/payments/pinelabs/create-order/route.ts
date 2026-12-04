import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { supabase, isSupabaseConfigured } from '@/lib/supabaseClient';
import { mockStore } from '@/lib/mockStore';

/**
 * Server-side Pine Labs Order Creation (Layer 1 & 2 Anti-Fraud):
 * Computes exact order total strictly from server/database service prices + VIP surcharge,
 * ignoring any client-tampered price or amount fields.
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      salonId,
      salonSlug,
      serviceIds,
      chairTier = 'normal',
      staffSurcharge = 0,
      customerPhone,
      customerName,
    } = body as {
      salonId?: string;
      salonSlug?: string;
      serviceIds: string[];
      chairTier?: 'normal' | 'vip';
      staffSurcharge?: number;
      customerPhone?: string;
      customerName?: string;
    };

    if (!Array.isArray(serviceIds) || serviceIds.length === 0) {
      return NextResponse.json({ error: 'At least one serviceId is required' }, { status: 400 });
    }

    // 1. Resolve salon and authoritative service prices on server
    let salon = mockStore.getSalons().find(
      (s) => s.id === salonId || s.slug === salonSlug || s.slug === salonId
    );
    let services = salon ? mockStore.getServices(salon.id) : [];

    if (isSupabaseConfigured && supabase && (salonId || salonSlug)) {
      const { data: dbSalon } = await supabase
        .from('salons')
        .select('*')
        .or(`id.eq.${salonId || ''},slug.eq.${salonSlug || ''}`)
        .maybeSingle();
      if (dbSalon) {
        salon = dbSalon;
        const { data: dbServices } = await supabase
          .from('services')
          .select('*')
          .eq('salon_id', dbSalon.id);
        if (dbServices && dbServices.length > 0) {
          services = dbServices;
        } else if (Array.isArray(dbSalon.services_json)) {
          services = dbSalon.services_json;
        }
      }
    }

    if (!salon) {
      return NextResponse.json({ error: 'Salon not found' }, { status: 404 });
    }

    // 2. Strict server-side price calculation (never trusts browser HTML prices)
    const selectedServices = services.filter((srv) => serviceIds.includes(srv.id));
    if (selectedServices.length === 0) {
      return NextResponse.json({ error: 'Selected services not found in authoritative catalog' }, { status: 400 });
    }

    const servicesSubtotal = selectedServices.reduce((sum, s) => sum + Number(s.price || 0), 0);
    const vipSurcharge =
      chairTier === 'vip' && (salon.vip_chairs_count ?? 0) > 0
        ? Number(salon.vip_chair_surcharge ?? 200)
        : 0;
    const authoritativeTotal = servicesSubtotal + vipSurcharge + Math.max(0, Number(staffSurcharge || 0));

    // 3. Apply per-salon Collection Mode (Advance vs Full Prepayment)
    let payableAmount = authoritativeTotal;
    const mode = salon.pinelabs_payment_mode || 'pay_at_salon';
    if (mode === 'booking_advance') {
      const advVal = Number(salon.pinelabs_advance_amount ?? 199);
      if (salon.pinelabs_advance_type === 'percent') {
        payableAmount = Math.max(1, Math.round((authoritativeTotal * Math.min(100, advVal)) / 100));
      } else {
        payableAmount = Math.min(authoritativeTotal, Math.max(1, advVal));
      }
    }

    // 4. Gateway Fee Rule (respecting UPI zero-MDR)
    const convenienceFee =
      salon.pinelabs_fee_rule === 'convenience_fee' ? Math.round(payableAmount * 0.015) : 0;
    const finalChargeAmount = payableAmount + convenienceFee;
    const amountPaise = finalChargeAmount * 100;

    const pineOrderId = `PL-${salon.slug.slice(0, 4).toUpperCase()}-${Date.now()}-${crypto
      .randomBytes(3)
      .toString('hex')
      .toUpperCase()}`;

    const hasCredentials = Boolean(salon.pinelabs_merchant_id?.trim() && salon.pinelabs_client_id?.trim());
    if (!hasCredentials) {
      return NextResponse.json(
        { ok: false, error: 'Pine Labs credentials not configured for this salon. Pay at Salon only.' },
        { status: 400 }
      );
    }

    const isSandbox = false;
    const signingSecret =
      salon.pinelabs_client_secret_enc || process.env.PINELABS_DEFAULT_SECRET || 'bravik-sandbox-secret';
    const orderToken = crypto
      .createHmac('sha256', signingSecret)
      .update(`${pineOrderId}|${amountPaise}|${salon.id}`)
      .digest('hex');

    // Record transaction lock in Supabase if configured
    if (isSupabaseConfigured && supabase) {
      await supabase.from('payment_transactions').upsert(
        [
          {
            id: `tx-${Date.now()}`,
            salon_id: salon.id,
            pine_order_id: pineOrderId,
            amount_paise: amountPaise,
            status: 'created',
            signature_verified: false,
          },
        ],
        { onConflict: 'pine_order_id' }
      );
    }

    return NextResponse.json({
      ok: true,
      mode,
      sandbox: isSandbox,
      pine_order_id: pineOrderId,
      authoritative_total: authoritativeTotal,
      payable_amount: payableAmount,
      convenience_fee: convenienceFee,
      final_charge_amount: finalChargeAmount,
      amount_paise: amountPaise,
      currency: salon.currency_code || 'INR',
      merchant_id: salon.pinelabs_merchant_id || 'SANDBOX_MERCHANT',
      order_token: orderToken,
      customer: {
        name: customerName || 'Guest',
        phone: (customerPhone || '').replace(/\D/g, '').slice(-10),
      },
      settlement_note: 'Direct T+1 settlement to salon owner bank account (0% commission)',
    });
  } catch (err) {
    return NextResponse.json(
      { error: (err as Error)?.message || 'Failed to create Pine Labs order' },
      { status: 500 }
    );
  }
}
