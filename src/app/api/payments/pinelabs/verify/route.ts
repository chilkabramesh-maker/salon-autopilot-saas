import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { supabase, isSupabaseConfigured } from '@/lib/supabaseClient';

// In-memory replay lock for serverless instances without Supabase
const usedPaymentIds = new Set<string>();

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      salonId,
      pine_order_id,
      pine_payment_id,
      amount_paise,
      signature,
      order_token,
      sandbox,
    } = body as {
      salonId: string;
      pine_order_id: string;
      pine_payment_id: string;
      amount_paise: number;
      signature?: string;
      order_token?: string;
      sandbox?: boolean;
    };

    if (!pine_order_id || !pine_payment_id || !amount_paise) {
      return NextResponse.json({ error: 'Missing required payment verification fields' }, { status: 400 });
    }

    // Layer 3 Anti-Fraud: Replay Lock check on pine_payment_id
    if (usedPaymentIds.has(pine_payment_id)) {
      return NextResponse.json(
        { error: 'Replay detected: payment_id already consumed' },
        { status: 409 }
      );
    }

    if (isSupabaseConfigured && supabase) {
      const { data: existingTx } = await supabase
        .from('payment_transactions')
        .select('id, pine_payment_id, status')
        .eq('pine_payment_id', pine_payment_id)
        .maybeSingle();

      if (existingTx) {
        return NextResponse.json(
          { error: 'Replay detected: payment_id locked in database' },
          { status: 409 }
        );
      }
    }

    // Layer 4 Anti-Fraud: Cryptographic HMAC-SHA256 Verification
    const secret = process.env.PINELABS_DEFAULT_SECRET || 'bravik-sandbox-secret';
    let verified = false;

    if (sandbox && order_token) {
      const expectedToken = crypto
        .createHmac('sha256', secret)
        .update(`${pine_order_id}|${amount_paise}|${salonId}`)
        .digest('hex');
      if (
        expectedToken.length === order_token.length &&
        crypto.timingSafeEqual(Buffer.from(expectedToken), Buffer.from(order_token))
      ) {
        verified = true;
      }
    } else if (signature) {
      const expectedSig = crypto
        .createHmac('sha256', secret)
        .update(`${pine_order_id}|${pine_payment_id}|${amount_paise}`)
        .digest('hex');
      if (
        expectedSig.length === signature.length &&
        crypto.timingSafeEqual(Buffer.from(expectedSig), Buffer.from(signature))
      ) {
        verified = true;
      }
    }

    if (!verified) {
      return NextResponse.json(
        { error: 'Cryptographic signature mismatch — payment rejected' },
        { status: 403 }
      );
    }

    usedPaymentIds.add(pine_payment_id);

    if (isSupabaseConfigured && supabase) {
      await supabase
        .from('payment_transactions')
        .update({
          pine_payment_id,
          status: 'verified_paid',
          signature_verified: true,
        })
        .eq('pine_order_id', pine_order_id);
    }

    return NextResponse.json({
      verified: true,
      badge: 'VERIFIED PAID (Pine Labs)',
      pine_order_id,
      pine_payment_id,
      amount_paise,
    });
  } catch (err) {
    return NextResponse.json(
      { error: (err as Error)?.message || 'Verification failed' },
      { status: 500 }
    );
  }
}
