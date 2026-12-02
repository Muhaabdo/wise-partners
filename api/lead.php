<?php
/**
 * Wise Partners — lead endpoint (Hostinger PHP)
 * الفورم → lead.php → (1) إيميل عن طريق Resend  (2) صف في Google Sheet عن طريق Apps Script
 * المفتاح في config.php (مش في الكود ولا في GitHub)
 */
header('Content-Type: application/json; charset=utf-8');
header('X-Robots-Tag: noindex');
header('Cache-Control: no-store');

function out($code, $arr) { http_response_code($code); echo json_encode($arr, JSON_UNESCAPED_UNICODE); exit; }

$cfgPaths = [dirname(__DIR__, 2) . '/wp-private/config.php', __DIR__ . '/config.php'];
$cfg = null;
foreach ($cfgPaths as $p) { if (is_file($p)) { $cfg = require $p; break; } }
if (!is_array($cfg)) out(500, ['ok' => false, 'error' => 'config_missing']);

if ($_SERVER['REQUEST_METHOD'] !== 'POST') out(405, ['ok' => false, 'error' => 'method']);

// نفس الموقع بس
$origin = $_SERVER['HTTP_ORIGIN'] ?? ($_SERVER['HTTP_REFERER'] ?? '');
$host = parse_url($origin, PHP_URL_HOST);
if ($host && !in_array(strtolower($host), $cfg['allowed_hosts'], true)) out(403, ['ok' => false, 'error' => 'origin']);

// honeypot
if (!empty($_POST['website'])) out(200, ['ok' => true]);

// rate limit بسيط: 6 طلبات كل 10 دقايق لكل IP
$ip = $_SERVER['HTTP_CF_CONNECTING_IP'] ?? $_SERVER['REMOTE_ADDR'] ?? '0';
$rlFile = sys_get_temp_dir() . '/wp_rl_' . md5($ip);
$hits = is_file($rlFile) ? array_filter(explode(',', (string)@file_get_contents($rlFile)), fn($t) => $t > time() - 600) : [];
if (count($hits) >= 6) out(429, ['ok' => false, 'error' => 'rate']);
$hits[] = time(); @file_put_contents($rlFile, implode(',', $hits));

