/*
  Telefonda yazdırma (Günlük Liste).

  Ana ekrandan açılan (tam ekran) web uygulamalarında telefonlar window.print() çağrısını çoğu zaman
  sessizce yok sayar. Bu dosya Yazdır düğmesini şöyle çalıştırır:
    - Bilgisayarda: her zamanki gibi tarayıcının yazdırma penceresi.
    - iPhone/iPad'de tam ekran uygulama olarak: A4 çıktıyı PDF'e çevirir, paylaş menüsünü açar
      (oradan Yazdır, Dosyalar'a kaydet, WhatsApp vb.).
    - Diğer telefonlarda: önce yazdırma penceresi denenir; açılmazsa aynı PDF yolu kullanılır.
  PDF, yazdırma motorunun (@media print) kurallarıyla, gerçek çıktıyla aynı görünümde üretilir.
  Bulut eşitlemesine ve kayıtlara dokunmaz; yalnızca görüntü alır.
*/
(function () {
  'use strict';
  var ua = navigator.userAgent || '';
  var isIOS = /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var isMobile = isIOS || /Android|Mobile/i.test(ua);
  var isStandalone = (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;

  var PAGE_W_MM = 210, PAGE_H_MM = 297, MARGIN_MM = 6;
  var CONTENT_W_MM = PAGE_W_MM - 2 * MARGIN_MM;            // 198 mm
  var CONTENT_W_PX = Math.round(CONTENT_W_MM * 96 / 25.4);  // ≈ 748 px: yazdırmadaki sayfa genişliği

  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      if (document.querySelector('script[data-src="' + src + '"]')) return resolve();
      var s = document.createElement('script');
      s.src = src; s.async = true; s.dataset.src = src;
      s.onload = function () { resolve(); };
      s.onerror = function () { reject(new Error(src + ' yüklenemedi')); };
      document.head.appendChild(s);
    });
  }

  function overlay(text, actions) {
    var el = document.getElementById('mobilePrintOverlay');
    if (!el) {
      el = document.createElement('div');
      el.id = 'mobilePrintOverlay';
      el.setAttribute('role', 'dialog');
      el.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(20,32,48,.55);display:flex;align-items:center;justify-content:center;padding:20px;font-family:Arial,Helvetica,sans-serif';
      document.body.appendChild(el);
    }
    var box = '<div style="background:#fffefa;border:1px solid #c8c8c8;border-radius:12px;max-width:340px;width:100%;padding:18px 18px 14px;box-shadow:0 10px 30px rgba(0,0,0,.25);color:#1f2d3d">' +
      '<div style="font-size:15px;font-weight:700;margin-bottom:6px">Yazdır / PDF</div>' +
      '<div style="font-size:13.5px;line-height:1.45;margin-bottom:14px">' + text + '</div>' +
      '<div style="display:flex;flex-direction:column;gap:8px">' + (actions || '') + '</div></div>';
    el.innerHTML = box;
    el.style.display = 'flex';
    return el;
  }
  function closeOverlay() { var el = document.getElementById('mobilePrintOverlay'); if (el) el.remove(); }
  function btn(id, label, primary) {
    return '<button type="button" id="' + id + '" style="appearance:none;border-radius:9px;padding:11px 12px;font-size:14.5px;font-weight:700;cursor:pointer;' +
      (primary ? 'background:#1f3a5f;color:#fff;border:1px solid #1f3a5f' : 'background:#fff;color:#1f3a5f;border:1px solid #c8d3df') + '">' + label + '</button>';
  }

  // Kopya belgede yazdırma kurallarını açıp ekran kurallarını kapatır: tarayıcı yazdırmasının birebir taklidi.
  function emulatePrintMedia(doc) {
    var flip = function (rules) {
      for (var i = 0; i < rules.length; i++) {
        var r = rules[i];
        if (r.type === 4 /* CSSMediaRule */) {
          var m = (r.media && r.media.mediaText || '').toLowerCase();
          var parts = m.split(',').map(function (x) { return x.trim(); });
          if (parts.indexOf('print') >= 0) r.media.mediaText = 'all';
          else if (parts.indexOf('screen') >= 0) r.media.mediaText = 'not all';
          if (r.cssRules) flip(r.cssRules);
        }
      }
    };
    for (var i = 0; i < doc.styleSheets.length; i++) {
      try { flip(doc.styleSheets[i].cssRules); } catch (e) { /* başka kaynaktan stil: atla */ }
    }
    var fix = doc.createElement('style');
    fix.textContent = 'html,body{width:' + CONTENT_W_PX + 'px!important;min-width:0!important;max-width:none!important;margin:0!important;padding:0!important;background:#fff!important;overflow:visible!important}' +
      '#mobilePrintOverlay{display:none!important}';
    doc.head.appendChild(fix);
  }

  function fileName() {
    var d = (document.getElementById('planDate') || {}).value || new Date().toISOString().slice(0, 10);
    var p = d.split('-');
    return 'C-Blok-' + (p.length === 3 ? p[2] + '.' + p[1] + '.' + p[0] : d) + '.pdf';
  }

  async function buildPdf() {
    await Promise.all([loadScript('vendor/html2canvas-1.4.1.min.js'), loadScript('vendor/jspdf-2.5.2.umd.min.js')]);
    var sheet = document.getElementById('sheet');
    window.dispatchEvent(new Event('beforeprint')); // ders kopyası, boş seçimler vb. yazdırma hazırlıkları
    var canvas;
    try {
      canvas = await window.html2canvas(sheet, {
        scale: 2, backgroundColor: '#ffffff', useCORS: true, logging: false,
        windowWidth: CONTENT_W_PX, width: CONTENT_W_PX, scrollX: 0, scrollY: 0,
        onclone: function (doc) { emulatePrintMedia(doc); }
      });
    } finally {
      window.dispatchEvent(new Event('afterprint'));
    }
    var jsPDF = window.jspdf.jsPDF;
    var pdf = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait', compress: true });
    var pxPerMm = canvas.width / CONTENT_W_MM;
    var pageContentHpx = Math.floor((PAGE_H_MM - 2 * MARGIN_MM) * pxPerMm);
    var y = 0, page = 0;
    while (y < canvas.height - 2) {
      var h = Math.min(pageContentHpx, canvas.height - y);
      var part = document.createElement('canvas');
      part.width = canvas.width; part.height = h;
      var ctx = part.getContext('2d');
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, part.width, h);
      ctx.drawImage(canvas, 0, y, canvas.width, h, 0, 0, canvas.width, h);
      if (page > 0) pdf.addPage();
      pdf.addImage(part.toDataURL('image/jpeg', 0.92), 'JPEG', MARGIN_MM, MARGIN_MM, CONTENT_W_MM, h / pxPerMm);
      y += h; page++;
    }
    return new File([pdf.output('blob')], fileName(), { type: 'application/pdf' });
  }

  async function mobilePdfFlow() {
    overlay('PDF hazırlanıyor…');
    var file;
    try { file = await buildPdf(); }
    catch (e) {
      console.error(e);
      overlay('PDF hazırlanamadı. İnternet bağlantısını kontrol edip tekrar deneyin.', btn('mpClose', 'Kapat', true));
      document.getElementById('mpClose').onclick = closeOverlay;
      return;
    }
    var url = URL.createObjectURL(file);
    var canShare = !!(navigator.canShare && navigator.canShare({ files: [file] }));
    overlay(canShare
      ? 'Çıktı hazır (A4). <b>Paylaş / Yazdır</b> ile telefonun menüsünden <b>Yazdır</b>\'ı seçebilir ya da PDF\'i kaydedip gönderebilirsiniz.'
      : 'Çıktı hazır (A4). <b>PDF\'i aç</b> ile açıp telefonun menüsünden yazdırabilir ya da kaydedebilirsiniz.',
      (canShare ? btn('mpShare', 'Paylaş / Yazdır', true) : '') +
      btn('mpOpen', 'PDF\'i aç', !canShare) + btn('mpClose', 'Kapat', false));
    if (canShare) document.getElementById('mpShare').onclick = function () {
      navigator.share({ files: [file], title: file.name }).catch(function (e) { if (e && e.name !== 'AbortError') console.warn(e); });
    };
    document.getElementById('mpOpen').onclick = function () {
      var a = document.createElement('a'); a.href = url; a.download = file.name; a.target = '_blank'; a.rel = 'noopener';
      document.body.appendChild(a); a.click(); a.remove();
    };
    document.getElementById('mpClose').onclick = function () { closeOverlay(); setTimeout(function () { URL.revokeObjectURL(url); }, 60000); };
  }

  // Yazdırma penceresini dene; 1,2 sn içinde açılmazsa PDF yoluna geç.
  function tryNativePrintThenPdf() {
    var opened = false;
    var mark = function () { opened = true; };
    window.addEventListener('beforeprint', mark, { once: true });
    try { window.print(); } catch (e) { /* desteklenmiyor */ }
    setTimeout(function () {
      window.removeEventListener('beforeprint', mark);
      if (!opened) mobilePdfFlow();
    }, 1200);
  }

  function onPrintClick(ev) {
    if (ev) { ev.preventDefault(); ev.stopImmediatePropagation(); }
    if (!isMobile) { window.print(); return; }
    if (isIOS && isStandalone) { mobilePdfFlow(); return; }
    tryNativePrintThenPdf();
  }

  // Belge düzeyinde, yakalama aşamasında dinle: uygulamanın kendi onclick'inden önce çalışır.
  document.addEventListener('click', function (ev) {
    var t = ev.target && ev.target.closest ? ev.target.closest('#printBtn') : null;
    if (t) onPrintClick(ev);
  }, true);
  window.GunlukListeMobilePrint = { buildPdf: buildPdf, flow: mobilePdfFlow, isMobile: isMobile, isIOS: isIOS, isStandalone: isStandalone };
})();
