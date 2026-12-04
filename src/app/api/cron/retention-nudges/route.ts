import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export const dynamic = 'force-dynamic';

function getSupabaseServer() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  return createClient(url, key);
}

async function dispatchWhatsAppMessage(params: {
  phoneNumberId?: string;
  accessToken?: string;
  n8nWebhookUrl?: string;
  toPhone: string;
  messageBody: string;
  salonName: string;
  eventType: string;
}) {
  const cleanDigits = params.toPhone.replace(/\D/g, '');
  if (!cleanDigits || cleanDigits.length < 10) return { sent: false, channel: 'none' };
  const intlPhone = cleanDigits.length === 10 ? `91${cleanDigits}` : cleanDigits;

  if (params.phoneNumberId && params.accessToken) {
    try {
      const res = await fetch(`https://graph.facebook.com/v21.0/${params.phoneNumberId}/messages`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${params.accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: intlPhone,
          type: 'text',
          text: { body: params.messageBody },
        }),
      });
      if (res.ok) return { sent: true, channel: 'meta_cloud_api' };
    } catch {
      // fall through to n8n webhook if configured
    }
  }

  if (params.n8nWebhookUrl) {
    try {
      const res = await fetch(params.n8nWebhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          salonName: params.salonName,
          eventType: params.eventType,
          toPhone: intlPhone,
          message: params.messageBody,
          sentAt: new Date().toISOString(),
        }),
      });
      if (res.ok) return { sent: true, channel: 'n8n_webhook' };
    } catch {
      // ignore
    }
  }

  return { sent: false, channel: 'queued' };
}

export async function GET() {
  const sb = getSupabaseServer();
  const today = new Date().toISOString().slice(0, 10);
  const processed: { salon: string; dueClients: number; dispatched: number }[] = [];

  if (!sb) {
    return NextResponse.json({
      ok: true,
      mode: 'background_automation',
      message: 'Supabase not configured on server; cron idle.',
      processed,
    });
  }

  try {
    const { data: salons } = await sb
      .from('salons')
      .select('id, name, retention_auto_enabled, whatsapp_phone_number_id, whatsapp_access_token_enc, n8n_retention_webhook_url, loyalty_reward_text')
      .eq('retention_auto_enabled', true);

    for (const salon of salons || []) {
      const { data: customers } = await sb
        .from('customers')
        .select('*')
        .eq('salon_id', salon.id);

      const due = (customers || []).filter((c) => {
        const dueByDate = c.next_nudge_date && c.next_nudge_date <= today;
        const expirySoon =
          c.coupon_expires_at &&
          !c.coupon_redeemed &&
          (new Date(c.coupon_expires_at).getTime() - Date.now()) / 86400000 <= 7;
        return (dueByDate || expirySoon) && c.nudge_status !== 'Auto-Sent via WhatsApp Business ✓';
      });

      let dispatched = 0;
      for (const client of due) {
        const msg = `Hi ${client.customer_name || 'Guest'}! Time for your next refresh at ${salon.name}. Book in 3 taps to keep your VIP Loyalty streak active!`;
        const res = await dispatchWhatsAppMessage({
          phoneNumberId: salon.whatsapp_phone_number_id,
          accessToken: salon.whatsapp_access_token_enc,
          n8nWebhookUrl: salon.n8n_retention_webhook_url,
          toPhone: client.customer_phone || '',
          messageBody: msg,
          salonName: salon.name,
          eventType: 'touch_2_regrowth_nudge',
        });
        if (res.sent) {
          dispatched++;
          await sb
            .from('customers')
            .update({
              last_nudged_at: new Date().toISOString(),
              nudge_status: 'Auto-Sent via WhatsApp Business ✓',
            })
            .eq('id', client.id);
        }
      }

      processed.push({ salon: salon.name, dueClients: due.length, dispatched });
    }

    return NextResponse.json({
      ok: true,
      mode: 'background_automation',
      runDate: today,
      processed,
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: (err as Error)?.message || 'Cron execution error' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      salonId?: string;
      salonName?: string;
      eventType?: string;
      customerName?: string;
      customerPhone?: string;
      branchManagerWhatsapp?: string;
      ownerWhatsapp?: string;
      feedbackNote?: string;
      phoneNumberId?: string;
      accessToken?: string;
      n8nWebhookUrl?: string;
    };

    const isManagerAlert = body.eventType === 'needs_tweaking' || body.eventType === 'client_rescheduled';
    const messageBody =
      body.eventType === 'needs_tweaking'
        ? `[Private Salon Care Shield] ${body.customerName || 'A client'} (${body.customerPhone || 'N/A'}) requested a tweak at ${body.salonName || 'your salon'}: "${body.feedbackNote || 'Please reach out privately.'}"`
        : body.eventType === 'client_rescheduled'
        ? `[Client Reschedule] ${body.customerName || 'A client'} (${body.customerPhone || 'N/A'}) at ${body.salonName || 'your salon'}: ${body.feedbackNote || 'Slot updated.'}`
        : `Hi ${body.customerName || 'Guest'}, thank you for visiting ${body.salonName || 'our salon'}!`;

    const recipients =
      body.eventType === 'client_rescheduled'
        ? Array.from(new Set([body.branchManagerWhatsapp, body.ownerWhatsapp].filter(Boolean) as string[]))
        : [isManagerAlert ? body.branchManagerWhatsapp || '' : body.customerPhone || ''];

    const dispatchRes = await dispatchWhatsAppMessage({
      phoneNumberId: body.phoneNumberId,
      accessToken: body.accessToken,
      n8nWebhookUrl: body.n8nWebhookUrl,
      toPhone: recipients[0] || '',
      messageBody,
      salonName: body.salonName || 'Salon',
      eventType: body.eventType || 'retention_event',
    });

    if (recipients[1]) {
      await dispatchWhatsAppMessage({
        phoneNumberId: body.phoneNumberId,
        accessToken: body.accessToken,
        n8nWebhookUrl: body.n8nWebhookUrl,
        toPhone: recipients[1],
        messageBody,
        salonName: body.salonName || 'Salon',
        eventType: body.eventType || 'retention_event',
      });
    }

    return NextResponse.json({
      ok: true,
      mode: 'background_automation',
      ...dispatchRes,
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: (err as Error)?.message || 'Webhook error' },
      { status: 500 }
    );
  }
}