$fields = ['name', 'phone', 'project', 'unit_type', 'form', 'page', 'page_type',
  'gclid', 'gbraid', 'wbraid', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content'];
$d = [];
foreach ($fields as $f) $d[$f] = mb_substr(trim(strip_tags((string)($_POST[$f] ?? ''))), 0, 300);

if (mb_strlen($d['name']) < 2) out(422, ['ok' => false, 'error' => 'name']);
if (!preg_match('/^\+\d{8,15}$/', $d['phone'])) out(422, ['ok' => false, 'error' => 'phone']);

$tz = new DateTimeZone('Africa/Cairo');
$d['time'] = (new DateTime('now', $tz))->format('Y-m-d H:i:s');

/* ---------- 1) Email via Resend ---------- */
function http_post($url, $body, $headers, $follow = false) {
  $ch = curl_init($url);
  curl_setopt_array($ch, [
    CURLOPT_POST => true, CURLOPT_POSTFIELDS => $body, CURLOPT_HTTPHEADER => $headers,
    CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 15, CURLOPT_FOLLOWLOCATION => $follow,
  ]);
  $res = curl_exec($ch);
  $code = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
  $err = curl_error($ch);
  curl_close($ch);
  return [$code, $res, $err];
}
function e($s) { return htmlspecialchars((string)$s, ENT_QUOTES, 'UTF-8'); }
function lead_source($d) {
  if ($d['gclid'] || $d['gbraid'] || $d['wbraid']) return 'Google Ads';
  if ($d['utm_source']) return $d['utm_source'] . ($d['utm_medium'] ? ' / ' . $d['utm_medium'] : '');
  return 'زيارة مباشرة / غير معروف';
}
function form_label($f) {
  $m = ['unit_popup' => 'بوب أب أنواع الوحدات', 'register_section' => 'فورم التسجيل أسفل الصفحة'];
  return $m[$f] ?? ($f ?: 'فورم التسجيل');
}
function lead_html($d) {
  $navy = '#0A2472'; $amber = '#FFBA08'; $ink = '#1B2340'; $muted = '#6B7390'; $line = '#E6E9F2';
  $phone = preg_replace('/[^\d+]/', '', $d['phone']); $wa = ltrim($phone, '+');
  $row = function ($label, $value) use ($muted, $ink, $line) {
    if ($value === '' || $value === null) return '';
    return "<tr><td style=\"padding:12px 0;border-bottom:1px solid $line;color:$muted;font-size:14px;width:120px;vertical-align:top\">$label</td>"
         . "<td style=\"padding:12px 0;border-bottom:1px solid $line;color:$ink;font-size:15px;font-weight:700\">$value</td></tr>";
  };
  $rows = $row('الاسم', e($d['name']))
    . $row('الموبايل', '<a href="tel:' . e($phone) . '" dir="ltr" style="color:' . $navy . ';text-decoration:none">' . e($d['phone']) . '</a>')
    . $row('المشروع', '<span dir="ltr">' . e($d['project']) . '</span>')
    . $row('نوع الوحدة', e($d['unit_type']))
    . $row('المصدر', e(lead_source($d)))
    . $row('الحملة', e($d['utm_campaign']))
    . $row('الكلمة', e($d['utm_term']))
    . $row('الفورم', e(form_label($d['form'])))
    . $row('الصفحة', $d['page'] ? '<a href="' . e($d['page']) . '" style="color:' . $navy . '">' . e(preg_replace('#^https?://#', '', $d['page'])) . '</a>' : '')
    . $row('الوقت', '<span dir="ltr">' . e($d['time']) . '</span> بتوقيت القاهرة');
  $unit = e($d['unit_type'] ?: 'الوحدات المتاحة'); $proj = e($d['project'] ?: '-'); $name = e($d['name']);
  return <<<HTML
<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#F2F4F9;font-family:Tahoma,Arial,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F2F4F9;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" dir="rtl" style="max-width:560px;background:#ffffff;border-radius:14px;overflow:hidden;border:1px solid $line">
<tr><td style="background:$navy;padding:22px 24px;border-bottom:4px solid $amber">
 <table role="presentation" width="100%"><tr>
  <td style="color:#ffffff;font-size:20px;font-weight:700">Wise <span style="color:$amber">Partners</span></td>
  <td align="left"><span style="display:inline-block;background:$amber;color:$navy;font-size:12px;font-weight:700;padding:5px 12px;border-radius:999px">ليد جديد</span></td>
 </tr></table></td></tr>
<tr><td style="padding:24px 24px 6px">
 <div style="color:$muted;font-size:13px;margin-bottom:6px">عميل جديد سجّل بياناته على الموقع</div>
 <div style="color:$navy;font-size:22px;font-weight:700;line-height:1.4">$name</div>
 <div style="color:$ink;font-size:15px;margin-top:4px">مهتم بـ <b>$unit</b> في <b dir="ltr">$proj</b></div>
</td></tr>
<tr><td style="padding:16px 24px 4px"><table role="presentation" cellpadding="0" cellspacing="0"><tr>
 <td style="padding-left:8px"><a href="https://wa.me/$wa" style="display:inline-block;background:#1FAF57;color:#ffffff;text-decoration:none;font-weight:700;font-size:15px;padding:12px 22px;border-radius:999px">كلّمه واتساب</a></td>
 <td><a href="tel:$phone" style="display:inline-block;background:$amber;color:$navy;text-decoration:none;font-weight:700;font-size:15px;padding:12px 22px;border-radius:999px">اتصال</a></td>
</tr></table></td></tr>
<tr><td style="padding:12px 24px 8px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">$rows</table></td></tr>
<tr><td style="padding:8px 24px 22px;color:$muted;font-size:12px;line-height:1.7">نصيحة: الاتصال خلال أول 5 دقايق من التسجيل بيرفع فرصة الرد بشكل كبير.<br>الليد ده متسجل كمان في شيت <b>Wise Partners - eg</b>.</td></tr>
</table>
<div style="color:$muted;font-size:11px;margin-top:12px">wisepartners-eg.com</div>
</td></tr></table></body></html>
HTML;
}
function lead_text($d) {
  return "ليد جديد من Wise Partners\nالاسم: {$d['name']}\nالموبايل: {$d['phone']}\nالمشروع: {$d['project']}\nنوع الوحدة: " . ($d['unit_type'] ?: '-')
    . "\nالمصدر: " . lead_source($d) . "\nالحملة: " . ($d['utm_campaign'] ?: '-') . "\nالصفحة: {$d['page']}\nالوقت: {$d['time']}";
}

$emailOk = false; $emailStatus = 'skipped';
if (!empty($cfg['resend_api_key'])) {
  $subject = 'ليد جديد: ' . $d['name'] . ' — ' . ($d['project'] ?: 'Wise Partners') . ($d['unit_type'] ? ' (' . $d['unit_type'] . ')' : '');
  [$code, $res, $err] = http_post('https://api.resend.com/emails', json_encode([
    'from' => $cfg['mail_from'], 'to' => $cfg['mail_to'], 'bcc' => $cfg['mail_bcc'] ?? [],
    'subject' => $subject, 'html' => lead_html($d), 'text' => lead_text($d),
  ], JSON_UNESCAPED_UNICODE), ['Authorization: Bearer ' . $cfg['resend_api_key'], 'Content-Type: application/json']);
  $emailOk = $code >= 200 && $code < 300;
  $emailStatus = $emailOk ? 'sent' : ('error ' . $code . ' ' . mb_substr($err ?: (string)$res, 0, 150));
}

/* ---------- 2) Google Sheet via Apps Script ---------- */
$sheetOk = false;
if (!empty($cfg['sheet_endpoint'])) {
  $payload = $d; $payload['email_status'] = $emailStatus;
  [$code] = http_post($cfg['sheet_endpoint'], http_build_query($payload), ['Content-Type: application/x-www-form-urlencoded'], true);
  $sheetOk = $code >= 200 && $code < 400;
}

if (!$emailOk && !$sheetOk) out(502, ['ok' => false, 'error' => 'delivery', 'email' => $emailStatus]);
out(200, ['ok' => true, 'email' => $emailOk, 'sheet' => $sheetOk]);
