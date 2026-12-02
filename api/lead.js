/**
 * Wise Partners — lead endpoint (Vercel Serverless Function)
 * الفورم → /api/lead → (1) إيميل عن طريق Resend  (2) صف في Google Sheet عن طريق Apps Script
 *
 * Environment Variables (Vercel → Project → Settings → Environment Variables):
 *   RESEND_API_KEY   (مطلوب)  مفتاح Resend
 *   MAIL_FROM        (اختياري) الافتراضي: Wise Partners Leads <leads@leads.mohabdo.com>
 *   MAIL_TO          (اختياري) إيميلات مفصولة بفاصلة. الافتراضي: asobhi476@gmail.com
 *   MAIL_BCC         (اختياري) الافتراضي: Muha.abdo@gmail.com
 *   SHEET_ENDPOINT   (اختياري) رابط Apps Script. الافتراضي: الرابط الحالي
 */
const DEFAULTS = {
  from: 'Wise Partners Leads <leads@leads.mohabdo.com>',
  to: 'asobhi476@gmail.com',
  bcc: 'Muha.abdo@gmail.com',
  sheet: 'https://script.google.com/macros/s/AKfycbyOAyUqGSK5Z-FpbEuyp2SMbYnuYvl1yG8N7bgieu1J0Oli4hmHkuB0Cc6ToshN8HXgkQ/exec',
};
const ALLOWED = ['wisepartners-eg.com', 'www.wisepartners-eg.com', 'localhost', '127.0.0.1'];
const FIELDS = ['name', 'phone', 'project', 'unit_type', 'form', 'page', 'page_type',
  'gclid', 'gbraid', 'wbraid', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content'];

const hits = new Map(); // rate limit بسيط لكل instance

function list(v, d) { return String(v || d || '').split(',').map((s) => s.trim()).filter(Boolean); }
function esc(s) {
  return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
function cairoTime() {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false,
  }).formatToParts(new Date()).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}:${p.second}`;
}
function source(d) {
  if (d.gclid || d.gbraid || d.wbraid) return 'Google Ads';
  if (d.utm_source) return d.utm_source + (d.utm_medium ? ' / ' + d.utm_medium : '');
  return 'زيارة مباشرة / غير معروف';
}
function formLabel(f) {
  return { unit_popup: 'بوب أب أنواع الوحدات', register_section: 'فورم التسجيل أسفل الصفحة' }[f] || f || 'فورم التسجيل';
}

function leadHtml(d) {
  const navy = '#0A2472', amber = '#FFBA08', ink = '#1B2340', muted = '#6B7390', line = '#E6E9F2';
  const phone = String(d.phone || '').replace(/[^\d+]/g, ''), wa = phone.replace(/^\+/, '');
  const row = (label, value) => !value ? '' :
    `<tr><td style="padding:12px 0;border-bottom:1px solid ${line};color:${muted};font-size:14px;width:120px;vertical-align:top">${label}</td>` +
    `<td style="padding:12px 0;border-bottom:1px solid ${line};color:${ink};font-size:15px;font-weight:700">${value}</td></tr>`;
  const rows =
    row('الاسم', esc(d.name)) +
    row('الموبايل', `<a href="tel:${esc(phone)}" dir="ltr" style="color:${navy};text-decoration:none">${esc(d.phone)}</a>`) +
    row('المشروع', d.project ? `<span dir="ltr">${esc(d.project)}</span>` : '') +
    row('نوع الوحدة', esc(d.unit_type)) +
    row('المصدر', esc(source(d))) +
    row('الحملة', esc(d.utm_campaign)) +
    row('الكلمة', esc(d.utm_term)) +
    row('الفورم', esc(formLabel(d.form))) +
    row('الصفحة', d.page ? `<a href="${esc(d.page)}" style="color:${navy}">${esc(d.page.replace(/^https?:\/\//, ''))}</a>` : '') +
    row('الوقت', `<span dir="ltr">${esc(d.time)}</span> بتوقيت القاهرة`);
  return `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#F2F4F9;font-family:Tahoma,Arial,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F2F4F9;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" dir="rtl" style="max-width:560px;background:#ffffff;border-radius:14px;overflow:hidden;border:1px solid ${line}">
<tr><td style="background:${navy};padding:22px 24px;border-bottom:4px solid ${amber}">
 <table role="presentation" width="100%"><tr>
  <td style="color:#ffffff;font-size:20px;font-weight:700">Wise <span style="color:${amber}">Partners</span></td>
  <td align="left"><span style="display:inline-block;background:${amber};color:${navy};font-size:12px;font-weight:700;padding:5px 12px;border-radius:999px">ليد جديد</span></td>
 </tr></table></td></tr>
<tr><td style="padding:24px 24px 6px">
 <div style="color:${muted};font-size:13px;margin-bottom:6px">عميل جديد سجّل بياناته على الموقع</div>
 <div style="color:${navy};font-size:22px;font-weight:700;line-height:1.4">${esc(d.name)}</div>
 <div style="color:${ink};font-size:15px;margin-top:4px">مهتم بـ <b>${esc(d.unit_type || 'الوحدات المتاحة')}</b> في <b dir="ltr">${esc(d.project || '-')}</b></div>
</td></tr>
<tr><td style="padding:16px 24px 4px"><table role="presentation" cellpadding="0" cellspacing="0"><tr>
 <td style="padding-left:8px"><a href="https://wa.me/${esc(wa)}" style="display:inline-block;background:#1FAF57;color:#ffffff;text-decoration:none;font-weight:700;font-size:15px;padding:12px 22px;border-radius:999px">كلّمه واتساب</a></td>
 <td><a href="tel:${esc(phone)}" style="display:inline-block;background:${amber};color:${navy};text-decoration:none;font-weight:700;font-size:15px;padding:12px 22px;border-radius:999px">اتصال</a></td>
</tr></table></td></tr>
<tr><td style="padding:12px 24px 8px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${rows}</table></td></tr>
<tr><td style="padding:8px 24px 22px;color:${muted};font-size:12px;line-height:1.7">نصيحة: الاتصال خلال أول 5 دقايق من التسجيل بيرفع فرصة الرد بشكل كبير.<br>الليد ده متسجل كمان في شيت <b>Wise Partners - eg</b>.</td></tr>
</table>
<div style="color:${muted};font-size:11px;margin-top:12px">wisepartners-eg.com</div>
</td></tr></table></body></html>`;
}
function leadText(d) {
  return ['ليد جديد من Wise Partners', 'الاسم: ' + d.name, 'الموبايل: ' + d.phone, 'المشروع: ' + (d.project || '-'),
    'نوع الوحدة: ' + (d.unit_type || '-'), 'المصدر: ' + source(d), 'الحملة: ' + (d.utm_campaign || '-'),
    'الصفحة: ' + (d.page || ''), 'الوقت: ' + d.time].join('\n');
}

async function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  const raw = typeof req.body === 'string' ? req.body : await new Promise((resolve) => {
    let b = ''; req.on('data', (c) => { b += c; }); req.on('end', () => resolve(b));
  });
  try { return JSON.parse(raw); } catch (e) { return Object.fromEntries(new URLSearchParams(raw)); }
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex');
  const out = (code, obj) => res.status(code).json(obj);
  if (req.method !== 'POST') return out(405, { ok: false, error: 'method' });

  // نفس الموقع بس (+ روابط الـ preview بتاعة Vercel)
  const origin = req.headers.origin || req.headers.referer || '';
  let host = '';
  try { host = origin ? new URL(origin).hostname.toLowerCase() : ''; } catch (e) { host = 'invalid'; }
  if (host && !ALLOWED.includes(host) && !host.endsWith('.vercel.app')) return out(403, { ok: false, error: 'origin' });

  const body = await readBody(req);
  if (body.website) return out(200, { ok: true }); // honeypot

  // rate limit: 6 طلبات كل 10 دقايق لكل IP
  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'na';
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter((t) => t > now - 600000);
  if (recent.length >= 6) return out(429, { ok: false, error: 'rate' });
  recent.push(now); hits.set(ip, recent);

  const d = {};
  FIELDS.forEach((f) => { d[f] = String(body[f] == null ? '' : body[f]).replace(/<[^>]*>/g, '').trim().slice(0, 300); });
  if (d.name.length < 2) return out(422, { ok: false, error: 'name' });
  if (!/^\+\d{8,15}$/.test(d.phone)) return out(422, { ok: false, error: 'phone' });
  d.time = cairoTime();

  // 1) Email
  let emailOk = false, emailStatus = 'skipped: no RESEND_API_KEY';
  const key = process.env.RESEND_API_KEY;
  if (key) {
    try {
      const subject = `ليد جديد: ${d.name} — ${d.project || 'Wise Partners'}${d.unit_type ? ' (' + d.unit_type + ')' : ''}`;
      const r = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from: process.env.MAIL_FROM || DEFAULTS.from,
          to: list(process.env.MAIL_TO, DEFAULTS.to),
          bcc: list(process.env.MAIL_BCC, DEFAULTS.bcc),
          subject, html: leadHtml(d), text: leadText(d),
        }),
      });
      emailOk = r.ok;
      emailStatus = r.ok ? 'sent' : `error ${r.status}: ${(await r.text()).slice(0, 150)}`;
    } catch (e) { emailStatus = 'error: ' + e.message; }
  }

  // 2) Google Sheet
  let sheetOk = false;
  const sheet = process.env.SHEET_ENDPOINT || DEFAULTS.sheet;
  if (sheet) {
    try {
      const r = await fetch(sheet, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ ...d, email_status: emailStatus }).toString(),
        redirect: 'follow',
      });
      sheetOk = r.status < 400;
    } catch (e) { sheetOk = false; }
  }

  if (!emailOk && !sheetOk) return out(502, { ok: false, error: 'delivery', email: emailStatus });
  return out(200, { ok: true, email: emailOk, sheet: sheetOk });
};
