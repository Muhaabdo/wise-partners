/* Wise Partners — shared script (vanilla, no dependencies) */
var CONFIG = {
  platformName: 'Wise Partners',
  domain: 'wisepartners-eg.com',
  phone: '201014935943',    // الرقم الافتراضي (الرئيسية والخصوصية والشكر). كل صفحة مشروع ليها رقمها في data-phone على الـ body
  whatsapp: '201225558122', // نفس المبدأ: data-whatsapp على الـ body بيغلب القيمة دي
  leadsDestination: 'whatsapp', // 'whatsapp' | 'sheet'
  leadEndpoint: '/api/lead', // Vercel function: يبعت الإيميل (Resend) ويسجّل في الشيت
  sheetEndpoint: 'https://script.google.com/macros/s/AKfycbyOAyUqGSK5Z-FpbEuyp2SMbYnuYvl1yG8N7bgieu1J0Oli4hmHkuB0Cc6ToshN8HXgkQ/exec',  // رابط Google Apps Script (Web app URL) لفورم تسجيل البيانات اللي بيسجل في الشيت
  cookieBannerSeconds: 8
};

(function () {
  'use strict';
  var body = document.body;
  if (body.getAttribute('data-phone')) CONFIG.phone = body.getAttribute('data-phone');
  if (body.getAttribute('data-whatsapp')) CONFIG.whatsapp = body.getAttribute('data-whatsapp');
  var PAGE = {
    type: body.getAttribute('data-page-type') || 'home',
    project: body.getAttribute('data-project') || '',
    waText: body.getAttribute('data-wa-text') || ('مرحبًا، أريد الاستفسار من ' + CONFIG.platformName)
  };
  window.dataLayer = window.dataLayer || [];

  function track(eventName, extra) {
    var payload = { event: eventName, page_type: PAGE.type, project: PAGE.project };
    if (extra) for (var k in extra) payload[k] = extra[k];
    window.dataLayer.push(payload);
  }
  function waUrl(text) {
    return 'https://wa.me/' + CONFIG.whatsapp + '?text=' + encodeURIComponent(text);
  }

  /* ---------- 1. Capture ad parameters ---------- */
  var PARAMS = ['gclid', 'gbraid', 'wbraid', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content'];
  try {
    var qs = new URLSearchParams(location.search);
    PARAMS.forEach(function (p) { var v = qs.get(p); if (v) sessionStorage.setItem('lp_' + p, v); });
  } catch (e) {}
  function getParam(p) { try { return sessionStorage.getItem('lp_' + p) || ''; } catch (e) { return ''; } }

  /* ---------- 2. WhatsApp + call links ---------- */
  document.querySelectorAll('[data-wa]').forEach(function (el) {
    var text = el.getAttribute('data-wa-msg') || PAGE.waText;
    el.setAttribute('href', waUrl(text));
    el.setAttribute('target', '_blank');
    el.setAttribute('rel', 'noopener');
  });
  document.querySelectorAll('[data-call]').forEach(function (el) {
    el.setAttribute('href', 'tel:+' + CONFIG.phone);
  });
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a');
    if (!a) return;
    var href = a.getAttribute('href') || '';
    if (href.indexOf('tel:') === 0) track('call_click');
    else if (href.indexOf('wa.me') !== -1 && !a.hasAttribute('data-form-wa')) track('whatsapp_click');
  });

  /* ---------- 3. Card CTA → preselect project in form ---------- */
  document.querySelectorAll('[data-pick-project]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var sel = document.getElementById('lp-project');
      if (sel) sel.value = btn.getAttribute('data-pick-project');
    });
  });

  /* ---------- 4. Lead form ---------- */
  // كل الدول: ISO + كود الاتصال. الأسماء بتتولد بالعربي والإنجليزي من المتصفح (Intl.DisplayNames)
  var CC_RAW = 'EG20 SA966 AE971 KW965 QA974 BH973 OM968 JO962 LB961 IQ964 LY218 SD249 MA212 DZ213 TN216 PS970 SY963 YE967 ' +
    'AF93 AX358 AL355 AS1684 AD376 AO244 AI1264 AG1268 AR54 AM374 AW297 AU61 AT43 AZ994 BS1242 BD880 BB1246 BY375 BE32 BZ501 ' +
    'BJ229 BM1441 BT975 BO591 BA387 BW267 BR55 IO246 VG1284 BN673 BG359 BF226 BI257 KH855 CM237 CA1 CV238 BQ599 KY1345 CF236 ' +
    'TD235 CL56 CN86 CX61 CC61 CO57 KM269 CG242 CD243 CK682 CR506 CI225 HR385 CU53 CW599 CY357 CZ420 DK45 DJ253 DM1767 DO1809 ' +
    'EC593 SV503 GQ240 ER291 EE372 SZ268 ET251 FK500 FO298 FJ679 FI358 FR33 GF594 PF689 GA241 GM220 GE995 DE49 GH233 GI350 GR30 ' +
    'GL299 GD1473 GP590 GU1671 GT502 GG44 GN224 GW245 GY592 HT509 HN504 HK852 HU36 IS354 IN91 ID62 IR98 IE353 IM44 IL972 IT39 ' +
    'JM1876 JP81 JE44 KZ7 KE254 KI686 XK383 KG996 LA856 LV371 LS266 LR231 LI423 LT370 LU352 MO853 MG261 MW265 MY60 MV960 ML223 ' +
    'MT356 MH692 MQ596 MR222 MU230 YT262 MX52 FM691 MD373 MC377 MN976 ME382 MS1664 MZ258 MM95 NA264 NR674 NP977 NL31 NC687 NZ64 ' +
    'NI505 NE227 NG234 NU683 NF672 KP850 MK389 MP1670 NO47 PK92 PW680 PA507 PG675 PY595 PE51 PH63 PL48 PT351 PR1787 RE262 RO40 ' +
    'RU7 RW250 BL590 SH290 KN1869 LC1758 MF590 PM508 VC1784 WS685 SM378 ST239 SN221 RS381 SC248 SL232 SG65 SX1721 SK421 SI386 ' +
    'SB677 SO252 ZA27 KR82 SS211 ES34 LK94 SR597 SJ47 SE46 CH41 TW886 TJ992 TZ255 TH66 TL670 TG228 TK690 TO676 TT1868 TR90 TM993 ' +
    'TC1649 TV688 UG256 UA380 GB44 US1 UY598 VI1340 UZ998 VU678 VA39 VE58 VN84 WF681 EH212 ZM260 ZW263';
  var TOP_CC = 18; // أول 18 (مصر والخليج والدول العربية) بيظهروا فوق
  function flagOf(iso) { return String.fromCodePoint.apply(null, iso.split('').map(function (c) { return 127397 + c.charCodeAt(0); })); }
  var dnAr = null, dnEn = null;
  try { dnAr = new Intl.DisplayNames(['ar'], { type: 'region' }); dnEn = new Intl.DisplayNames(['en'], { type: 'region' }); } catch (e) {}
  var COUNTRIES = CC_RAW.split(' ').map(function (t) {
    var iso = t.slice(0, 2), code = t.slice(2);
    var ar = '', en = '';
    try { ar = dnAr ? dnAr.of(iso) : ''; en = dnEn ? dnEn.of(iso) : ''; } catch (e) {}
    return { iso: iso, code: code, flag: flagOf(iso), ar: ar || iso, en: en || iso };
  });
  (function () {
    var top = COUNTRIES.slice(0, TOP_CC), rest = COUNTRIES.slice(TOP_CC);
    rest.sort(function (a, b) { return a.ar.localeCompare(b.ar, 'ar'); });
    COUNTRIES = top.concat(rest);
  })();
  function norm(t) { return String(t).toLowerCase().replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/[\s+\-]/g, ''); }

  function fillCC(sel) {
    COUNTRIES.forEach(function (c) {
      var o = document.createElement('option');
      o.value = c.code; o.textContent = c.flag + ' +' + c.code; o.setAttribute('data-iso', c.iso);
      sel.appendChild(o);
    });
    sel.value = '20';
    enhanceCC(sel);
  }

  // Combobox بحث فوق الـ select (الـ select فاضل هو اللي بيتقري منه الكود)
  function enhanceCC(sel) {
    var box = document.createElement('div'); box.className = 'lp-cc-box';
    var btn = document.createElement('button'); btn.type = 'button'; btn.className = 'lp-cc-btn';
    btn.setAttribute('aria-haspopup', 'listbox'); btn.setAttribute('aria-expanded', 'false');
    btn.setAttribute('aria-label', 'كود الدولة');
    var pop = document.createElement('div'); pop.className = 'lp-cc-pop'; pop.hidden = true; pop.dir = 'rtl';
    var q = document.createElement('input'); q.type = 'search'; q.className = 'lp-cc-q';
    q.placeholder = 'ابحث باسم الدولة أو الكود'; q.setAttribute('autocomplete', 'off'); q.setAttribute('aria-label', 'ابحث عن الدولة');
    var ul = document.createElement('ul'); ul.className = 'lp-cc-list'; ul.setAttribute('role', 'listbox');
    pop.appendChild(q); pop.appendChild(ul);
    sel.parentNode.insertBefore(box, sel);
    box.appendChild(btn); box.appendChild(pop); box.appendChild(sel);
    sel.classList.add('lp-cc-native'); sel.tabIndex = -1; sel.setAttribute('aria-hidden', 'true');
    var iso = 'EG', active = -1, shown = [];

    function show() {
      var c = COUNTRIES.filter(function (x) { return x.iso === iso; })[0] || COUNTRIES[0];
      btn.innerHTML = '<span class="lp-cc-flag">' + c.flag + '</span><span class="lp-cc-code">+' + c.code + '</span><span class="lp-cc-caret" aria-hidden="true"></span>';
    }
    function render() {
      var t = norm(q.value), digits = q.value.replace(/\D/g, '');
      shown = COUNTRIES.filter(function (c) {
        if (!t) return true;
        if (digits && c.code.indexOf(digits) === 0) return true;
        return norm(c.ar).indexOf(t) !== -1 || norm(c.en).indexOf(t) !== -1 || c.iso.toLowerCase() === t;
      });
      active = shown.length ? 0 : -1;
      ul.innerHTML = shown.length ? shown.map(function (c, i) {
        return '<li role="option" data-i="' + i + '" class="' + (c.iso === iso ? 'is-sel ' : '') + (i === active ? 'is-act' : '') + '">' +
          '<span class="lp-cc-flag">' + c.flag + '</span><span class="lp-cc-name">' + c.ar + '</span><span class="lp-cc-dial" dir="ltr">+' + c.code + '</span></li>';
      }).join('') : '<li class="lp-cc-empty">مفيش نتائج</li>';
    }
    function setAct(i) {
      var lis = ul.querySelectorAll('li[data-i]'); if (!lis.length) return;
      active = (i + lis.length) % lis.length;
      lis.forEach(function (li, k) { li.classList.toggle('is-act', k === active); });
      lis[active].scrollIntoView({ block: 'nearest' });
    }
    function open() {
      pop.hidden = false; btn.setAttribute('aria-expanded', 'true'); q.value = ''; render();
      var cur = ul.querySelector('.is-sel'); if (cur) cur.scrollIntoView({ block: 'nearest' });
      setTimeout(function () { q.focus(); }, 0);
    }
    function close(focusBtn) { pop.hidden = true; btn.setAttribute('aria-expanded', 'false'); if (focusBtn) btn.focus(); }
    function choose(c) {
      iso = c.iso; sel.value = c.code; show(); close(true);
      sel.dispatchEvent(new Event('change', { bubbles: true }));
    }
    btn.addEventListener('click', function () { pop.hidden ? open() : close(); });
    q.addEventListener('input', render);
    q.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') { e.preventDefault(); setAct(active + 1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); setAct(active - 1); }
      else if (e.key === 'Enter') { e.preventDefault(); if (shown[active]) choose(shown[active]); }
      else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(true); }
    });
    ul.addEventListener('click', function (e) {
      var li = e.target.closest('li[data-i]'); if (li) choose(shown[+li.getAttribute('data-i')]);
    });
    document.addEventListener('click', function (e) { if (!pop.hidden && !box.contains(e.target)) close(); });
    if (sel.form) sel.form.addEventListener('reset', function () { setTimeout(function () { iso = 'EG'; sel.value = '20'; show(); }, 0); });
    show();
  }
  function normalize(cc, raw) {
    var n = String(raw).replace(/[٠-٩]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(d); }).replace(/[^\d]/g, '');
    n = n.replace(/^00/, '');
    if (n.indexOf(cc) === 0 && n.length > cc.length + 6) n = n.slice(cc.length);
    n = n.replace(/^0+/, '');
    return n;
  }
  function validPhone(cc, n) {
    if (cc === '20') return /^(10|11|12|15)\d{8}$/.test(n);
    return /^\d{7,12}$/.test(n);
  }
  function setInvalid(field, bad) { field.classList.toggle('is-invalid', bad); }

  var form = document.getElementById('lp-form');
  if (form) {
    var cc = form.querySelector('#lp-cc');
    fillCC(cc);

    // money inputs: digits only, thousands separators
    function toDigits(v) { return String(v).replace(/[٠-٩]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(d); }).replace(/[^\d]/g, ''); }
    function fmt(n) { return n ? Number(n).toLocaleString('en-US') : ''; }
    form.querySelectorAll('.lp-money').forEach(function (inp) {
      inp.addEventListener('input', function () { inp.value = fmt(toDigits(inp.value)); });
    });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (form.querySelector('.lp-hp input').value) return; // honeypot
      var nameF = form.querySelector('[data-field="name"]');
      var phoneF = form.querySelector('[data-field="phone"]');
      var name = form.name_full.value.trim();
      var code = cc.value;
      var num = normalize(code, form.phone_local.value);
      var dpF = form.querySelector('[data-field="dp"]');
      var instF = form.querySelector('[data-field="inst"]');
      var dp = toDigits(form.down_payment.value), inst = toDigits(form.monthly.value);
      var okName = name.length >= 2;
      var okPhone = validPhone(code, num);
      var okDp = dp.length > 0, okInst = inst.length > 0;
      setInvalid(nameF, !okName); setInvalid(phoneF, !okPhone); setInvalid(dpF, !okDp); setInvalid(instF, !okInst);
      if (!okName || !okPhone || !okDp || !okInst) return;

      var intl = '+' + code + num;
      var projSel = form.querySelector('#lp-project');
      var project = projSel ? projSel.value : PAGE.project;
      var btn = form.querySelector('button[type="submit"]');
      btn.disabled = true; btn.setAttribute('data-label', btn.textContent); btn.textContent = 'جارٍ الإرسال…';

      var data = { name: name, phone: intl, project: project, down_payment: dp, monthly: inst, page: location.href.split('?')[0], time: new Date().toISOString() };
      PARAMS.forEach(function (p) { data[p] = getParam(p); });

      function onceLead() {
        try { if (sessionStorage.getItem('lp_lead_sent')) return; sessionStorage.setItem('lp_lead_sent', '1'); } catch (e) {}
        track('generate_lead', { lead_project: project, lead_source: 'whatsapp_form' });
      }

      if (CONFIG.leadsDestination === 'whatsapp') {
        onceLead();
        var msg = 'ميزانيتي — ' + CONFIG.platformName + '\nالمقدم المتاح: ' + fmt(dp) + ' جنيه\nالقسط الشهري: ' + fmt(inst) + ' جنيه\nالمشروع المفضل: ' + (project || '—') + '\nالاسم: ' + name + '\nالموبايل: ' + intl;
        window.open(waUrl(msg), '_blank', 'noopener');
        btn.disabled = false; btn.textContent = btn.getAttribute('data-label');
        form.reset(); cc.value = '20';
        return;
      }
      var fd = new FormData(); for (var k in data) fd.append(k, data[k]);
      fetch(CONFIG.sheetEndpoint, { method: 'POST', body: fd })
        .then(function (r) { if (!r.ok) throw new Error(r.status); location.href = '/thank-you.html'; })
        .catch(function () {
          btn.disabled = false; btn.textContent = btn.getAttribute('data-label');
          var err = form.querySelector('.lp-form__fail');
          if (err) { err.hidden = false; err.querySelector('a').setAttribute('href', waUrl(PAGE.waText)); }
        });
    });
  }

  /* ---------- 4b. Registration forms → Google Sheet (+ email via Apps Script/Resend) ---------- */
  function bindSheetForm(f, getExtra, source) {
    var ccSel = f.querySelector('.lp-cc');
    fillCC(ccSel);
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      if (f.querySelector('.lp-hp input').value) return; // honeypot
      var nameF = f.querySelector('[data-field="name"]');
      var phoneF = f.querySelector('[data-field="phone"]');
      var name = f.name_full.value.trim();
      var code = ccSel.value;
      var num = normalize(code, f.phone_local.value);
      var okName = name.length >= 2, okPhone = validPhone(code, num);
      setInvalid(nameF, !okName); setInvalid(phoneF, !okPhone);
      if (!okName || !okPhone) return;

      var fail = f.querySelector('.lp-form__fail');
      var btn = f.querySelector('button[type="submit"]');
      function showFail() {
        btn.disabled = false; btn.textContent = btn.getAttribute('data-label');
        if (fail) { fail.hidden = false; fail.querySelector('a').setAttribute('href', waUrl(PAGE.waText)); }
      }
      btn.setAttribute('data-label', btn.textContent);
      btn.disabled = true; btn.textContent = 'جارٍ الإرسال…';
      if (fail) fail.hidden = true;

      var data = {
        time: new Date().toISOString(), name: name, phone: '+' + code + num,
        project: PAGE.project, unit_type: '', form: source,
        page: location.href.split('?')[0], page_type: PAGE.type
      };
      var extra = getExtra ? getExtra() : {};
      for (var x in extra) if (extra[x]) data[x] = extra[x];
      PARAMS.forEach(function (p) { data[p] = getParam(p); });
      var fd = new URLSearchParams(); for (var k in data) fd.append(k, data[k]);
      function done() {
        try {
          sessionStorage.setItem('lp_lead_project', data.project);
          sessionStorage.setItem('lp_return_url', location.href.split('#')[0]);
        } catch (e) {}
        location.href = '/thank-you.html';
      }
      // احتياطي: لو /api/lead مش متاح، نسجّل في الشيت مباشرة (no-cors)
      function direct() {
        if (!CONFIG.sheetEndpoint) return showFail();
        fetch(CONFIG.sheetEndpoint, { method: 'POST', body: fd, mode: 'no-cors' }).then(done).catch(showFail);
      }
      if (!CONFIG.leadEndpoint) return direct();
      fetch(CONFIG.leadEndpoint, { method: 'POST', body: fd, credentials: 'same-origin' })
        .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (r.ok && j.ok) done(); else if (r.status === 422 || r.status === 429) showFail(); else direct(); }); })
        .catch(direct);
    });
  }

  var sform = document.getElementById('lp-sheet-form');
  if (sform) bindSheetForm(sform, function () {
    var sel = sform.querySelector('select[name="project"]');
    return { project: sel ? sel.value : '' };
  }, 'register_section');

  /* ---------- 4c. Unit-type popup (chips) ---------- */
  var modal = document.getElementById('lp-modal');
  if (modal) {
    var mform = modal.querySelector('form');
    var lastFocus = null;
    function openModal(project, unit) {
      mform.project.value = project; mform.unit_type.value = unit;
      modal.querySelector('[data-m-unit]').textContent = unit;
      modal.querySelector('[data-m-project]').textContent = project;
      lastFocus = document.activeElement;
      modal.hidden = false; document.documentElement.classList.add('lp-noscroll');
      requestAnimationFrame(function () { modal.classList.add('is-open'); mform.name_full.focus(); });
      track('unit_popup_open', { lead_project: project, unit_type: unit });
    }
    function closeModal() {
      modal.classList.remove('is-open'); document.documentElement.classList.remove('lp-noscroll');
      setTimeout(function () { modal.hidden = true; }, 200);
      if (lastFocus) lastFocus.focus();
    }
    document.querySelectorAll('[data-unit-pop]').forEach(function (b) {
      b.addEventListener('click', function () { openModal(b.getAttribute('data-project'), b.getAttribute('data-unit')); });
    });
    modal.addEventListener('click', function (e) { if (e.target.closest('[data-m-close]')) closeModal(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !modal.hidden) closeModal(); });
    bindSheetForm(mform, function () { return { project: mform.project.value, unit_type: mform.unit_type.value }; }, 'unit_popup');
  }

  /* ---------- 5. Thank-you page (sheet destination) ---------- */
  if (PAGE.type === 'thank-you') {
    var back = document.querySelector('[data-back]');
    if (back) {
      var ret = '';
      try { ret = sessionStorage.getItem('lp_return_url') || ''; } catch (e) {}
      if (!ret && document.referrer) ret = document.referrer;
      try { if (ret && new URL(ret).host !== location.host) ret = ''; } catch (e) { ret = ''; }
      if (ret && ret.indexOf('/thank-you') === -1) back.setAttribute('href', ret);
    }
    try { if (!sessionStorage.getItem('lp_lead_sent')) { sessionStorage.setItem('lp_lead_sent', '1'); track('generate_lead', { lead_project: sessionStorage.getItem('lp_lead_project') || '', lead_source: 'sheet_form' }); } } catch (e) {}
  }

  /* ---------- 6. Cookie banner ---------- */
  var cookie = document.getElementById('lp-cookie');
  if (cookie) {
    var seen = false;
    try { seen = !!sessionStorage.getItem('lp_cookie_seen'); } catch (e) {}
    if (!seen) {
      cookie.hidden = false;
      try { sessionStorage.setItem('lp_cookie_seen', '1'); } catch (e) {}
      var hide = function () { cookie.classList.add('is-out'); setTimeout(function () { cookie.hidden = true; }, 300); };
      cookie.querySelector('.lp-cookie__close').addEventListener('click', hide);
      setTimeout(hide, CONFIG.cookieBannerSeconds * 1000);
    }
  }

  /* ---------- 7. Gallery carousel ---------- */
  document.querySelectorAll('[data-carousel]').forEach(function (track) {
    var section = track.closest('section');
    var rtl = getComputedStyle(track).direction === 'rtl';
    function step() { var s = track.querySelector('.lp-carousel__slide'); return s ? s.getBoundingClientRect().width + 12 : 300; }
    section.querySelectorAll('.lp-carousel__btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var dir = btn.getAttribute('data-dir') === 'next' ? 1 : -1;
        track.scrollBy({ left: dir * step() * (rtl ? -1 : 1), behavior: 'smooth' });
      });
    });
  });

  /* ---------- 8. Header: hide on scroll down after hero, show on scroll up ---------- */
  var hdr = document.querySelector('.lp-header');
  if (hdr) {
    var hero = document.querySelector('.lp-hero, .lp-legal-hero');
    var lastY = window.scrollY, ticking = false;
    window.addEventListener('scroll', function () {
      if (ticking) return; ticking = true;
      requestAnimationFrame(function () {
        var y = window.scrollY;
        var limit = hero ? hero.offsetTop + hero.offsetHeight : 120;
        if (y > limit && y > lastY + 4) hdr.classList.add('is-hidden');
        else if (y < lastY - 4 || y <= limit) hdr.classList.remove('is-hidden');
        lastY = y; ticking = false;
      });
    }, { passive: true });
  }

  /* ---------- 8b. Floating CTA bar: يظهر بعد ما الهيرو يخلص ---------- */
  var sticky = document.querySelector('.lp-sticky');
  if (sticky) {
    var sHero = document.querySelector('.lp-hero, .lp-legal-hero');
    if (!sHero || !('IntersectionObserver' in window)) sticky.classList.add('is-visible');
    else new IntersectionObserver(function (en) {
      sticky.classList.toggle('is-visible', !en[0].isIntersecting && en[0].boundingClientRect.top < 0);
    }).observe(sHero);
  }

  /* ---------- 9. Footer year ---------- */
  document.querySelectorAll('[data-year]').forEach(function (el) { el.textContent = new Date().getFullYear(); });
})();
