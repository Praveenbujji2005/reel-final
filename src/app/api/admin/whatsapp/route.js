import { NextResponse } from 'next/server';
import { isRequestAdmin } from '@/lib/auth';
import { sanitizeString } from '@/lib/sanitize';
import {
  formatEnquiryWhatsAppText,
  getPublicWhatsAppStatus,
  saveWhatsAppAlertSettings,
  sendWhatsAppAlert,
} from '@/lib/whatsappNotifier';

const SAMPLE_ENQUIRY = {
  customerName: 'Test Client',
  phone: '9481742546',
  selectedService: 'Car delivery',
  city: 'Bengaluru',
  eventDate: new Date().toISOString().slice(0, 10),
  eventStartTime: '16:00',
  eventEndTime: '17:00',
  locationUrl: 'https://maps.google.com/?q=Bengaluru',
};

export async function GET(request) {
  try {
    if (!isRequestAdmin(request)) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized: Admin privileges required.' },
        { status: 401 }
      );
    }

    return NextResponse.json({
      success: true,
      ...getPublicWhatsAppStatus(),
      previewText: formatEnquiryWhatsAppText(SAMPLE_ENQUIRY),
    });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load WhatsApp alert settings.' },
      { status: 500 }
    );
  }
}

export async function POST(request) {
  try {
    if (!isRequestAdmin(request)) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized: Admin privileges required.' },
        { status: 401 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const provider = typeof body.provider === 'string' ? sanitizeString(body.provider, 24) : undefined;
    const phone = typeof body.phone === 'string' ? sanitizeString(body.phone, 30) : undefined;
    const enabled = typeof body.enabled === 'boolean' ? body.enabled : undefined;
    const greenApiUrl =
      typeof body.greenApiUrl === 'string' ? sanitizeString(body.greenApiUrl, 200) : undefined;
    const greenApiInstanceId =
      typeof body.greenApiInstanceId === 'string'
        ? sanitizeString(body.greenApiInstanceId, 80)
        : undefined;
    const greenApiToken =
      typeof body.greenApiToken === 'string'
        ? sanitizeString(body.greenApiToken, 160)
        : undefined;
    const textmebotApiKey =
      typeof body.textmebotApiKey === 'string'
        ? sanitizeString(body.textmebotApiKey, 160)
        : undefined;
    const callmebotApiKey =
      typeof body.callmebotApiKey === 'string'
        ? sanitizeString(body.callmebotApiKey, 160)
        : typeof body.apiKey === 'string'
        ? sanitizeString(body.apiKey, 160)
        : undefined;

    const { status, storageTarget } = saveWhatsAppAlertSettings({
      provider,
      phone,
      enabled,
      greenApiUrl,
      greenApiInstanceId,
      greenApiToken,
      textmebotApiKey,
      callmebotApiKey,
    });

    return NextResponse.json({
      success: true,
      ...status,
      storageTarget,
      previewText: formatEnquiryWhatsAppText(SAMPLE_ENQUIRY),
    });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to update WhatsApp alert settings.' },
      { status: 400 }
    );
  }
}

export async function PUT(request) {
  try {
    if (!isRequestAdmin(request)) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized: Admin privileges required.' },
        { status: 401 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const messageText = formatEnquiryWhatsAppText(body.enquiry || SAMPLE_ENQUIRY);

    const result = await sendWhatsAppAlert(messageText, {
      provider: typeof body.provider === 'string' ? sanitizeString(body.provider, 24) : undefined,
      phone:
        typeof body.phone === 'string' && body.phone.trim()
          ? sanitizeString(body.phone, 30)
          : undefined,
      greenApiUrl:
        typeof body.greenApiUrl === 'string' && body.greenApiUrl.trim()
          ? sanitizeString(body.greenApiUrl, 200)
          : undefined,
      greenApiInstanceId:
        typeof body.greenApiInstanceId === 'string' && body.greenApiInstanceId.trim()
          ? sanitizeString(body.greenApiInstanceId, 80)
          : undefined,
      greenApiToken:
        typeof body.greenApiToken === 'string' && body.greenApiToken.trim()
          ? sanitizeString(body.greenApiToken, 160)
          : undefined,
      textmebotApiKey:
        typeof body.textmebotApiKey === 'string' && body.textmebotApiKey.trim()
          ? sanitizeString(body.textmebotApiKey, 160)
          : undefined,
      callmebotApiKey:
        typeof body.callmebotApiKey === 'string' && body.callmebotApiKey.trim()
          ? sanitizeString(body.callmebotApiKey, 160)
          : typeof body.apiKey === 'string' && body.apiKey.trim()
          ? sanitizeString(body.apiKey, 160)
          : undefined,
      forceSend: true,
    });

    return NextResponse.json(
      {
        success: Boolean(result.ok),
        sent: Boolean(result.ok),
        ...result,
        messagePreview: messageText,
      },
      { status: result.ok ? 200 : result.skipped ? 400 : 502 }
    );
  } catch (err) {
    return NextResponse.json(
      { success: false, sent: false, error: err?.message || 'Failed to send test WhatsApp message.' },
      { status: 500 }
    );
  }
}
