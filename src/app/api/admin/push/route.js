import { NextResponse } from 'next/server';
import { isRequestAdmin } from '@/lib/auth';
import {
  deleteAdminPushSubscription,
  getWebPushConfig,
  listAdminPushSubscriptions,
  saveAdminPushSubscription,
  sendWebPushToAllAdmins,
} from '@/lib/webPushServer';

export async function GET(request) {
  try {
    if (!isRequestAdmin(request)) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized: Admin privileges required.' },
        { status: 401 }
      );
    }

    const cfg = getWebPushConfig();
    const subs = await listAdminPushSubscriptions();

    return NextResponse.json({
      success: true,
      configured: cfg.configured,
      publicKey: cfg.publicKey,
      subscriptionCount: subs.length,
    });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to read push notification configuration.' },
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
    const subscription = body.subscription || body;
    const userAgent = request.headers.get('user-agent') || '';
    const adminEmail = body.adminEmail || 'admin@reelxpress.com';

    const saved = await saveAdminPushSubscription(subscription, {
      userAgent,
      adminEmail,
    });
    const subs = await listAdminPushSubscriptions();

    return NextResponse.json({
      success: true,
      id: saved.id,
      subscriptionCount: subs.length,
    });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to register device for push alerts.' },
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
    const result = await sendWebPushToAllAdmins(
      {
        title: 'Test Alert: New Contact Query',
        body: 'Chrome background push alerts are working on this device.',
        url: '/admin/inquiries',
        tag: `reelxpress-push-test-${Date.now()}`,
      },
      body.subscription || null
    );

    return NextResponse.json({
      success: true,
      ...result,
    });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to send test push notification.' },
      { status: 500 }
    );
  }
}

export async function DELETE(request) {
  try {
    if (!isRequestAdmin(request)) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized: Admin privileges required.' },
        { status: 401 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const endpoint = body.endpoint || '';
    if (!endpoint) {
      return NextResponse.json(
        { success: false, error: 'Missing push endpoint.' },
        { status: 400 }
      );
    }

    await deleteAdminPushSubscription(endpoint);
    return NextResponse.json({ success: true });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to unregister push device.' },
      { status: 500 }
    );
  }
}
