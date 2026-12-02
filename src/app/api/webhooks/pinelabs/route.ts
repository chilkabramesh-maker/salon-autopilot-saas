import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { supabase, isSupabaseConfigured } from '@/lib/supabaseClient';

const processedWebhookEvents = new Set<string>();

/**
 * Pine Labs Plural Webhook Endpoint (/api/webhooks/pinelabs)
 * Enforces HMAC-SHA256 signature verification and idempotent replay protection.
 */
export async function POST(req: NextRequest) {
  try {
    const rawBody = await req.text();
    const signatureHeader =
      req.headers.get('x-verify') ||
      req.headers.get('x-pinelabs-signature') ||
      '';

    const webhookSecret = process.env.PINELABS_WEBHOOK_SECRET || process.env.PINELABS_DEFAULT_SECRET || 'bravik-sandbox-secret';
    const expectedSig = crypto
      .createHmac('sha256', webhookSecret)
      .update(rawBody)
      .digest('hex');

    if (
      !signatureHeader ||
      signatureHeader.length !== expectedSig.length ||
      !crypto.timingSafeEqual(Buffer.from(signatureHeader), Buffer.from(expectedSig))
    ) {
      return NextResponse.json({ error: 'Invalid webhook HMAC signature' }, { status: 401 });
    }

    const payload = JSON.parse(rawBody);
    const orderId = String(payload?.order_id || payload?.pine_order_id || '');
    const paymentId = String(payload?.payment_id || payload?.pine_payment_id || '');
    const eventKey = `${orderId}:${paymentId}`;

    if (processedWebhookEvents.has(eventKey)) {
      return NextResponse.json({ ok: true, deduplicated: true });
    }
    processedWebhookEvents.add(eventKey);

    if (isSupabaseConfigured && supabase && orderId) {
      await supabase
        .from('payment_transactions')
        .update({
          pine_payment_id: paymentId || undefined,
          status: payload?.status === 'CHARGED' || payload?.status === 'SUCCESS' ? 'verified_paid' : 'webhook_received',
          signature_verified: true,
        })
        .eq('pine_order_id', orderId);
    }

    return NextResponse.json({ ok: true, received: true, orderId });
  } catch (err) {
    return NextResponse.json(
      { error: (err as Error)?.message || 'Webhook processing error' },
      { status: 500 }
    );
  }
}
