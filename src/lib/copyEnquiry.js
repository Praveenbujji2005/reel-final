function parseDateForDisplay(rawDate) {
  if (!rawDate) return null;

  if (rawDate instanceof Date) {
    return isNaN(rawDate.getTime()) ? null : { date: rawDate, utcCalendar: false };
  }

  if (typeof rawDate === 'object' && typeof rawDate.toDate === 'function') {
    try {
      const d = rawDate.toDate();
      return isNaN(d.getTime()) ? null : { date: d, utcCalendar: false };
    } catch {
      return null;
    }
  }

  if (typeof rawDate === 'object' && rawDate.seconds) {
    const d = new Date(rawDate.seconds * 1000);
    return isNaN(d.getTime()) ? null : { date: d, utcCalendar: false };
  }

  if (typeof rawDate === 'number') {
    const d = new Date(rawDate);
    return isNaN(d.getTime()) ? null : { date: d, utcCalendar: false };
  }

  if (typeof rawDate !== 'string') return null;
  const s = rawDate.trim();
  if (!s) return null;

  const ymdOnly = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
  if (ymdOnly) {
    const y = parseInt(ymdOnly[1], 10);
    const m = parseInt(ymdOnly[2], 10);
    const d = parseInt(ymdOnly[3], 10);
    const utcDate = new Date(Date.UTC(y, m - 1, d));
    return isNaN(utcDate.getTime()) ? null : { date: utcDate, utcCalendar: true };
  }

  const dmyOnly = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  if (dmyOnly) {
    const d = parseInt(dmyOnly[1], 10);
    const m = parseInt(dmyOnly[2], 10);
    const y = parseInt(dmyOnly[3], 10);
    const utcDate = new Date(Date.UTC(y, m - 1, d));
    return isNaN(utcDate.getTime()) ? null : { date: utcDate, utcCalendar: true };
  }

  const parsed = new Date(s);
  return isNaN(parsed.getTime()) ? null : { date: parsed, utcCalendar: false };
}

export function formatShootDateForCopy(rawDate) {
  if (!rawDate) return 'Not specified';
  const parsed = parseDateForDisplay(rawDate);
  if (!parsed) return String(rawDate).trim() || 'Not specified';

  const { date, utcCalendar } = parsed;
  const timeZone = utcCalendar ? 'UTC' : 'Asia/Kolkata';
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    weekday: 'long',
  }).formatToParts(date);

  const byType = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  if (byType.day && byType.month && byType.year && byType.weekday) {
    return `${byType.day}-${byType.month}-${byType.year} (${byType.weekday})`;
  }
  return String(rawDate).trim() || 'Not specified';
}

export function formatTime12hForCopy(rawTime) {
  const s = String(rawTime || '').trim();
  if (!s) return '';

  const amPmMatch = s.match(/^(\d{1,2})(?::(\d{2}))?\s*(AM|PM)$/i);
  if (amPmMatch) {
    const h = String(parseInt(amPmMatch[1], 10)).padStart(2, '0');
    const mins = amPmMatch[2] || '00';
    return `${h}:${mins} ${amPmMatch[3].toUpperCase()}`;
  }

  const match24 = s.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
  if (!match24) return s;

  let hours = parseInt(match24[1], 10);
  const mins = match24[2];
  if (isNaN(hours) || hours < 0 || hours > 23) return s;

  const period = hours >= 12 ? 'PM' : 'AM';
  hours = hours % 12 || 12;
  return `${String(hours).padStart(2, '0')}:${mins} ${period}`;
}

function extractFirstUrl(text) {
  const match = String(text || '').match(/https?:\/\/[^\s"'<>]+/i);
  if (!match) return '';
  return match[0].replace(/[.,;!?)]+$/, '');
}

export function extractLocationForCopy(inq) {
  if (!inq) return 'Bengaluru';

  const explicitUrl = String(inq.locationUrl || inq.googleMapsUrl || inq.mapUrl || '').trim();
  if (explicitUrl) return explicitUrl;

  const urlFromFields =
    extractFirstUrl(inq.location) ||
    extractFirstUrl(inq.locality) ||
    extractFirstUrl(inq.enquiryMessage) ||
    extractFirstUrl(inq.message) ||
    extractFirstUrl(inq.notes);
  if (urlFromFields) return urlFromFields;

  const textLoc = String(inq.location || inq.locality || inq.area || '').trim();
  if (textLoc) return textLoc;

  return String(inq.city || '').trim() || 'Bengaluru';
}

export function formatEnquiryForCopy(inq) {
  if (!inq) return '';

  const name = String(inq.customerName || inq.fullName || inq.name || 'Client').trim();
  const phone = String(inq.phone || 'Not provided').trim();
  const occasion = String(inq.selectedService || inq.serviceType || 'General Shoot').trim();
  const city = String(inq.city || 'Bengaluru').trim();
  const shootDate = formatShootDateForCopy(inq.eventDate || inq.date);

  let rawStart = String(inq.eventStartTime || inq.startTime || '').trim();
  let rawEnd = String(inq.eventEndTime || inq.endTime || '').trim();
  const combinedTime = String(inq.eventTime || inq.time || '').trim();

  if ((!rawStart || !rawEnd) && combinedTime) {
    const parts = combinedTime.split(/\s*(?:-|to)\s*/i);
    if (!rawStart && parts[0]) rawStart = parts[0].trim();
    if (!rawEnd && parts[1]) rawEnd = parts[1].trim();
  }

  const startTime = formatTime12hForCopy(rawStart) || 'Not specified';
  const endTime = formatTime12hForCopy(rawEnd) || 'Not specified';
  const locationValue = extractLocationForCopy(inq);

  return [
    `Name : ${name}`,
    `Phone : ${phone}`,
    `Occasion: ${occasion}`,
    `City: ${city}`,
    `Shoot Date: ${shootDate}`,
    `Start Time: ${startTime}`,
    `End Time: ${endTime}`,
    `location - ${locationValue}`,
  ].join('\n');
}

export async function copyTextToClipboard(text) {
  if (!text) return false;

  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {}
  }

  if (typeof document === 'undefined') return false;

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    textarea.style.left = '-9999px';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}
