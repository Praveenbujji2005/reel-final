'use client';

import React, { useEffect, useState } from 'react';
import Icon from '@/components/ui/Icon';

export function WhatsAppIcon({ className = 'w-4 h-4' }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.816 9.816 0 0012.04 2zm5.82 14.08c-.24.68-1.42 1.3-1.95 1.38-.5.07-1.12.1-1.81-.11-.42-.13-.96-.31-1.65-.61-2.91-1.26-4.81-4.18-4.96-4.38-.15-.19-1.18-1.57-1.18-2.99 0-1.42.75-2.12 1.01-2.41.27-.29.58-.36.77-.36.19 0 .39 0 .56.01.18.01.42-.07.66.5.24.58.82 2 .9 2.15.07.15.12.32.02.51-.1.19-.15.32-.29.49-.15.17-.31.38-.44.51-.15.15-.3.31-.13.61.17.29.75 1.24 1.62 2.01 1.12 1 2.06 1.31 2.35 1.46.29.15.46.12.63-.07.17-.19.73-.85.92-1.14.19-.29.39-.24.66-.15.27.1 1.71.81 2 .95.29.15.49.22.56.34.07.12.07.7-.17 1.38z" />
    </svg>
  );
}

export default function WhatsAppAlertsModal({
  isOpen,
  onClose,
  status,
  onStatusChange,
}) {
  const [phone, setPhone] = useState('+919880161474');
  const [enabled, setEnabled] = useState(true);
  const [greenApiUrl, setGreenApiUrl] = useState('https://api.green-api.com');
  const [greenApiInstanceId, setGreenApiInstanceId] = useState('');
  const [greenApiToken, setGreenApiToken] = useState('');
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [feedback, setFeedback] = useState(null);

  useEffect(() => {
    if (!isOpen) return;
    setFeedback(null);
    setGreenApiToken('');
    if (status) {
      setPhone(status.phone || '+919880161474');
      setEnabled(status.enabled !== false);
      setGreenApiUrl(status.greenApiUrl || 'https://api.green-api.com');
      setGreenApiInstanceId(status.greenApiInstanceId || '');
    }
  }, [isOpen, status]);

  if (!isOpen) return null;

  const buildPayload = () => ({
    phone: phone.trim(),
    enabled,
    greenApiUrl: greenApiUrl.trim() || undefined,
    greenApiInstanceId: greenApiInstanceId.trim() || undefined,
    greenApiToken: greenApiToken.trim() || undefined,
  });

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);

    try {
      const res = await fetch('/api/admin/whatsapp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(buildPayload()),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to save WhatsApp settings.');
      }
      onStatusChange?.(data);
      setGreenApiToken('');
      setFeedback({
        type: 'success',
        text: data.configured
          ? `Saved! Green-API WhatsApp alerts ${data.enabled ? 'active' : 'paused'} for ${data.displayPhone}.`
          : 'Saved preferences. Enter Green-API idInstance and apiTokenInstance to activate.',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err.message || 'Could not save settings.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleSendTest = async () => {
    setTesting(true);
    setFeedback(null);

    try {
      const res = await fetch('/api/admin/whatsapp', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(buildPayload()),
      });
      const data = await res.json();
      if (!res.ok || !data.sent) {
        throw new Error(data.error || 'Could not send test WhatsApp message.');
      }
      setFeedback({
        type: 'success',
        text: `Test WhatsApp sent to ${data.phone}. Check your WhatsApp messages!`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err.message || 'Test message failed.',
      });
    } finally {
      setTesting(false);
    }
  };

  return (
    <div
      data-lenis-prevent
      className="fixed inset-0 z-[100060] flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-fadeIn overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl bg-[#161216] border border-[#25D366]/35 p-5 sm:p-6 shadow-2xl relative text-white my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 pb-4 border-b border-white/10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#25D366]/15 border border-[#25D366]/35 text-[#25D366] flex items-center justify-center shrink-0">
              <WhatsAppIcon className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-extrabold text-white tracking-tight">
                Auto WhatsApp Alerts
              </h3>
              <p className="text-xs text-text-muted">
                Send new enquiry details automatically to your WhatsApp via Green-API.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-white/5 text-white/60 cursor-pointer shrink-0"
            aria-label="Close modal"
          >
            <Icon name="close" size={16} />
          </button>
        </div>

        <div className="mt-4 rounded-xl bg-white/[0.03] border border-white/10 p-3.5 space-y-2 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="font-bold text-white uppercase tracking-wider text-[11px]">
              Green-API Free Setup
            </span>
            <a
              href="https://console.green-api.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#25D366] font-semibold inline-flex items-center gap-1 text-[11px]"
            >
              <span>Open Green-API Console</span>
              <Icon name="open_in_new" size={12} />
            </a>
          </div>
          <ol className="list-decimal list-inside space-y-1 text-text-muted leading-relaxed">
            <li>
              Sign up at Green-API and click <span className="text-white font-semibold">Create Instance → Developer (Free)</span>.
            </li>
            <li>
              Scan the QR code under <span className="text-white font-semibold">WhatsApp → Linked Devices</span> (supports linking <span className="text-white font-semibold">+91 98801 61474</span> to text itself or using a second sender number).
            </li>
            <li>
              Copy your <span className="text-white font-semibold">apiUrl</span>, <span className="text-white font-semibold">idInstance</span>, and <span className="text-white font-semibold">apiTokenInstance</span> below.
            </li>
          </ol>
        </div>

        <form onSubmit={handleSave} className="mt-4 space-y-3">
          <div className="flex items-center justify-between rounded-xl bg-white/[0.03] border border-white/10 px-3.5 py-2.5">
            <div>
              <div className="text-xs font-bold text-white">Auto-Send on New Enquiry</div>
              <div className="text-[11px] text-text-muted">
                {status?.configured
                  ? `Green-API configured (${status.maskedApiKey})`
                  : 'Enter Green-API credentials below to activate'}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setEnabled((prev) => !prev)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer transition-all ${
                enabled
                  ? 'bg-[#25D366]/20 border-[#25D366]/45 text-[#25D366]'
                  : 'bg-white/5 border-white/15 text-text-muted'
              }`}
            >
              {enabled ? 'ON' : 'PAUSED'}
            </button>
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-text-muted mb-1">
              Recipient WhatsApp Number
            </label>
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+919880161474"
              className="w-full px-3.5 py-2 rounded-xl bg-black/40 border border-white/15 text-sm text-white placeholder-white/30 focus:outline-none focus:border-[#25D366]/60 font-mono"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-text-muted mb-1">
              Green-API Host URL (apiUrl)
            </label>
            <input
              type="text"
              value={greenApiUrl}
              onChange={(e) => setGreenApiUrl(e.target.value)}
              placeholder="https://1101.api.green-api.com"
              className="w-full px-3.5 py-2 rounded-xl bg-black/40 border border-white/15 text-xs sm:text-sm text-white placeholder-white/30 focus:outline-none focus:border-[#25D366]/60 font-mono"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-text-muted mb-1">
                idInstance
              </label>
              <input
                type="text"
                value={greenApiInstanceId}
                onChange={(e) => setGreenApiInstanceId(e.target.value)}
                placeholder="e.g. 1101987654"
                className="w-full px-3.5 py-2 rounded-xl bg-black/40 border border-white/15 text-sm text-white placeholder-white/30 focus:outline-none focus:border-[#25D366]/60 font-mono"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-text-muted mb-1">
                apiTokenInstance
              </label>
              <input
                type="password"
                value={greenApiToken}
                onChange={(e) => setGreenApiToken(e.target.value)}
                placeholder={
                  status?.maskedGreenApiToken
                    ? `Saved (${status.maskedGreenApiToken})`
                    : 'Paste token'
                }
                className="w-full px-3.5 py-2 rounded-xl bg-black/40 border border-white/15 text-sm text-white placeholder-white/35 focus:outline-none focus:border-[#25D366]/60 font-mono"
              />
            </div>
          </div>

          {status?.previewText && (
            <div className="rounded-xl bg-black/40 border border-white/10 p-3">
              <div className="text-[10px] font-bold uppercase tracking-wider text-text-muted mb-1.5">
                WhatsApp Message Format Preview
              </div>
              <pre className="text-[11px] text-white/85 font-mono whitespace-pre-wrap leading-relaxed">
                {status.previewText}
              </pre>
            </div>
          )}

          {!status?.envConfigured && (
            <div className="px-3 py-2 rounded-xl bg-amber-500/10 border border-amber-500/25 text-[11px] text-amber-200 leading-relaxed">
              For permanent production delivery on Vercel, add{' '}
              <code className="font-mono text-white">WHATSAPP_ADMIN_NUMBER=&quot;+919880161474&quot;</code>,{' '}
              <code className="font-mono text-white">GREEN_API_URL</code>,{' '}
              <code className="font-mono text-white">GREEN_API_ID_INSTANCE</code>, and{' '}
              <code className="font-mono text-white">GREEN_API_TOKEN_INSTANCE</code> in Vercel Environment Variables.
            </div>
          )}

          {feedback && (
            <div
              className={`px-3.5 py-2.5 rounded-xl border text-xs flex items-start gap-2 ${
                feedback.type === 'success'
                  ? 'bg-[#25D366]/15 border-[#25D366]/40 text-emerald-200'
                  : 'bg-red-500/15 border-red-500/40 text-red-200'
              }`}
            >
              <Icon
                name={feedback.type === 'success' ? 'check_circle' : 'error'}
                size={15}
                className="shrink-0 mt-0.5"
              />
              <span>{feedback.text}</span>
            </div>
          )}

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={handleSendTest}
              disabled={testing || saving}
              className="px-4 py-2.5 rounded-xl bg-white/[0.08] border border-white/15 text-white font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer transition-all active:scale-95 disabled:opacity-50"
            >
              <Icon name="send" size={14} />
              <span>{testing ? 'Sending Test...' : 'Send Test WhatsApp'}</span>
            </button>

            <button
              type="submit"
              disabled={saving || testing}
              className="px-4 py-2.5 rounded-xl bg-[#25D366] text-black font-extrabold text-xs uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer transition-all active:scale-95 disabled:opacity-50"
            >
              <Icon name="check" size={14} />
              <span>{saving ? 'Saving...' : 'Save Settings'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
